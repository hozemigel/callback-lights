package app.callback.lights;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.ContactsContract.RawContacts;
import android.util.Log;
import java.text.*;
import java.util.*;

/** The phone's contacts, which Sailfish shares with Android. Only names are ever kept. */
class Contacts {
  static boolean allowed(Context c) { return c.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED; }

  /** Everyone with a phone number, each name once, in order. */
  static Collection<String> names(Context c) { return query(c, null); }

  /** Key of the rule that the owner of this number has for calls or SMS, or null. */
  static String rule(Context c, String what, String number) {
    if (number.isEmpty() || Rule.people(c, what).isEmpty()) return null;
    for (String name : query(c, number)) {
      String key = Rule.find(c, what, null, name);
      if (key != null) return key;
    }
    return null;
  }

  /**
   * Key of the rule of whoever has the same number as this name, or null. One person is often in the
   * contacts twice, or under another name in a messenger, and the messenger shows the other one.
   */
  static String linked(Context c, String pkg, String name) {
    if (!allowed(c) || Rule.people(c, pkg).isEmpty()) return null;
    Map<Long, String> own = new HashMap<>(); // what each source, such as WhatsApp, calls them
    List<String[]> all = new ArrayList<>(); // name, name at the source, number
    try (Cursor q = c.getContentResolver().query(RawContacts.CONTENT_URI, new String[]{RawContacts._ID, RawContacts.DISPLAY_NAME_PRIMARY}, null, null, null);
         Cursor p = c.getContentResolver().query(Phone.CONTENT_URI, new String[]{Phone.RAW_CONTACT_ID, Phone.DISPLAY_NAME_PRIMARY, Phone.NUMBER}, null, null, null)) {
      while (q != null && q.moveToNext()) own.put(q.getLong(0), trim(q.getString(1)));
      while (p != null && p.moveToNext()) if (p.getString(2) != null) {
        String at = own.get(p.getLong(0));
        all.add(new String[]{trim(p.getString(1)), at == null ? "" : at, p.getString(2)});
      }
    } catch (RuntimeException e) { Log.w("Lights", "contacts: " + e.getClass().getSimpleName()); }
    for (String[] a : all) if (a[0].equals(name) || a[1].equals(name))
      for (String[] b : all) if (same(a[2], b[2])) for (int i = 0; i < 2; i++) {
        String key = Rule.find(c, pkg, null, b[i]);
        if (key != null) return key;
      }
    return null;
  }

  private static String trim(String s) { return s == null ? "" : s.trim(); }

  /** The same number written at home (060 123 4567) and from abroad (+381 60 123 4567). Android's own lookup needs to know the country for that. */
  static boolean same(String a, String b) {
    a = a.replaceAll("\\D", "").replaceFirst("^0+", ""); b = b.replaceAll("\\D", "").replaceFirst("^0+", "");
    return a.equals(b) ? !a.isEmpty() : Math.min(a.length(), b.length()) >= 7 && (a.endsWith(b) || b.endsWith(a));
  }

  /** Names of everyone, or only of those with this number. */
  private static Collection<String> query(Context c, String number) {
    Set<String> names = new TreeSet<>(Collator.getInstance()::compare);
    if (!allowed(c)) return names;
    try (Cursor q = c.getContentResolver().query(Phone.CONTENT_URI, new String[]{Phone.DISPLAY_NAME_PRIMARY, Phone.NUMBER}, null, null, null)) {
      while (q != null && q.moveToNext()) { String s = q.getString(0), n = q.getString(1); if (s != null && !s.trim().isEmpty() && (number == null || n != null && same(n, number))) names.add(s.trim()); }
    } catch (RuntimeException e) { Log.w("Lights", "contacts: " + e.getClass().getSimpleName()); }
    return names;
  }

  /** Whether the name, from the start of any word, goes on as typed. Accents do not matter: c finds č. */
  static boolean matches(String name, String typed) {
    String plain = Normalizer.normalize(name, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).replace('đ', 'd').replace('ø', 'o').replace('ł', 'l');
    typed = typed.trim();
    for (int i = 0; i < plain.length(); i++)
      if ((i == 0 || !Character.isLetterOrDigit(plain.charAt(i - 1))) && plain.startsWith(typed, i)) return true;
    return false;
  }
}
