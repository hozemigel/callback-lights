package app.callback.lights;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Bundle;
import android.os.SystemClock;
import android.service.notification.*;
import android.util.Log;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.*;

public class Listener extends NotificationListenerService {
  /** Chats seen lately, newest last: the key of their rule and their name. Only in memory, so that a person can be picked from a list. */
  static final Map<String, String> recent = new LinkedHashMap<>();

  private static Listener now;

  @Override public void onListenerConnected() {
    Log.i("Lights", "listening");
    now = this;
    Letters.send(this, null, null);
    listening(getApplicationContext(), true);
    Events.start(getApplicationContext());
    Updates.tidy(this);
    Updates.look(getApplicationContext());
    try {
      StatusBarNotification[] all = getActiveNotifications();
      if (all != null) for (StatusBarNotification n : all) if (counts(n, getCurrentRanking())) chat(n);
    } catch (RuntimeException e) { Log.w("Lights", "no active notifications: " + e); }
  }

  @Override public void onListenerDisconnected() {
    now = null;
    Log.i("Lights", "disconnected");
    listening(getApplicationContext(), false);
  }

  /** The front screen was changed: it may show the text of messages now, or no more. */
  static void again() { if (now != null) Letters.send(now, null, null); }

  /** Tells the helper whether notification access is active, so it knows MediaSessionManager can be used. */
  static void listening(Context c, boolean on) {
    try (FileOutputStream f = new FileOutputStream(new File(c.getFilesDir(), "listening"))) {
      f.write((on ? "1\n" : "0\n").getBytes());
    } catch (IOException e) { Log.e("Lights", "listening: " + e); }
  }

  /** Seeks the active Android player: uses its built-in fastForward/rewind when supported, else seekTo ±30 s. */
  static void mediaSeek(Context c, int way, String pkg) {
    try {
      MediaSessionManager msm = c.getSystemService(MediaSessionManager.class);
      if (msm == null) return;
      List<MediaController> list = msm.getActiveSessions(new ComponentName(c, Listener.class));
      if (list == null || list.isEmpty()) { Log.i("Lights", "media seek: no active sessions"); return; }
      MediaController ctl = null;
      if (pkg != null && !pkg.isEmpty()) {
        for (MediaController m : list) if (pkg.equals(m.getPackageName())) { ctl = m; break; }
      }
      if (ctl == null) {
        for (MediaController m : list) {
          PlaybackState st = m.getPlaybackState();
          if (st != null && (st.getState() == PlaybackState.STATE_PLAYING || st.getState() == PlaybackState.STATE_BUFFERING)) { ctl = m; break; }
        }
      }
      if (ctl == null) ctl = list.get(0);
      PlaybackState st = ctl.getPlaybackState();
      long actions = st != null ? st.getActions() : 0;
      MediaController.TransportControls tc = ctl.getTransportControls();
      if (way > 0 && (actions & PlaybackState.ACTION_FAST_FORWARD) != 0) {
        tc.fastForward();
        Log.i("Lights", "media fastForward " + ctl.getPackageName());
      } else if (way < 0 && (actions & PlaybackState.ACTION_REWIND) != 0) {
        tc.rewind();
        Log.i("Lights", "media rewind " + ctl.getPackageName());
      } else if (st != null && (actions & PlaybackState.ACTION_SEEK_TO) != 0) {
        long pos = st.getPosition();
        if (st.getState() == PlaybackState.STATE_PLAYING && st.getLastPositionUpdateTime() > 0)
          pos += Math.round((SystemClock.elapsedRealtime() - st.getLastPositionUpdateTime()) * st.getPlaybackSpeed());
        long to = Math.max(0, pos + way * 30000L);
        tc.seekTo(to);
        Log.i("Lights", "media seekTo " + ctl.getPackageName() + " " + pos + " -> " + to);
      } else {
        Log.i("Lights", "media seek unsupported " + ctl.getPackageName() + " actions=" + actions);
      }
    } catch (RuntimeException e) {
      Log.w("Lights", "media seek failed: " + e);
    }
  }

  /** Whether this is something new to light up for. */
  static boolean counts(StatusBarNotification n, RankingMap ranks) {
    int flags = n.getNotification().flags;
    if (n.isOngoing() || (flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_FOREGROUND_SERVICE)) != 0) return false;
    Ranking rank = new Ranking();
    // Silent notifications ("Checking for new messages") are not messages.
    return ranks == null || !ranks.getRanking(n.getKey(), rank) || rank.getImportance() >= NotificationManager.IMPORTANCE_DEFAULT;
  }

  /** Of the group or the person; null without one. */
  static String name(Bundle x) {
    CharSequence t = x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE); // a group
    if (t == null || t.length() == 0) t = x.getCharSequence(Notification.EXTRA_TITLE);
    if (t == null) return null;
    String name = t.toString().replaceFirst("\\s*\\(\\d+ [^()]*\\)$", "").trim(); // "Mia (3 messages)"
    return name.isEmpty() ? null : name;
  }

  /** Remembers who this is from; returns the key of that person's own rule, or null if they have none. */
  String chat(StatusBarNotification n) {
    Bundle x = n.getNotification().extras;
    String name = name(x);
    if (name == null) return null;
    String id = n.getNotification().getShortcutId(), key = Rule.person(n.getPackageName(), id == null ? name : id);
    recent.remove(key); recent.put(key, name);
    if (recent.size() > 60) recent.remove(recent.keySet().iterator().next());
    String rule = Rule.find(this, n.getPackageName(), id, name);
    return rule != null || x.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION) ? rule : Contacts.linked(this, n.getPackageName(), name);
  }

  @Override public void onNotificationPosted(StatusBarNotification n, RankingMap ranks) {
    if (n.getPackageName().equals(getPackageName())) return; // our own, about a new version
    if (Letters.has(n)) Letters.send(this, n, null);
    Updates.look(getApplicationContext()); // the phone is awake now anyway
    if (!counts(n, ranks)) return;
    String pkg = n.getPackageName();
    if (Boolean.FALSE.equals(Rule.listed(this, pkg))) return;
    // Proof that it sends notifications, whatever its manifest says.
    if (!Rule.prefs(this).contains("s:" + pkg)) Rule.prefs(this).edit().putBoolean("s:" + pkg, true).apply();
    String person = chat(n);
    Player.play(this, Rule.load(this, person != null ? person : pkg), n.getKey());
  }

  @Override public void onNotificationRemoved(StatusBarNotification n) {
    Player.stop(n.getKey());
    Letters.gone(this, n);
  }
}
