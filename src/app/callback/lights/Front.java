package app.callback.lights;

import android.content.Context;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.*;

/**
 * The front screen, as chosen here. It is drawn on the Sailfish side: the helper reads this file, hands the
 * choices to the phone's home screen and says in events/front what it has done.
 */
class Front {
  /** plain: the clock without the mobile signal and Wi-Fi. mine: only apps with lights on. text: what a message says shows too. dark: a new message does not light the closed phone. enter: opened while a message shows, the phone goes to it. */
  boolean on, plain, mine, hidden, dark, enter;
  /** The text of messages: at once, after volume up, or never. */
  static final String[] TEXT = {"shown", "key", "hidden"};
  int text = 2;
  /** The music page: the volume keys change the song or the volume there, or it does not show. */
  static final String[] MUSIC = {"songs", "volume", "hidden"};
  int music;
  /** The greeting of 1 January. The last one is none. */
  static final String[] WISHES = {"fireworks", "glasses", "confetti", "fireplace", "cat", "house", "cocoa", "off"};
  int wish;
  /** It can be chosen on the last day of the year, and while it shows. */
  static boolean season() {
    Calendar c = Calendar.getInstance();
    return c.get(Calendar.MONTH) == Calendar.DECEMBER && c.get(Calendar.DAY_OF_MONTH) == 31 || c.get(Calendar.MONTH) == Calendar.JANUARY && c.get(Calendar.DAY_OF_MONTH) == 1;
  }
  /** What comes next in the calendar of the phone. Off at first: anyone can read the closed phone. */
  boolean calendar;
  /** Name|latitude|longitude, and |F where Fahrenheit is usual: the city that shows first. Without weather place is empty; city stays, to come back to. */
  String place = "", city = "", apps = "all", quiet = "", except = "", language = "", id = "";
  /** All cities, in the order they were added, and the country of each. Every one is a page of the front screen, so not many. */
  static final int MOST = 3;
  final List<String> places = new ArrayList<>(), where = new ArrayList<>();

  static File file(Context c) { return new File(c.getFilesDir(), "front"); }

  static Front load(Context c) {
    Front f = new Front();
    try (BufferedReader b = new BufferedReader(new FileReader(file(c)))) {
      for (String l; (l = b.readLine()) != null; ) {
        String v = l.substring(l.indexOf('=') + 1);
        switch (l.substring(0, Math.max(0, l.indexOf('=')))) {
          case "id": f.id = v; break;
          case "view": f.on = v.equals("on"); break;
          case "signal": f.plain = v.equals("hidden"); break;
          case "apps": f.apps = v; f.mine = !v.equals("all"); break;
          case "names": f.hidden = v.equals("hidden"); break;
          case "text": { int i = Arrays.asList(TEXT).indexOf(v); f.text = i < 0 ? 2 : i; break; }
          case "message": f.dark = v.equals("dark"); break;
          case "open": f.enter = v.equals("message"); break;
          case "music": f.music = Math.max(0, Arrays.asList(MUSIC).indexOf(v)); break;
          case "newyear": f.wish = Math.max(0, Arrays.asList(WISHES).indexOf(v)); break;
          case "calendar": f.calendar = v.equals("shown"); break;
          case "language": f.language = v; break;
          case "quiet": f.quiet = v; break;
          case "except": f.except = v; break;
          case "place": f.place = v; break;
          case "city": f.city = v; break;
          case "places": if (!v.isEmpty()) f.places.addAll(Arrays.asList(v.split(";"))); break;
          case "where": f.where.addAll(Arrays.asList(v.split(";", -1))); break;
        }
      }
    } catch (IOException e) { } // nothing chosen yet
    if (f.places.isEmpty() && !f.city.isEmpty()) f.places.add(f.city); // from before there could be more than one
    while (f.where.size() < f.places.size()) f.where.add("");
    f.places.replaceAll(p -> here(p) ? here() : p);
    if (here(f.place)) f.place = here();
    if (here(f.city)) f.city = here();
    return f;
  }

  /** In one move, as the helper may be reading it. */
  boolean save(Context c) {
    id = String.valueOf(System.currentTimeMillis());
    apps = mine ? mine(c) : "all";
    quiet = Rule.quiet(c); except = String.join(" ", Rule.excepted(c)); language = Lang.chosen(c);
    File f = new File(c.getFilesDir(), "front.new");
    try (FileWriter w = new FileWriter(f)) {
      w.write("id=" + id + "\nview=" + (on ? "on" : "off") + "\nsignal=" + (plain ? "hidden" : "shown") + "\napps=" + apps + "\nnames=" + (hidden ? "hidden" : "shown")
        + "\ntext=" + TEXT[text] + "\nmessage=" + (dark ? "dark" : "lights") + "\nopen=" + (enter ? "message" : "usual") + "\nmusic=" + MUSIC[music] + "\nnewyear=" + WISHES[wish] + "\ncalendar=" + (calendar ? "shown" : "hidden") + "\nlanguage=" + language + "\nquiet=" + quiet + "\nexcept=" + except + "\nplace=" + place + "\ncity=" + city
        + "\nplaces=" + String.join(";", places) + "\nwhere=" + String.join(";", where.subList(0, places.size())) + "\n");
    } catch (IOException e) { return false; }
    if (!f.renameTo(file(c))) return false;
    Listener.again();
    return true;
  }

