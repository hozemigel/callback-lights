# Changelog

What changed in Lights, newest first. The website shows the same text: https://hozemigel.github.io/callback-lights/changes.html

To update with the helper, install the new `lights-helper.rpm`: since 1.9.4 it carries the app too. Without the helper, install the new `lights.apk`. Your settings stay.

## 2.0.8 (2026-12-24): Keypad light Off stays off

### Fixed
- With **Keypad light** set to **Off**, the keys still lit up for a minute when you closed the phone on the charger. The phone does that by itself, even when its own setting is off. Now they stay dark.

## 2.0.7 (2026-12-24): The keypad light can be dimmed

### New
- **Keypad light** on the **Tweaks** page (needs the helper) sets how bright the light behind the keys is: Off, 2 %, 5 %, 10 %, 25 %, 50 % or Full. The phone itself can only switch it on or off. When you pick one, the keys light up for a few seconds to show it.
- When the keys light up is still up to the phone: **Settings**, **Keypad**. Nothing changes until you pick a brightness.

### Changed
- **New order in the menu**: Front screen, Notifications, Tweaks, Battery, Helper, Updates.
- The **Tweaks** page starts with the keypad light, then come sound, IPv6 and the blue light.

## 2.0.6 (2026-12-24): The next alarm before the weather

### Changed
- **With an alarm set, its page comes right after the clock** on the front screen, and the weather after it. Before, it was the last page. Without an alarm the weather follows the clock, as always.

## 2.0.5 (2026-12-23): Signal and Wi-Fi can be hidden

### New
- **Signal, Wi-Fi** is a new row on the **Front screen** page. **Hidden** leaves only the date, time and battery on the clock. They stay shown until you change it.

## 2.0.4 (2026-12-23): Signal and Wi-Fi on the clock

### New
- **Mobile signal and Wi-Fi** above the clock on the front screen: five bars with the kind of network (LTE, 3G), and Wi-Fi in three steps. Without a SIM card it says NO SIM, and in flight mode there is a plane.
- The closed phone does not measure the mobile signal: until the network changes, the bars stay as they were when you closed it, as on the phone's own page. Wi-Fi is always fresh.

### Fixed
- When its time is up, the front screen goes dark at once. Before, it glowed grey for up to a second first.

## 2.0.3 (2026-12-23): Weather for up to three cities

### New
- **Up to three cities** on the front screen. On the **Weather** row, left and right pick the city that shows first, and OK opens the list to add or remove one.
- **Close the phone on the Weather row** and the front screen starts with that city. After that it starts with the clock again, with your cities as the pages after it.

### Changed
- **Settings that need the helper are applied almost at once.** Before, it could take three seconds.
- The loading circle has its own place at the top right, with room around it.
- All cities show °C or °F by the first city on your list, unless the phone's own weather has a unit set.

## 2.0.2 (2026-12-23): The front screen no longer freezes

### Fixed
- **The front screen could freeze.** With the phone closed and off the charger, the phone fell asleep a second after the screen lit up: the picture stood still, the dots under CLEAR? stopped, and the screen could stay lit. Now it runs to the end and goes dark by itself.
- The phone's own "Call recorded" and "Could not save recording" no longer take up the front screen. They stay in the phone's notifications.

### New
- On a Sailfish OS too old for the front screen, Lights says **Update Sailfish OS first** instead of quietly turning it off again.

## 2.0.1 (2026-12-22): Sees the helper right away

### Fixed
- Lights said the helper was **Not installed**, although it was, until Lights had notification access.

### Changed
- Clearer steps after **Download**: the white browser page stays empty, which is normal. The file is in **Files**, **Downloads**.

## 2.0 (2026-12-22): A front screen in retro dots

### New
- **Front screen** (needs the helper): the outer screen of the closed phone in retro dots, with clock, messages, missed calls, calls, music, weather, alarm and charging. It is off until you turn it on in Lights, and turning it off brings back the phone's own screen.
- **Volume keys** work on it: next and previous page, next and previous song, snooze the alarm. On a message volume down asks **CLEAR?**, and once more clears it.
- **You choose** all apps or only yours, names shown or hidden, whether a new message lights the closed phone, and a city for the weather. The text of a message never shows.
- In quiet hours and with Do not disturb a new message does not light it. Calls and alarms still do.
- **Help** on that page shows every page and what the keys do.
- If the home screen ever has trouble with it, the phone's own screen comes back by itself.

