package app.callback.lights;

import android.app.Notification;
import android.app.NotificationManager;
import android.os.Bundle;
import android.service.notification.*;
import android.util.Log;
import java.util.*;

public class Listener extends NotificationListenerService {
  /** Chats seen lately, newest last: the key of their rule and their name. Only in memory, so that a person can be picked from a list. */
  static final Map<String, String> recent = new LinkedHashMap<>();

  @Override public void onListenerConnected() {
    Log.i("Lights", "listening");
    Events.start(getApplicationContext());
    try {
      StatusBarNotification[] all = getActiveNotifications();
      if (all != null) for (StatusBarNotification n : all) if (counts(n, getCurrentRanking())) chat(n);
    } catch (RuntimeException e) { Log.w("Lights", "no active notifications: " + e); }
  }

  /** Whether this is something new to light up for. */
  static boolean counts(StatusBarNotification n, RankingMap ranks) {
    int flags = n.getNotification().flags;
    if (n.isOngoing() || (flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_FOREGROUND_SERVICE)) != 0) return false;
    Ranking rank = new Ranking();
    // Silent notifications ("Checking for new messages") are not messages.
    return ranks == null || !ranks.getRanking(n.getKey(), rank) || rank.getImportance() >= NotificationManager.IMPORTANCE_DEFAULT;
  }

  /** Remembers who this is from; returns the key of that person's own rule, or null if they have none. */
  String chat(StatusBarNotification n) {
    Bundle x = n.getNotification().extras;
    CharSequence t = x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE); // a group
    if (t == null || t.length() == 0) t = x.getCharSequence(Notification.EXTRA_TITLE);
    if (t == null) return null;
    String name = t.toString().replaceFirst("\\s*\\(\\d+ [^()]*\\)$", "").trim(); // "Mia (3 messages)"
    if (name.isEmpty()) return null;
    String id = n.getNotification().getShortcutId(), key = Rule.person(n.getPackageName(), id == null ? name : id);
    recent.remove(key); recent.put(key, name);
    if (recent.size() > 60) recent.remove(recent.keySet().iterator().next());
    String rule = Rule.find(this, n.getPackageName(), id, name);
    return rule != null || x.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION) ? rule : Contacts.linked(this, n.getPackageName(), name);
  }

  @Override public void onNotificationPosted(StatusBarNotification n, RankingMap ranks) {
    if (!counts(n, ranks)) return;
    String pkg = n.getPackageName();
    if (Boolean.FALSE.equals(Rule.listed(this, pkg))) return;
    // Proof that it sends notifications, whatever its manifest says.
    if (!Rule.prefs(this).contains("s:" + pkg)) Rule.prefs(this).edit().putBoolean("s:" + pkg, true).apply();
    String person = chat(n);
    Player.play(this, Rule.load(this, person != null ? person : pkg), n.getKey());
  }

  @Override public void onNotificationRemoved(StatusBarNotification n) { Player.stop(n.getKey()); }
}
