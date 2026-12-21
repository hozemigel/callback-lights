package app.callback.lights;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import java.io.File;
import java.util.*;

public class Main extends Activity {
  static final int HOME = 0, EDIT = 1, QUIET = 2, ADD = 3, PEOPLE = 4, HELPER = 5, MENU = 6, BATTERY = 7, TWEAKS = 8, UPDATES = 9;
  static final String ADD_ROW = "+", HELPER_ROW = "!";
  static final String LATEST = "https://github.com/hozemigel/callback-lights/releases/latest";
  static final String HELPER_URL = LATEST + "/download/lights-helper.rpm", APP_URL = LATEST + "/download/lights.apk";
  static final int WHITE = 0xffffffff, GREY = 0xffbababa, TEAL = 0xff8fcdd2, UNLIT = 0xff343a3d;
  static final int[] COLORS = {0xffc4605a, 0xffcb8850, 0xffcdb260, 0xff68a874, 0xff5a98bb};
  static final String[] NAMES = {"Red", "Orange", "Yellow", "Green", "Blue"};
  static final String[] FIELDS = {"Lights", "Mode", "Time", "Speed", "Brightness"};
  static final String[][] VALUES = {{"Off", "On"}, Rule.MODES, Rule.TIMES, Rule.SPEEDS, Rule.LEVELS};

