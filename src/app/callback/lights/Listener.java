package app.callback.lights;

import android.app.Notification;
import android.app.NotificationManager;
import android.service.notification.*;
import android.util.Log;

public class Listener extends NotificationListenerService {
  @Override public void onListenerConnected() { Log.i("Lights", "listening"); Events.start(getApplicationContext()); }

  @Override public void onNotificationPosted(StatusBarNotification n, RankingMap ranks) {
    int flags = n.getNotification().flags;
    if (n.isOngoing() || (flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_FOREGROUND_SERVICE)) != 0) return;
    Ranking rank = new Ranking();
    // Silent notifications ("Checking for new messages") are not messages.
    if (ranks.getRanking(n.getKey(), rank) && rank.getImportance() < NotificationManager.IMPORTANCE_DEFAULT) return;
    String pkg = n.getPackageName();
    if (Boolean.FALSE.equals(Rule.listed(this, pkg))) return;
    // Proof that it sends notifications, whatever its manifest says.
    if (!Rule.prefs(this).contains("s:" + pkg)) Rule.prefs(this).edit().putBoolean("s:" + pkg, true).apply();
    Player.play(this, Rule.load(this, pkg), n.getKey());
  }

  @Override public void onNotificationRemoved(StatusBarNotification n) { Player.stop(n.getKey()); }
}
