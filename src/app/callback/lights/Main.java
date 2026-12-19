package app.callback.lights;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import java.util.*;

public class Main extends Activity {
  static final int HOME = 0, EDIT = 1, QUIET = 2, ADD = 3;
  static final String ADD_ROW = "+";
  static final int WHITE = 0xffffffff, GREY = 0xffbababa, TEAL = 0xff8fcdd2, UNLIT = 0xff343a3d;
  static final int[] COLORS = {0xffc4605a, 0xffcb8850, 0xffcdb260, 0xff68a874, 0xff5a98bb};
  static final String[] NAMES = {"Red", "Orange", "Yellow", "Green", "Blue"};
  static final String[] FIELDS = {"Lights", "Mode", "Time", "Speed", "Brightness"};
  static final String[][] VALUES = {{"Off", "On"}, Rule.MODES, Rule.TIMES, Rule.SPEEDS, Rule.LEVELS};

  final List<String[]> apps = new ArrayList<>(); // package, name
  final List<String[]> more = new ArrayList<>(); // not in the list: package, name, why
  int screen, app, sel, top, lamp;
  Rule rule = new Rule();
  boolean allowed;
  Screen view;

  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    view = new Screen(this);
    view.setFocusable(true);
    view.setDefaultFocusHighlightEnabled(false);
    setContentView(view);
    view.requestFocus();
  }

  @Override protected void onResume() {
    super.onResume();
    String on = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
    allowed = on != null && on.contains(getPackageName() + "/");
    if (screen == HOME) loadApps();
    view.invalidate();
  }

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
    apps.add(new String[]{ADD_ROW, "Add to list"});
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

  int count() { return screen == HOME ? apps.size() : screen == ADD ? more.size() : screen == QUIET ? 3 : 7; }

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
    Rule.list(this, apps.get(app)[0], false); charging(apps.get(app)[0]); home(""); sel = Math.min(at, apps.size() - 1);
  }

  void open(int i) {
    if (apps.get(i)[0].equals(ADD_ROW)) { screen = ADD; sel = 0; view.invalidate(); return; }
    app = i; rule = Rule.load(this, apps.get(i)[0]); screen = EDIT; sel = 0; lamp = rule.lamps == 0 ? 0 : Integer.numberOfTrailingZeros(rule.lamps); view.invalidate(); }

  void back() {
    Player.stop("test");
    if (screen == HOME) { finish(); return; }
    home(screen == EDIT ? apps.get(app)[0] : screen == ADD ? ADD_ROW : "");
  }

  void action() {
    if (!allowed) return;
    if (screen == HOME) { screen = QUIET; sel = 0; }
    else if (screen == EDIT) { if ("test".equals(Player.key)) Player.stop("test"); else Player.play(this, rule, "test"); }
    view.invalidate();
    view.postInvalidateDelayed(80); // the player answers from its own thread
  }

  void ok() {
    if (!allowed) startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
    else if (screen == HOME) open(sel);
    else if (screen == ADD) add(sel);
    else if (screen == EDIT && sel == 0) toggle(lamp);
    else if (screen == EDIT && sel == 6) remove();
    else change(1);
  }

  void toggle(int i) { lamp = i; sel = 0; rule.lamps ^= 1 << i; saved(); }

  void saved() { Player.stop("test"); rule.save(this, apps.get(app)[0]); charging(apps.get(app)[0]); view.invalidate(); }

  /** Charging may be lit right now: let it follow the change. */
  void charging(String pkg) { if (pkg.equals(Events.CHARGE) || pkg.equals(Events.FULL)) Events.battery(getApplicationContext(), false); }

  void change(int d) {
    if (screen == HOME || screen == ADD || screen == EDIT && sel == 6) return;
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
    switch (k) {
      // On release, or the release would land in whatever is behind us.
      case KeyEvent.KEYCODE_BACK: if (!down) back(); return true;
      case KeyEvent.KEYCODE_MENU: if (first) action(); return true;
      case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: if (first) ok(); return true;
      case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_DPAD_DOWN:
        if (down && allowed) { int n = Math.max(1, count()); sel = (sel + (k == KeyEvent.KEYCODE_DPAD_UP ? n - 1 : 1)) % n; view.invalidate(); }
        return true;
      case KeyEvent.KEYCODE_DPAD_LEFT: if (down && allowed) change(-1); return true;
      case KeyEvent.KEYCODE_DPAD_RIGHT: if (down && allowed) change(1); return true;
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

    void option(Canvas c, int i, float y, float h, String label, String value) {
      boolean on = m.sel == i;
      if (on) selected(c, y, h);
      text(c, label, 16, y + h / 2 + 7, 20, WHITE, Paint.Align.LEFT, 134);
      arrow(c, 170, y + h / 2, -1, on ? WHITE : GREY); arrow(c, 298, y + h / 2, 1, on ? WHITE : GREY);
      text(c, value, 234, y + h / 2 + 7, 19, on ? 0xffd9eef0 : GREY, Paint.Align.CENTER, 112);
      tap(148, y, 200, y + h, () -> { m.sel = i; m.change(-1); });
      tap(200, y, 320, y + h, () -> { m.sel = i; m.change(1); });
    }

    /** First row to draw so that the selected one is in view. */
    int scroll(int n) {
      int fit = (int) ((H - 90) / 56);
      m.top = Math.max(0, Math.min(Math.max(m.sel - fit + 1, Math.min(m.top, m.sel)), n - fit));
      return Math.min(n, m.top + fit);
    }

    void row(Canvas c, int i, float y, String name, String sub, float max) {
      boolean on = i == m.sel;
      if (on) { selected(c, y, 56); p.setColor(WHITE); c.drawCircle(21, y + 28, 5, p); }
      text(c, name, 36, y + 25, 22, WHITE, Paint.Align.LEFT, max);
      text(c, sub, 36, y + 44, 15, on ? 0xffd9eef0 : GREY, Paint.Align.LEFT, max);
    }

    void note(Canvas c, float y, String... lines) { for (String s : lines) { text(c, s, 16, y, 17, GREY, Paint.Align.LEFT, 290); y += 23; } }

    @Override protected void onDraw(Canvas c) {
      float d = getWidth() / 320f;
      H = getHeight() / d; c.scale(d, d); c.drawColor(0xff101315); taps.clear();
      String title = "Lights", left = "Exit", right = "";
      if (!m.allowed) {
        note(c, 80, "To light up when a message comes,", "Lights has to see notifications.", "", "Press OK and turn on Lights", "in the list.");
        tap(0, 46, 320, H - 44, m::ok);
      } else if (m.screen == HOME) {
        right = "Quiet hours";
        for (int end = scroll(m.apps.size()), i = m.top; i < end; i++) {
          float y = 46 + (i - m.top) * 56; int at = i; String pkg = m.apps.get(i)[0];
          tap(0, y, 320, y + 56, () -> m.open(at));
          if (pkg.equals(ADD_ROW)) { row(c, i, y, "Add to list", m.more.size() + " not in the list", 270); continue; }
          Rule r = Rule.load(m, pkg);
          row(c, i, y, m.apps.get(i)[1], r.summary(pkg), 196);
          for (int k = 0; k < 5; k++) { p.setColor(r.has(k) ? COLORS[k] : UNLIT); if (r.has(k) && !r.on) p.setAlpha(90); c.drawCircle(248 + k * 13, y + 28, 4, p); }
        }
      } else if (m.screen == ADD) {
        title = "Add to list"; left = "Back";
        if (m.more.isEmpty()) note(c, 80, "Everything is already in the list.");
        for (int end = scroll(m.more.size()), i = m.top; i < end; i++) {
          float y = 46 + (i - m.top) * 56; int at = i;
          row(c, i, y, m.more.get(i)[1], m.more.get(i)[2], 270);
          tap(0, y, 320, y + 56, () -> m.add(at));
        }
      } else if (m.screen == EDIT) {
        boolean test = "test".equals(Player.key);
        title = m.apps.get(m.app)[1]; left = "Back"; right = test ? "Stop" : "Test";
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
        int[] v = {m.rule.on ? 1 : 0, m.rule.mode, m.rule.time, m.rule.speed, m.rule.level};
        for (int i = 0; i < 5; i++) option(c, i + 1, 134 + i * 41, 41, FIELDS[i], i == 2 ? Rule.time(v[2], m.apps.get(m.app)[0]) : VALUES[i][v[i]]);
        if (m.sel == 6) selected(c, 339, 41);
        text(c, "Remove from list", 16, 366, 20, WHITE, Paint.Align.LEFT, 290);
        tap(0, 339, 320, 380, m::remove);
        if (test) postInvalidateDelayed(50);
        if (!Player.reachable()) title = "Lights can't be reached";
      } else {
        SharedPreferences s = Rule.prefs(m);
        title = "Quiet hours"; left = "Back";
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