### Changed
- **Tweaks**, **Sound out** says so when Bluetooth is chosen but no Bluetooth device is ready for sound.
- **Helper** shows **Update** only when the helper is older than the app.

## 1.9.8 (2026-12-21): Battery numbers that add up

### Fixed
- **Battery used** could show something like -97 %. It now counts from when you unplugged.
- **Wake-ups** counts real wake-ups from sleep, not every wake-up signal.

### Changed
- **Full battery lasts** says **Not known yet** until there is enough to tell: an hour, and 2 % used.

## 1.9.7 (2026-12-21): A clearer Battery table

### Changed
- What the phone did since you unplugged it is now a simple table: time, battery used, how long a full battery lasts, how much it sleeps, how often it wakes up and what wakes it most.

## 1.9.6 (2026-12-21): Sound out and the blue light

### New
- **Tweaks**, **Sound out** (needs the helper): Auto, Speaker or Bluetooth, for when sound gets stuck. Tested with Bluetooth headphones, not yet with a car radio or during calls.
- **Tweaks**, **Blue light**: the phone's own blue light for chats, which the helper turns off, can be turned back on.

### Changed
- A small turning circle shows while a setting is being applied. The version now sits next to Updates on the menu.

## 1.9.5 (2026-12-21): Check now shows that it works

### Changed
- **Updates**, **Check now** shows a turning circle for a moment, then the answer.

## 1.9.4 (2026-12-21): One file updates both

### Changed
- `lights-helper.rpm` now carries the app of the same version: install it and both are updated.
- **Updates** offers that one file. **Separate files** opens GitHub.

## 1.9.3 (2026-12-21): Updates

### New
- **Updates** in the menu, off at first, so Lights stays offline. Turned on, it asks GitHub at most once a day which version is the newest and offers the download. Nothing about you or your phone is sent. Lights has the internet permission for this.
- The **Helper** page shows the helper's version.

## 1.9.2 (2026-12-21): Battery and Tweaks

### New
- **Battery** shows the level, what the phone uses right now, the charging power in watts and the temperature, in red from 45 °C. With the helper it also shows what happened since you unplugged.
- **Tweaks**, a new page for extra settings. **IPv6 on Wi-Fi** moved there.
- The menu shows the version.

## 1.9.1 (2026-12-21): Important fix for the 1.9 helper

### Fixed
- The helper of 1.9 could stop the phone from starting: it stayed on the boot logo. If you installed that one, install a newer one before you restart the phone.

## 1.9 (2026-12-21): Battery setting, withdrawn

**Do not use this helper:** it could stop the phone from starting. 1.9.1 fixed it.

### New
- Lights starts with three rows: **Notifications**, **Battery** and **Helper**.
- **Battery**: turn IPv6 off on Wi-Fi (needs the helper). Some home routers wake the phone every few seconds over IPv6. In [the battery test](https://github.com/hozemigel/callback-lights/blob/main/docs/battery.md) standby went from about 3.5 to about 5 days with it off.

### Fixed
- The first arrow key press works as soon as the app opens.

## 1.8.1 (2026-12-20): Same app, same build every time

### Changed
- The same app as 1.8. The build now gives exactly the same APK every time.

## 1.8 (2026-12-20): Install the helper from the app

### New
- The first row, **Calls, SMS, charging**, opens a page with a **Download** button, and Lights says when the helper is installed.

## 1.7 (2026-12-19): People can have their own lights

### New
- WhatsApp can blink green for Mia and red for Alex: open an app, choose **Add a person** and pick them from your contacts.
- The helper installs by tapping the file, with no Terminal and no password.
- The helper turns off the phone's own blue light for chats, so it does not mix with your colours.

## 1.6 (2026-12-19): First public release

### New
- Your own light colours for app notifications. No root.
- An optional helper for calls, missed calls, SMS, charging and battery. It needed developer mode and root.