  void choose(String p) { place = city = p; }

  /** Left and right on the Weather row: the cities one after another, then off. */
  void turn(int d) {
    int n = places.size() + 1, i = place.isEmpty() ? n - 1 : places.indexOf(place);
    i = (i + d + n) % n;
    if (i == n - 1) place = ""; else choose(places.get(i));
  }

  void add(String p, String country) {
    if (!places.contains(p)) { places.add(p); where.add(country.replace(';', ',')); }
    choose(p);
  }

  void remove(int i) {
    String p = places.remove(i); where.remove(i);
    if (!p.equals(city)) return;
    city = places.isEmpty() ? "" : places.get(0);
    if (!place.isEmpty()) place = city;
  }

  /** What the helper says: on, off or failed, and for which choice. Empty from a helper that is too old for this. */
  static String done(Context c) { return Events.read(new File(Events.dir(c), "front")); }

  /** Turned on here, but not there: the page did not come up, or (old) the phone's system is from before it could show one. */
  boolean gaveUp(Context c) { return done(c).equals("failed " + id) || old(c); }
  boolean old(Context c) { return done(c).equals("old " + id); }

  /** Not a city but wherever the phone is, which the front screen page finds out by itself. */
  static final String HERE = "HERE|";
  static boolean here(String place) { return place.startsWith(HERE); }
  /** The country by the phone's time zone: its language says English (US) all over the world. */
  static String here() {
    String country = null;
    try { country = android.icu.util.TimeZone.getRegion(TimeZone.getDefault().getID()); } catch (IllegalArgumentException e) { } // no such zone
    return HERE + "here|here" + (country != null && FAHRENHEIT.contains(country) ? "|F" : "");
  }
  boolean hasHere() { for (String p : places) if (here(p)) return true; return false; }
  /** The phone's own Location: on, off, or empty from a helper that is too old for this. */
  static String location(Context c) { return Events.read(new File(Events.dir(c), "location")); }
  static String label(String place) { return here(place) ? Lang.tr("My location") : name(place); }

  static String name(String place) { return place.isEmpty() ? "" : place.substring(0, place.indexOf('|')); }

  /** Apps with lights on, for anyone or for one person. Of the phone's own only SMS and missed calls are such; calls always show. */
  private static String mine(Context c) {
    Set<String> rules = new TreeSet<>(Arrays.asList("com.whatsapp", Events.MISSED, Events.SMS)), apps = new TreeSet<>();
    for (String k : Rule.prefs(c).getAll().keySet()) if (k.startsWith("r:")) rules.add(k.substring(2));
    for (String k : rules) {
      String app = Rule.app(k);
      if (app.startsWith("@") && !app.equals(Events.MISSED) && !app.equals(Events.SMS)) continue;
      if (!Boolean.FALSE.equals(Rule.listed(c, app)) && Rule.load(c, k).plays()) apps.add(app);
    }
    return apps.isEmpty() ? "none" : String.join(" ", apps);
  }

  /** Lights were turned on or off somewhere, the quiet hours or their exceptions changed, or the language. */
  static void changed(Context c) {
    Front f = load(c);
    if (!f.on || f.gaveUp(c)) return; // put together anew when it is turned on
    if (f.mine && !f.apps.equals(mine(c)) || !f.quiet.equals(Rule.quiet(c)) || !f.except.equals(String.join(" ", Rule.excepted(c))) || !f.language.equals(Lang.chosen(c))) f.save(c);
  }

  private static final List<String> FAHRENHEIT = Arrays.asList("US", "PR", "GU", "VI", "AS", "MP", "BS", "BZ", "KY", "PW", "FM", "MH", "LR");

  /** Cities that begin like this, from open-meteo.com as the forecast is: place, name, where it is. Null without internet. */
  static List<String[]> cities(String typed) {
    List<String[]> l = new ArrayList<>();
    try {
      HttpURLConnection c = (HttpURLConnection) new URL("https://geocoding-api.open-meteo.com/v1/search?count=20&language=" + Lang.code + "&format=json&name=" + URLEncoder.encode(typed, "UTF-8")).openConnection();
      c.setConnectTimeout(15000); c.setReadTimeout(15000); c.setRequestProperty("User-Agent", "Lights");
      ByteArrayOutputStream o = new ByteArrayOutputStream();
      try (InputStream in = c.getInputStream()) { byte[] b = new byte[8192]; for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n); }
      finally { c.disconnect(); }
      JSONArray a = new JSONObject(o.toString("UTF-8")).optJSONArray("results");
      for (int i = 0; a != null && i < a.length(); i++) {
        JSONObject r = a.getJSONObject(i);
        if (!r.optString("feature_code", "PPL").startsWith("PPL")) continue; // an airport, a mountain
        String name = r.getString("name").replaceAll("[|;\"\\\\\\p{Cntrl}]", " ").trim(), region = r.optString("admin1"), country = r.optString("country");
        l.add(new String[]{String.format(Locale.US, "%s|%.2f|%.2f%s", name, r.getDouble("latitude"), r.getDouble("longitude"), FAHRENHEIT.contains(r.optString("country_code")) ? "|F" : ""),
          name, region.isEmpty() || region.equals(name) ? country : region + ", " + country});
      }
      return l;
    } catch (IOException | JSONException e) { return null; }
  }
}
