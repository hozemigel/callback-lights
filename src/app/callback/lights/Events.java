package app.callback.lights;

import android.content.Context;
import android.os.FileObserver;
import android.util.Log;
import java.io.*;

/** Calls, SMS and charging. The helper on the Sailfish side drops them here as small files. */
class Events {
  static final String CALL = "@call", MISSED = "@missed", SMS = "@sms", LOW = "@low", CHARGE = "@charge", FULL = "@full";
  static final String[][] ROWS = {{CALL, "Calls"}, {MISSED, "Missed call"}, {SMS, "SMS"}, {CHARGE, "Charging"}, {FULL, "Battery full"}, {LOW, "Battery low"}};
  static FileObserver watch;
  static boolean plugged, full, ringing;
  static String shown = "";

  static File dir(Context c) { return new File(c.getFilesDir(), "events"); }

  static boolean helper(Context c) { return new File(dir(c), "helper").exists(); }

  static synchronized void start(Context c) {
    if (watch != null) return;
    File d = dir(c); d.mkdirs();
    watch = new FileObserver(d.getPath(), FileObserver.MOVED_TO) {
      @Override public void onEvent(int e, String name) { if (name != null) event(c, name, read(new File(d, name))); }
    };
    watch.startWatching();
    String s = read(new File("/sys/class/power_supply/battery/status"));
    full = s.equals("Full") || s.equals("Charging") && read(new File("/sys/class/power_supply/battery/capacity")).equals("100");
    plugged = full || s.equals("Charging");
    battery(c, false);
  }

  static synchronized void event(Context c, String name, String v) {
    Log.i("Lights", "event " + name + " " + v);
    switch (name) {
      case "call":
        if (v.equals("ringing")) once(c, CALL);
        else {
          Player.stop(CALL);
          // An older missed call was still unseen when this one rang: its light comes back.
          if (ringing && v.equals("none") && read(new File(dir(c), "missed")).equals("on")) once(c, MISSED);
        }
        ringing = v.equals("ringing");
        break;
      case "missed": if (v.equals("on")) once(c, MISSED); else Player.stop(MISSED); break;
      case "sms": once(c, SMS); break;
      case "lock": if (v.equals("unlocked") && Rule.load(c, SMS).time == Rule.UNTIL_READ) Player.stop(SMS); break;
      case "charger": plugged = v.equals("on"); if (plugged) Player.stop(LOW); else full = false; battery(c, true); break;
      // Stays "full" until unplugged, or 99 % would start it all over.
      case "battery":
        if (plugged && v.equals("full")) { full = true; battery(c, true); }
        if (!plugged && (v.equals("low") || v.equals("empty"))) once(c, LOW);
        break;
    }
  }

  static void once(Context c, String what) { if (!Boolean.FALSE.equals(Rule.listed(c, what))) Player.play(c, Rule.load(c, what), what); }

  /** announce: also play a rule that only lasts some seconds. */
  static synchronized void battery(Context c, boolean announce) {
    String now = !plugged ? "" : full ? FULL : CHARGE;
    if (announce && now.equals(shown)) return;
    shown = now;
    Player.stop(CHARGE); Player.stop(FULL);
    Rule r = now.isEmpty() || Boolean.FALSE.equals(Rule.listed(c, now)) ? null : Rule.load(c, now);
    boolean stays = r != null && r.plays() && r.time == Rule.UNTIL_READ;
    Player.ambient(c, stays ? r : null);
    if (r != null && !stays && announce) Player.play(c, r, now);
  }

  static String read(File f) {
    try (BufferedReader b = new BufferedReader(new FileReader(f))) { String s = b.readLine(); return s == null ? "" : s.trim(); }
    catch (IOException e) { return ""; }
  }
}