  final List<String[]> apps = new ArrayList<>(); // package, name
  final List<String[]> more = new ArrayList<>(); // not in the list: package, name, why
  final List<String[]> everyone = new ArrayList<>(), chats = new ArrayList<>(); // who can get lights of their own here, and those that match: key, name, why
  String typed = "";
  /** Letters on the number keys; pressing the same key again soon gives the next one. */
  static final String[] KEYS = {" 0", "1", "abc2", "def3", "ghi4", "jkl5", "mno6", "pqrs7", "tuv8", "wxyz9"};
  static final int AGAIN = 1000;
  int lastKey = -1, presses;
  long pressed;
  int screen = MENU, app, sel, top, lamp, helperFrom = MENU;
  Rule rule = new Rule();
  boolean allowed;
  Screen view;

  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    view = new Screen(this);
    view.setFocusable(true);
    view.setFocusableInTouchMode(true); // or Android uses the first arrow key only to leave touch mode
    view.setDefaultFocusHighlightEnabled(false);
    setContentView(view);
    view.requestFocus();
  }

  @Override protected void onResume() {
    super.onResume();
    String on = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
    allowed = on != null && on.contains(getPackageName() + "/");
    if (screen == HOME) loadApps();
    check(false);
    view.invalidate();
  }

  // ---- updates: off unless chosen, and then only a look at GitHub when Lights is opened ----

  SharedPreferences up() { return getSharedPreferences("updates", MODE_PRIVATE); }
  boolean updates() { return up().getBoolean("on", false); }
  volatile boolean checking;
  long checkStart;
  /** Checking shows for at least a moment, or "Up to date" would just flash up. */
  boolean busy() { return checking || SystemClock.uptimeMillis() - checkStart < 1200; }

  void setUpdates(boolean on) { up().edit().putBoolean("on", on).apply(); if (on) check(true); view.invalidate(); }

  /** Asks GitHub which release is the newest, at most once a day unless asked now. Nothing else is sent. */
  void check(boolean now) {
    if (!updates() || checking) return;
    if (!now && System.currentTimeMillis() - up().getLong("checked", 0) < 24 * 3600 * 1000L) return;
    checking = true; checkStart = SystemClock.uptimeMillis();
    new Thread(() -> {
      String v = null;
      try {
        // The latest release sends the browser on to its tag, such as .../tag/v1.9.3: that is all we need.
        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(LATEST).openConnection();
        c.setInstanceFollowRedirects(false); c.setRequestMethod("HEAD"); c.setConnectTimeout(15000); c.setReadTimeout(15000);
        String to = c.getHeaderField("Location");
        c.disconnect();
        if (to != null && to.matches(".*/tag/v?[0-9]+(\\.[0-9]+)*")) v = to.substring(to.lastIndexOf('/') + 1).replaceFirst("^v", "");
      } catch (Exception e) { }
      SharedPreferences.Editor e = up().edit().putBoolean("failed", v == null);
      if (v != null) e.putString("latest", v).putLong("checked", System.currentTimeMillis());
      e.apply();
      checking = false;
      view.postInvalidate();
    }).start();
    view.invalidate();
  }

  String latest() { return up().getString("latest", ""); }
  /** The helper's version; helpers before 1.9.3 only said "1". */
  String helperVersion() { return Events.read(new File(Events.dir(this), "helper")); }
  boolean appOld() { return updates() && newer(latest(), version()); }
  boolean helperOld() { return updates() && Events.helper(this) && newer(latest(), helperVersion()); }

  /** What can be downloaded on the Updates page: name, link, what it says under it.
   *  With the helper one file is enough: the helper carries the app of the same version. */
  List<String[]> downloads() {
    List<String[]> l = new ArrayList<>();
    if (helperOld()) l.add(new String[]{"Lights " + latest() + " is out", HELPER_URL, "Press OK to download app and helper"});
    else if (appOld()) l.add(new String[]{"Lights " + latest() + " is out", APP_URL, "Press OK to download"});
    if (!l.isEmpty()) l.add(new String[]{"Separate files", LATEST, "Not recommended. Opens GitHub"});
    return l;
  }

  static boolean newer(String a, String than) {
    if (a.isEmpty()) return false;
    String[] x = a.split("\\."), y = than.split("\\.");
    for (int i = 0; i < Math.max(x.length, y.length); i++) {
      int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
      if (p != q) return p > q;
    }
    return false;
  }
  static int num(String s) { try { return Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return 0; } }

  String updatesSummary() {
    if (!updates()) return "Off. Lights stays offline";
    if (busy()) return "Checking...";
    List<String[]> d = downloads();
    if (!d.isEmpty()) return d.get(0)[0];
    if (latest().isEmpty()) return up().getBoolean("failed", false) ? "Could not check" : "On";
    return "Up to date";
  }

  /** Only the notification part needs notification access. */
  boolean locked() { return !allowed && screen != MENU && screen != BATTERY && screen != TWEAKS && screen != HELPER && screen != UPDATES; }

  /** IPv6 on Wi-Fi as chosen here: "off", "on", or "" when never touched. The helper reads it. */
  File wifiFile() { return new File(getFilesDir(), "wifi-ipv6"); }
  String wifi() { return Events.read(wifiFile()); }
  void setWifi(boolean off) {
    try (java.io.FileWriter w = new java.io.FileWriter(wifiFile())) { w.write(off ? "off\n" : "on\n"); }
    catch (java.io.IOException e) { android.widget.Toast.makeText(this, "Could not save", android.widget.Toast.LENGTH_LONG).show(); }
    view.invalidate();
  }
  /** What the helper last did, so the page can say when it is done. */
  String wifiDone() { return Events.read(new File(Events.dir(this), "wifi")); }

  /** The phone's own blue light for chats: "on", or "off" / "" (the helper turns it off). The helper reads it. */
  File blueFile() { return new File(getFilesDir(), "blue-light"); }
  boolean blue() { return "on".equals(Events.read(blueFile())); }
  void setBlue(boolean on) {
    try (java.io.FileWriter w = new java.io.FileWriter(blueFile())) { w.write(on ? "on\n" : "off\n"); }
    catch (java.io.IOException e) { android.widget.Toast.makeText(this, "Could not save", android.widget.Toast.LENGTH_LONG).show(); }
    view.invalidate();
  }
  String blueDone() { return Events.read(new File(Events.dir(this), "blue")); }

  /** Where sound goes: "auto" (the phone decides), "speaker" or "bluetooth". The helper reads it. */
  static final String[] SOUND = {"auto", "speaker", "bluetooth"}, SOUND_NAMES = {"Auto", "Speaker", "Bluetooth"};
  File soundFile() { return new File(getFilesDir(), "sound"); }
  int sound() { int i = Arrays.asList(SOUND).indexOf(Events.read(soundFile())); return Math.max(i, 0); }
  void setSound(int i) {
    try (java.io.FileWriter w = new java.io.FileWriter(soundFile())) { w.write(SOUND[i] + "\n"); }
    catch (java.io.IOException e) { android.widget.Toast.makeText(this, "Could not save", android.widget.Toast.LENGTH_LONG).show(); }
    view.invalidate();
  }
  String soundDone() { return Events.read(new File(Events.dir(this), "sound")); }
  /** Where sound goes right now, as the helper last heard from the phone. */
  String soundNow() {
    String r = Events.read(new File(Events.dir(this), "route"));
    if (r.startsWith("bluetooth")) return "Bluetooth";
    if (r.equals("speaker")) return "Speaker";
    if (r.startsWith("head")) return "Headphones";
    if (r.equals("earpiece")) return "Earpiece";
    return r;
  }

  /** Left and right on a Tweaks row. */
  void tweak(int d) {
    if (sel == 0) setWifi(!"off".equals(wifi()));
    else if (sel == 1) setBlue(!blue());
    else setSound((sound() + d + SOUND.length) % SOUND.length);
  }

  static final File BAT = new File("/sys/class/power_supply/battery");

  int milliamps() { try { return Math.abs(Integer.parseInt(Events.read(new File(BAT, "current_now")))) / 1000; } catch (NumberFormatException e) { return 0; } }

  /** How fast it charges, in watts. */
  String charge() {
    int ma = milliamps();
    float volts;
    try { volts = Integer.parseInt(Events.read(new File(BAT, "voltage_now"))) / 1e6f; } catch (NumberFormatException e) { return ma + " mA"; }
    return String.format(Locale.US, "%.1f W", ma * volts / 1000);
  }

  long asked;
  /** Asks the helper for fresh numbers, now and then while the Battery page is open. */
  void ask() {
    long now = SystemClock.elapsedRealtime();
    if (now - asked < 5000) return;
    asked = now;
    try (java.io.FileWriter w = new java.io.FileWriter(new File(getFilesDir(), "battery-ask"))) { w.write(now + "\n"); } catch (java.io.IOException e) { }
  }

  /** What the helper last counted since the phone was unplugged. */
  Map<String, Integer> batteryStats() {
    Map<String, Integer> v = new HashMap<>();
    for (String kv : Events.read(new File(Events.dir(this), "battery-stats")).split(" ")) {
      int e = kv.indexOf('=');
      if (e > 0) try { v.put(kv.substring(0, e), Integer.parseInt(kv.substring(e + 1))); } catch (NumberFormatException x) { }
    }
    return v;
  }

  /** Battery temperature in °C, or -99 when the phone does not say. */
  int temperature() { try { return Math.round(Integer.parseInt(Events.read(new File(BAT, "temp"))) / 10f); } catch (NumberFormatException e) { return -99; } }

  String version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; } }

  static String duration(int s) { int h = s / 3600, m = s / 60 % 60; return h > 0 ? h + " h " + m + " min" : m + " min"; }

  @Override protected void onPause() { super.onPause(); Player.stop("test"); }

  void loadApps() {
    PackageManager pm = getPackageManager();
    apps.clear(); more.clear();
    Set<String> seen = new HashSet<>();
    for (ResolveInfo i : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
      String p = i.activityInfo.packageName;
      boolean system = (i.activityInfo.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
      if (p.equals(getPackageName()) || !seen.add(p)) continue;
      String name = i.activityInfo.applicationInfo.loadLabel(pm).toString();
      Boolean said = Rule.listed(this, p);
      boolean sends = Rule.own(this, p) || Rule.prefs(this).contains("s:" + p) || canNotify(pm, p);
      if (said != null ? said : !system && sends) apps.add(new String[]{p, name});
      else more.add(new String[]{p, name, said != null ? "Removed" : sends ? "System app" : "No notifications"});
    }
    if (Events.helper(this)) for (String[] e : Events.ROWS)
      if (Boolean.FALSE.equals(Rule.listed(this, e[0]))) more.add(new String[]{e[0], e[1], "Removed"});
    more.sort((x, y) -> x[1].compareToIgnoreCase(y[1]));
    apps.sort((x, y) -> {
      boolean a = Rule.own(this, x[0]), b = Rule.own(this, y[0]);
      return a != b ? (a ? -1 : 1) : x[1].compareToIgnoreCase(y[1]);
    });
    if (Events.helper(this)) for (int i = Events.ROWS.length - 1; i >= 0; i--)
      if (!Boolean.FALSE.equals(Rule.listed(this, Events.ROWS[i][0]))) apps.add(0, Events.ROWS[i]);
    for (int i = apps.size() - 1; i >= 0; i--) apps.addAll(i + 1, Rule.people(this, apps.get(i)[0]));
    apps.add(new String[]{ADD_ROW, "Add to list"});
    // Where Calls and SMS will be once the helper is there, so nobody has to scroll for it.
    if (!Events.helper(this)) apps.add(0, new String[]{HELPER_ROW, "Calls, SMS, charging"});
    if (screen == HOME) sel = Math.min(sel, apps.size() - 1);
  }

  /** Since Android 13 an app has to ask before it can send any. Older ones may always send. */
  static boolean canNotify(PackageManager pm, String pkg) {
    try {
      PackageInfo i = pm.getPackageInfo(pkg, PackageManager.GET_PERMISSIONS);
      return i.applicationInfo.targetSdkVersion < 33
        || i.requestedPermissions != null && Arrays.asList(i.requestedPermissions).contains("android.permission.POST_NOTIFICATIONS");
    } catch (PackageManager.NameNotFoundException e) { return true; }
  }

  // ---- what the keys do ----

  int count() { return screen == MENU ? 5 : screen == UPDATES ? 1 + (busy() ? 0 : downloads().size()) : screen == BATTERY ? 1 : screen == TWEAKS ? (Events.helper(this) ? 3 : 1) : screen == HOME ? apps.size() : screen == ADD ? more.size() : screen == PEOPLE ? chats.size() : screen == QUIET ? 3 : removeRow() + 1; }

  /** On the page of an app, calls or SMS, row 6 leads to its people. */
  boolean hasPeople() { String k = apps.get(app)[0]; return !Rule.isPerson(k) && (!k.startsWith("@") || k.equals(Events.CALL) || k.equals(Events.MISSED) || k.equals(Events.SMS)); }

  int removeRow() { return hasPeople() ? 7 : 6; }

  void people() {
    Player.stop("test");
    String pkg = apps.get(app)[0];
    SharedPreferences had = Rule.prefs(this);
    everyone.clear();
    Set<String> names = new HashSet<>();
    for (String[] p : Rule.people(this, pkg)) names.add(p[1]);
    for (Map.Entry<String, String> e : Listener.recent.entrySet()) {
      if (!Rule.app(e.getKey()).equals(pkg) || had.contains("n:" + e.getKey()) || had.contains("n:" + Rule.person(pkg, e.getValue()))) continue;
      everyone.add(0, new String[]{e.getKey(), e.getValue(), "Wrote recently"});
      names.add(e.getValue());
    }
    // Messengers show a contact under the name it has in the contacts, so the name is enough.
    for (String n : Contacts.names(this)) if (!names.contains(n)) everyone.add(new String[]{Rule.person(pkg, n), n, "Contact"});
    screen = PEOPLE; lastKey = -1; type("");
  }

  void type(String s) {
    typed = s; sel = 0; top = 0; chats.clear();
    for (String[] p : everyone) if (s.isEmpty() || Contacts.matches(p[1], s)) chats.add(p);
    view.invalidate();
  }

  void press(int digit, long when) {
    boolean again = digit == lastKey && when - pressed < AGAIN && !typed.isEmpty();
    presses = again ? presses + 1 : 0; lastKey = digit; pressed = when;
    type((again ? typed.substring(0, typed.length() - 1) : typed) + KEYS[digit].charAt(presses % KEYS[digit].length()));
    view.postInvalidateDelayed(AGAIN); // the cursor shows when the next letter can come
  }

  void erase() { lastKey = -1; type(typed.substring(0, typed.length() - 1)); }

  /** To the next or previous first letter. */
  void letter(int d) {
    if (chats.isEmpty()) return;
    int n = chats.size(), i = sel;
    do i = (i + d + n) % n; while (i != sel && initial(i).equals(initial(sel)));
    if (d < 0) while (i > 0 && initial(i - 1).equals(initial(i))) i--;
    sel = i; view.invalidate();
  }

  String initial(int i) { String[] p = chats.get(i); return p[2] + p[1].substring(0, p[1].offsetByCodePoints(0, 1)).toUpperCase(); }

  void choose() {
    if (!Contacts.allowed(this)) requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, 1);
    people();
  }

  @Override public void onRequestPermissionsResult(int code, String[] what, int[] said) { if (screen == PEOPLE) people(); }

  /** A person starts with the lights of the app, ready to be changed. */
  void addPerson(int i) {
    if (i >= chats.size()) return;
    String key = chats.get(i)[0];
    Rule r = Rule.load(this, apps.get(app)[0]);
    r.on = true; r.save(this, key);
    Rule.addPerson(this, key, chats.get(i)[1]);
    home(key); open(sel);
  }

  void home(String pkg) {
    screen = HOME; sel = 0; loadApps();
    for (int i = 0; i < apps.size(); i++) if (apps.get(i)[0].equals(pkg)) sel = i;
    view.invalidate();
  }

  void add(int i) {
    if (i >= more.size()) return;
    String pkg = more.get(i)[0];
    Rule.list(this, pkg, true); charging(pkg); home(pkg);
  }

  void remove() {
    Player.stop("test");
    int at = app;
    String key = apps.get(app)[0];
    if (Rule.isPerson(key)) { Rule.removePerson(this, key); home(Rule.app(key)); return; }
    Rule.list(this, apps.get(app)[0], false); charging(apps.get(app)[0]); home(""); sel = Math.min(at, apps.size() - 1);
  }

  void open(int i) {
    if (apps.get(i)[0].equals(ADD_ROW)) { screen = ADD; sel = 0; view.invalidate(); return; }
    if (apps.get(i)[0].equals(HELPER_ROW)) { helperPage(HOME); return; }
    app = i; rule = Rule.load(this, apps.get(i)[0]); screen = EDIT; sel = 0; lamp = rule.lamps == 0 ? 0 : Integer.numberOfTrailingZeros(rule.lamps); view.invalidate(); }

  void helperPage(int from) { helperFrom = from; screen = HELPER; sel = 0; view.invalidate(); }

  void menu(int row) { screen = MENU; sel = row; view.invalidate(); }

  void openMenu(int row) {
    if (row == 0) home("");
    else if (row == 1) { screen = BATTERY; sel = 0; view.invalidate(); }
    else if (row == 2) { screen = TWEAKS; sel = 0; view.invalidate(); }
    else if (row == 3) helperPage(MENU);
    else { screen = UPDATES; sel = 0; view.invalidate(); }
  }

  void back() {
    Player.stop("test");
    if (screen == MENU) { finish(); return; }
    if (screen == HOME) { menu(0); return; }
    if (screen == BATTERY) { menu(1); return; }
    if (screen == TWEAKS) { menu(2); return; }
    if (screen == UPDATES) { menu(4); return; }
    if (screen == HELPER && helperFrom == MENU) { menu(3); return; }
    if (screen == HELPER && (helperFrom == BATTERY || helperFrom == TWEAKS)) { screen = helperFrom; sel = 0; view.invalidate(); return; }
    if (screen == PEOPLE && !typed.isEmpty()) { erase(); return; }
    if (screen == PEOPLE) { open(app); sel = 6; return; }
    home(screen == EDIT ? apps.get(app)[0] : screen == ADD ? ADD_ROW : screen == HELPER && !Events.helper(this) ? HELPER_ROW : "");
  }

  void action() {
    if (locked()) return;
    if (screen == HELPER) download();
    else if (screen == UPDATES) check(true);
    else if (screen == HOME) { screen = QUIET; sel = 0; }
    else if (screen == EDIT) { if ("test".equals(Player.key)) Player.stop("test"); else Player.play(this, rule, "test"); }
    view.invalidate();
    view.postInvalidateDelayed(80); // the player answers from its own thread
  }

  void ok() {
    if (locked()) startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
    else if (screen == MENU) openMenu(sel);
    else if (screen == BATTERY) { if (!Events.helper(this)) helperPage(BATTERY); }
    else if (screen == TWEAKS) { if (Events.helper(this)) tweak(1); else helperPage(TWEAKS); }
    else if (screen == UPDATES) { if (sel == 0) setUpdates(!updates()); else get(sel - 1); }
    else if (screen == HOME) open(sel);
    else if (screen == HELPER) { if (Events.helper(this)) home(Events.ROWS[0][0]); else download(); }
    else if (screen == ADD) add(sel);
    else if (screen == EDIT && sel == 0) toggle(lamp);
    else if (screen == PEOPLE) addPerson(sel);
    else if (screen == EDIT && sel == removeRow()) remove();
    else if (screen == EDIT && sel == 6) choose();
    else change(1);
  }

  /** The phone hands the link to the Sailfish browser, which saves the file in Downloads. */
  void download() { open(HELPER_URL); }

  void get(int i) { List<String[]> d = downloads(); if (i < d.size()) open(d.get(i)[1]); }

  void open(String url) {
    try { startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url))); }
    catch (ActivityNotFoundException e) { android.widget.Toast.makeText(this, "No browser found", android.widget.Toast.LENGTH_LONG).show(); }
  }

  void toggle(int i) { lamp = i; sel = 0; rule.lamps ^= 1 << i; saved(); }

  void saved() { Player.stop("test"); rule.save(this, apps.get(app)[0]); charging(apps.get(app)[0]); view.invalidate(); }

  /** Charging may be lit right now: let it follow the change. */
  void charging(String pkg) { if (pkg.equals(Events.CHARGE) || pkg.equals(Events.FULL)) Events.battery(getApplicationContext(), false); }

  void change(int d) {
    if (screen == PEOPLE) { letter(d); return; }
    if (screen == TWEAKS) { if (Events.helper(this)) tweak(d); return; }
    if (screen == BATTERY) return;
    if (screen == UPDATES) { if (sel == 0) setUpdates(!updates()); return; }
    if (screen == MENU || screen == HELPER || screen == HOME || screen == ADD || screen == EDIT && sel >= 6) return;
    if (screen == QUIET) {
      SharedPreferences p = Rule.prefs(this);
      if (sel == 0) p.edit().putBoolean("quiet", !p.getBoolean("quiet", true)).apply();
      else { String k = sel == 1 ? "from" : "to"; p.edit().putInt(k, (p.getInt(k, sel == 1 ? 23 : 7) + d + 24) % 24).apply(); }
      view.invalidate();
      return;
    }
    if (sel == 0) { lamp = (lamp + d + 5) % 5; view.invalidate(); return; }
    int n = VALUES[sel - 1].length;
    if (sel == 1) rule.on = !rule.on;
    if (sel == 2) rule.mode = (rule.mode + d + n) % n;
    if (sel == 3) rule.time = (rule.time + d + n) % n;
    if (sel == 4) rule.speed = (rule.speed + d + n) % n;
    if (sel == 5) rule.level = (rule.level + d + n) % n;
    saved();
  }

  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    int k = e.getKeyCode();
    boolean down = e.getAction() == KeyEvent.ACTION_DOWN, first = down && e.getRepeatCount() == 0;
    if (screen == PEOPLE && !locked()) {
      int ch = Character.toLowerCase(e.getUnicodeChar());
      if (k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9) { if (first) press(k - KeyEvent.KEYCODE_0, e.getEventTime()); return true; }
      if (Character.isLetterOrDigit(ch)) { if (first) { lastKey = -1; type(typed + (char) ch); } return true; }
      if (k == KeyEvent.KEYCODE_DEL) { if (down && !typed.isEmpty()) erase(); return true; }
    }
    switch (k) {
      // On release, or the release would land in whatever is behind us.
      case KeyEvent.KEYCODE_BACK: if (!down) back(); return true;
      case KeyEvent.KEYCODE_MENU: if (first) action(); return true;
      case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: if (first) ok(); return true;
      case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_DPAD_DOWN:
        if (down && !locked()) { int n = Math.max(1, count()); sel = (sel + (k == KeyEvent.KEYCODE_DPAD_UP ? n - 1 : 1)) % n; view.invalidate(); }
        return true;
      case KeyEvent.KEYCODE_DPAD_LEFT: if (down && !locked()) change(-1); return true;
      case KeyEvent.KEYCODE_DPAD_RIGHT: if (down && !locked()) change(1); return true;
    }
    return super.dispatchKeyEvent(e);
  }

  // ---- what it looks like: one 320 wide page, drawn in dp ----

  static class Screen extends View {
    final Main m;
    final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    final List<Object[]> taps = new ArrayList<>();
    final Shader glow = new RadialGradient(0, 0, 1, new int[]{0x943aa9b1, 0x4d3aa9b1, 0x003aa9b1}, new float[]{0, .5f, 1}, Shader.TileMode.CLAMP);
    float H;

    Screen(Main m) { super(m); this.m = m; p.setTypeface(Typeface.createFromAsset(m.getAssets(), "SourceSans3-Regular.ttf")); }

    void text(Canvas c, String s, float x, float y, float size, int color, Paint.Align a, float max) {
      p.setTextSize(size); p.setColor(color); p.setTextAlign(a);
      if (p.measureText(s) > max) { int n = p.breakText(s, true, max - p.measureText("…"), null); s = s.substring(0, n).trim() + "…"; }
      c.drawText(s, x, y, p);
    }

    void tap(float l, float t, float r, float b, Runnable f) { taps.add(new Object[]{new RectF(l, t, r, b), f}); }

    void selected(Canvas c, float y, float h) {
      c.save(); c.clipRect(0, y, 320, y + h); c.translate(128, y + h / 2); c.scale(198, h * .7f);
      p.setColor(WHITE); p.setShader(glow); c.drawCircle(0, 0, 1, p); p.setShader(null); c.restore();
    }

    void arrow(Canvas c, float x, float y, int d, int color) {
      p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2); p.setColor(color);
      c.drawLine(x - 3 * d, y - 6, x + 3 * d, y, p); c.drawLine(x + 3 * d, y, x - 3 * d, y + 6, p);
      p.setStyle(Paint.Style.FILL);
    }

    /** A small turning arc, for while something is being done. */
    void spinner(Canvas c, float cx, float cy) {
      p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2.5f); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(TEAL);
      c.drawArc(new RectF(cx - 7, cy - 7, cx + 7, cy + 7), SystemClock.uptimeMillis() % 900 * 360f / 900, 270, false, p);
      p.setStyle(Paint.Style.FILL); p.setStrokeCap(Paint.Cap.BUTT);
      postInvalidateDelayed(16);
    }

    void option(Canvas c, int i, float y, float h, String label, String value) { option(c, i, y, h, label, value, false); }

    /** With busy, a turning arc follows the value until the helper has done it. */
    void option(Canvas c, int i, float y, float h, String label, String value, boolean busy) {
      boolean on = m.sel == i;
      if (on) selected(c, y, h);
      text(c, label, 16, y + h / 2 + 7, 20, WHITE, Paint.Align.LEFT, 134);
      arrow(c, 170, y + h / 2, -1, on ? WHITE : GREY); arrow(c, 298, y + h / 2, 1, on ? WHITE : GREY);
      if (busy) {
        p.setTextSize(19);
        float w = Math.min(p.measureText(value), 88), x = 234 - (w + 20) / 2; // text and arc together, centred
        text(c, value, x, y + h / 2 + 7, 19, on ? 0xffd9eef0 : GREY, Paint.Align.LEFT, 88);
        spinner(c, x + w + 13, y + h / 2);
      } else text(c, value, 234, y + h / 2 + 7, 19, on ? 0xffd9eef0 : GREY, Paint.Align.CENTER, 112);
      tap(148, y, 200, y + h, () -> { m.sel = i; m.change(-1); });
      tap(200, y, 320, y + h, () -> { m.sel = i; m.change(1); });
    }

    /** First row to draw so that the selected one is in view. */
    int scroll(int n) {
      int fit = (int) ((H - 90) / 56);
      m.top = Math.max(0, Math.min(Math.max(m.sel - fit + 1, Math.min(m.top, m.sel)), n - fit));
      return Math.min(n, m.top + fit);
    }

    void row(Canvas c, int i, float y, String name, String sub, float max) { row(c, i, y, 36, name, sub, max); }

    void row(Canvas c, int i, float y, float x, String name, String sub, float max) {
      boolean on = i == m.sel;
      if (on) { selected(c, y, 56); p.setColor(WHITE); c.drawCircle(x - 15, y + 28, 5, p); }
      text(c, name, x, y + 25, 22, WHITE, Paint.Align.LEFT, max);
      text(c, sub, x, y + 44, 15, on ? 0xffd9eef0 : GREY, Paint.Align.LEFT, max);
    }

    /** Label on the left, value on the right, one per line. */
    void table(Canvas c, float y, String... pairs) {
      for (int i = 0; i + 1 < pairs.length; i += 2, y += 26) {
        text(c, pairs[i], 16, y, 17, GREY, Paint.Align.LEFT, 160);
        text(c, pairs[i + 1], 304, y, 17, WHITE, Paint.Align.RIGHT, 140);
      }
    }

    void note(Canvas c, float y, String... lines) { for (String s : lines) { text(c, s, 16, y, 17, GREY, Paint.Align.LEFT, 290); y += 23; } }

    @Override protected void onDraw(Canvas c) {
      float d = getWidth() / 320f;
      H = getHeight() / d; c.scale(d, d); c.drawColor(0xff101315); taps.clear();
      String title = "Notifications", left = "Back", right = "";
      boolean helper = Events.helper(m);
      if (m.screen == MENU) {
        title = "Lights"; left = "Exit";
        String[][] rows = {
          {"Notifications", m.allowed ? "Colours for each app" : "Needs notification access"},
          {"Battery", Events.read(new File(BAT, "capacity")) + " %, " + (Events.read(new File(BAT, "status")).equals("Charging") ? "charging " + m.charge() : "using " + m.milliamps() + " mA")},
          {"Tweaks", !helper ? "Needs the helper" : "IPv6 " + ("off".equals(m.wifi()) ? "off" : "on") + ", blue light " + (m.blue() ? "on" : "off") + (m.sound() > 0 ? ", sound " + Main.SOUND_NAMES[m.sound()] : "")},
          {"Helper", helper ? "Installed" : "Calls, SMS, charging. Not installed"},
          {"Updates", m.updatesSummary()}};
        for (int i = 0; i < 5; i++) { float y = 46 + i * 56; int at = i; row(c, i, y, rows[i][0], rows[i][1], i == 4 ? 200 : 270); tap(0, y, 320, y + 56, () -> m.openMenu(at)); }
        text(c, "Version " + m.version(), 304, 46 + 4 * 56 + 44, 15, m.sel == 4 ? 0xffd9eef0 : GREY, Paint.Align.RIGHT, 90); // on the Updates row
        postInvalidateDelayed(helper ? 2000 : 1000); // live battery numbers; notices when the helper is installed
      } else if (m.screen == BATTERY) {
        title = "Battery";
        postInvalidateDelayed(2000); // live numbers
        String st = Events.read(new File(BAT, "status"));
        boolean charging = st.equals("Charging") || st.equals("Full");
        text(c, Events.read(new File(BAT, "capacity")) + " %", 16, 86, 34, WHITE, Paint.Align.LEFT, 140);
        text(c, st.equals("Full") ? "Full" : charging ? "Charging " + m.charge() : "Using " + m.milliamps() + " mA now", 304, 70, 18, GREY, Paint.Align.RIGHT, 160);
        int temp = m.temperature();
        // Batteries like 15 to 35 °C; from about 45 °C on, heat wears them out faster.
        if (temp > -50) text(c, "Battery " + temp + " °C" + (temp >= 45 ? ", hot" : ""), 304, 94, 18, temp >= 45 ? 0xffe0786f : GREY, Paint.Align.RIGHT, 160);
        if (!helper) {
          note(c, 130, "To see how long the battery lasts", "and what uses it, install the", "helper. Press OK.");
          tap(0, 46, 320, H - 44, () -> m.helperPage(BATTERY));
        } else {
          m.ask();
          Map<String, Integer> v = m.batteryStats();
          int since = v.getOrDefault("since", 0);
          if (charging) note(c, 130, "When you unplug the charger, this", "page will show how long the battery", "lasts and what uses it.");
          else if (since < 600) note(c, 130, "How long the battery lasts and what", "uses it will show here in 10 minutes.");
          else {
            int used = Math.max(0, v.getOrDefault("used", 0)), awake = v.getOrDefault("awake", 0), sleeps = v.getOrDefault("sleeps", 0);
            String[] names = {"wifi", "mobile", "battery", "alarm", "other"}, words = {"Wi-Fi", "Mobile network", "Battery check", "Alarms", "Other things"};
            int all = 0, top = 0;
            for (int i = 0; i < 5; i++) { int n = v.getOrDefault(names[i], 0); all += n; if (n > v.getOrDefault(names[top], 0)) top = i; }
            String lasts = "Not known yet"; // needs an hour and 2 % used
            if (used >= 2 && since >= 3600) {
              float life = 100 / (used * 3600f / since);
              lasts = life >= 48 ? String.format(Locale.US, "%.1f days", life / 24) : Math.round(life) + " hours";
            }
            text(c, "Since unplugged", 16, 136, 15, TEAL, Paint.Align.LEFT, 290);
            table(c, 164,
              "Time", duration(since),
              "Battery used", used + " %",
              "Full battery lasts", lasts,
              "Sleeping", Math.max(0, 100 - Math.round(awake * 100f / since)) + " % of the time",
              "Wake-ups", Math.round(sleeps * 3600f / since) + " an hour", // real ones: each sleep ends in one
              "Mostly from", all > 0 ? words[top] : "–");
          }
        }
      } else if (m.screen == TWEAKS) {
        title = "Tweaks";
        if (!helper) {
          note(c, 80, "Tweaks need the helper, because", "they change settings on the Sailfish", "side of the phone.", "", "Press OK to install it.");
          tap(0, 46, 320, H - 44, () -> m.helperPage(TWEAKS));
        } else {
          String w = m.wifi();
          boolean off = "off".equals(w), pending = !w.isEmpty() && !w.equals(m.wifiDone());
          option(c, 0, 46, 56, "IPv6 on Wi-Fi", off ? "Off" : "On", pending);
          boolean blue = m.blue(), bluePending = m.blueFile().exists() && !(blue ? "on" : "off").equals(m.blueDone());
          option(c, 1, 102, 56, "Blue light", blue ? "On" : "Off", bluePending);
          int snd = m.sound();
          boolean soundPending = m.soundFile().exists() && !Main.SOUND[snd].equals(m.soundDone());
          option(c, 2, 158, 56, "Sound out", Main.SOUND_NAMES[snd], soundPending);
          if (m.sel == 2) {
            String now = m.soundNow();
            note(c, 248, now.isEmpty() ? "" : "Sound goes to: " + now, "",
              "Stuck on the speaker, or on a", "Bluetooth device that is gone?", "Pick where it should go, then set", "it back to Auto.");
            postInvalidateDelayed(1000); // follows the phone
          }
          else if (m.sel == 0) note(c, 248, "Some home routers wake the phone", "every few seconds over IPv6. Off", "saves battery then: on one phone", "standby went from 3.5 to 5 days.",
            "Wi-Fi still works, over IPv4.", "Mobile data is not changed.");
          else note(c, 248, "The phone's own blue light for chats.", "The helper turns it off, so it does", "not mix with your colours in Lights.",
            "On: the phone blinks blue as well.", "Blue is still yours to pick for", "any app in Notifications.");
          if (pending || bluePending || soundPending) postInvalidateDelayed(1000);
        }
      } else if (m.screen == UPDATES) {
        title = "Updates"; right = m.updates() ? "Check now" : "";
        option(c, 0, 46, 56, "Updates", m.updates() ? "On" : "Off");
        boolean busy = m.updates() && m.busy();
        List<String[]> dl = busy ? new ArrayList<>() : m.downloads();
        float y = 102;
        for (int i = 0; i < dl.size(); i++, y += 56) {
          int at = i;
          row(c, i + 1, y, dl.get(i)[0], dl.get(i)[2], 270);
          tap(0, y, 320, y + 56, () -> m.get(at));
        }
        List<String> lines = new ArrayList<>();
        if (m.updates()) {
          if (busy) {
            // A turning arc while GitHub is asked.
            spinner(c, 24, y + 28);
            text(c, "Checking...", 42, y + 34, 17, GREY, Paint.Align.LEFT, 250);
          } else if (!dl.isEmpty()) lines.add("Then tap the file to install it.");
          else if (!m.latest().isEmpty()) lines.add("Up to date.");
          else if (m.up().getBoolean("failed", false)) lines.add("Could not check. Is there internet?");
          lines.add("");
        }
        if (dl.isEmpty()) lines.addAll(Arrays.asList("Off: Lights never goes online.", "", "On: once a day, when you open Lights,", "it asks GitHub for the newest version.", "Nothing about you is sent."));
        note(c, y + 34, lines.toArray(new String[0]));
      } else if (m.locked()) {
        note(c, 80, "To light up when a message comes,", "Lights has to see notifications.", "", "Press OK and turn on Lights", "in the list.");
        tap(0, 46, 320, H - 44, m::ok);
      } else if (m.screen == HOME) {
        right = "Quiet hours";
        for (int end = scroll(m.apps.size()), i = m.top; i < end; i++) {
          float y = 46 + (i - m.top) * 56; int at = i; String pkg = m.apps.get(i)[0];
          tap(0, y, 320, y + 56, () -> m.open(at));
          if (pkg.equals(ADD_ROW)) { row(c, i, y, "Add to list", m.more.size() + " not in the list", 270); continue; }
          if (pkg.equals(HELPER_ROW)) { row(c, i, y, "Calls, SMS, charging", "Install the helper", 270); continue; }
          Rule r = Rule.load(m, pkg);
          boolean person = Rule.isPerson(pkg); // under their app, a step in
          row(c, i, y, person ? 56 : 36, m.apps.get(i)[1], r.summary(pkg), person ? 176 : 196);
          for (int k = 0; k < 5; k++) { p.setColor(r.has(k) ? COLORS[k] : UNLIT); if (r.has(k) && !r.on) p.setAlpha(90); c.drawCircle(248 + k * 13, y + 28, 4, p); }
        }
      } else if (m.screen == HELPER && helper) {
        title = "Helper"; right = "Update";
        String hv = m.helperVersion();
        note(c, 80, "The helper" + (hv.contains(".") ? " " + hv : "") + " is installed.", "", "Calls, Missed call, SMS, Charging,", "Battery full and Battery low are", "at the top of Notifications.", "", "The phone's own blue light is off.", "Want it back? Tweaks, Blue light.", "", "Update downloads the newest helper,", "with the app in it.");
        tap(0, 46, 320, H - 44, () -> m.home(Events.ROWS[0][0]));
      } else if (m.screen == HELPER) {
        title = "Helper"; right = "Download";
        postInvalidateDelayed(1000); // notices when the helper is installed
        note(c, 70, "The helper adds calls, SMS and", "charging, runs as root, and turns off", "the blue light (back on in Tweaks).", "",
          "1. Press Download. A white browser", "    page opens: that is normal, the", "    file is downloading.",
          "2. Wait for File downloaded at the", "    top of the screen and tap it.", "3. Install it. Then close the browser.", "",
          "Needs internet and Untrusted", "software allowed in Settings.", "It also makes Battery and Tweaks work.");
        tap(0, 46, 320, H - 44, m::download);
      } else if (m.screen == ADD) {
        title = "Add to list";
        if (m.more.isEmpty()) note(c, 80, "Everything is already in the list.");
        for (int end = scroll(m.more.size()), i = m.top; i < end; i++) {
          float y = 46 + (i - m.top) * 56; int at = i;
          row(c, i, y, m.more.get(i)[1], m.more.get(i)[2], 270);
          tap(0, y, 320, y + 56, () -> m.add(at));
        }
      } else if (m.screen == PEOPLE) {
        title = m.typed.isEmpty() ? "Type a name to search" : "Search: " + m.typed.substring(0, 1).toUpperCase() + m.typed.substring(1) + (m.lastKey >= 0 && SystemClock.uptimeMillis() - m.pressed < AGAIN ? "" : "|"); left = m.typed.isEmpty() ? "Back" : "Delete";
        if (!m.typed.isEmpty()) { if (m.chats.isEmpty()) note(c, 80, "Nobody found."); }
        else if (!Contacts.allowed(m)) { if (m.chats.isEmpty()) note(c, 80, "To choose from your contacts,", "Lights has to see them.", "", "Go back, choose Add a person", "again and allow contacts.", "", "If it no longer asks, allow them", "for Lights in Android settings."); }
        else if (m.chats.isEmpty()) note(c, 80, "No contacts with a number.");
        for (int end = scroll(m.chats.size()), i = m.top; i < end; i++) {
          float y = 46 + (i - m.top) * 56; int at = i;
          row(c, i, y, m.chats.get(i)[1], m.chats.get(i)[2], 270);
          tap(0, y, 320, y + 56, () -> m.addPerson(at));
        }
      } else if (m.screen == EDIT) {
        boolean test = "test".equals(Player.key);
        title = m.apps.get(m.app)[1]; right = test ? "Stop" : "Test";
        for (int i = 0; i < 5; i++) {
          float x = 44 + i * 58; int at = i; boolean lit = m.rule.has(i), here = m.sel == 0 && m.lamp == i;
          // Every light keeps its own colour: faint when off, full when on or under the cursor.
          float a = test ? .18f + .82f * m.rule.glow(i, SystemClock.elapsedRealtime() - Player.start) : lit || here ? 1 : .3f;
          p.setColor(COLORS[i]); p.setAlpha(Math.round(255 * a));
          c.drawCircle(x, 76, 16, p);
          if (lit) {
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(3); p.setColor(0xff101315);
            c.drawLine(x - 6, 76, x - 2, 81, p); c.drawLine(x - 2, 81, x + 7, 71, p); p.setStyle(Paint.Style.FILL);
          }
          if (here) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2); p.setColor(WHITE); c.drawCircle(x, 76, 21, p); p.setStyle(Paint.Style.FILL); }
          text(c, NAMES[i], x, 116, 14, lit || here ? WHITE : GREY, Paint.Align.CENTER, 58);
          tap(x - 29, 48, x + 29, 128, () -> m.toggle(at));
        }
        boolean people = m.hasPeople(); int h = people ? 32 : 41, last = 134 + (people ? 6 : 5) * h;
        int[] v = {m.rule.on ? 1 : 0, m.rule.mode, m.rule.time, m.rule.speed, m.rule.level};
        for (int i = 0; i < 5; i++) option(c, i + 1, 134 + i * h, h, FIELDS[i], i == 2 ? Rule.time(v[2], m.apps.get(m.app)[0]) : VALUES[i][v[i]]);
        if (people) {
          if (m.sel == 6) selected(c, 134 + 5 * h, h);
          text(c, "Add a person", 16, 134 + 5.5f * h + 7, 20, WHITE, Paint.Align.LEFT, 270);
          arrow(c, 298, 134 + 5.5f * h, 1, m.sel == 6 ? WHITE : GREY);
          tap(0, 134 + 5 * h, 320, last, m::choose);
        }
        if (m.sel == m.removeRow()) selected(c, last, h);
        text(c, "Remove from list", 16, last + h / 2f + 7, 20, WHITE, Paint.Align.LEFT, 290);
        tap(0, last, 320, last + h, m::remove);
        if (test) postInvalidateDelayed(50);
        if (!Player.reachable()) title = "Lights can't be reached";
      } else {
        SharedPreferences s = Rule.prefs(m);
        title = "Quiet hours";
        option(c, 0, 46, 56, "Quiet hours", s.getBoolean("quiet", true) ? "On" : "Off");
        option(c, 1, 102, 56, "From", String.format("%02d:00", s.getInt("from", 23)));
        option(c, 2, 158, 56, "To", String.format("%02d:00", s.getInt("to", 7)));
        note(c, 248, "Lights stay off during quiet hours.", "Messages still arrive as usual.");
      }
      text(c, title, 16, 30, 18, TEAL, Paint.Align.LEFT, 288);
      text(c, left, 16, H - 16, 17, TEAL, Paint.Align.LEFT, 120);
      text(c, right, 304, H - 16, 17, TEAL, Paint.Align.RIGHT, 120);
      tap(0, H - 44, 160, H, m::back); tap(160, H - 44, 320, H, m::action);
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
      if (e.getAction() != MotionEvent.ACTION_UP) return true;
      float d = getWidth() / 320f;
      for (Object[] t : new ArrayList<>(taps)) if (((RectF) t[0]).contains(e.getX() / d, e.getY() / d)) { ((Runnable) t[1]).run(); break; }
      return true;
    }
  }
}
