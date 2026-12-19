# Lights for the Callback 8020

Choose what the five lights on your Commodore Callback 8020 do: which colours, how they move and for how long, separately for every app and, if you like, for single people.

<img src="docs/list.png" width="240" alt="The list: WhatsApp with its colour, and Alex and Mia under it with their own"> <img src="docs/edit.png" width="240" alt="Settings for WhatsApp: five colours, on or off, mode, time, speed, brightness and Add a person">

## You do not need root

**Install the APK, allow notification access, done.** No root, no developer mode.

Root is only for an optional extra, the *helper*, which adds six more events:

| | APK only | APK + helper |
|---|:---:|:---:|
| WhatsApp, Gmail and other Android apps | ✅ | ✅ |
| Colours, modes, duration, quiet hours | ✅ | ✅ |
| Own lights for a person | ✅ apps | ✅ apps, calls, SMS |
| Calls and missed calls | – | ✅ |
| SMS | – | ✅ |
| Charging, battery full, battery low | – | ✅ |
| Turns off the phone's own blue light for chat messages | – | ✅ |
| **Needs developer mode and root** | **No** | **Yes** |

Without the helper those six rows simply don't appear, and the phone's own lights for them keep working as before.

**The phone's own blue light.** The phone has a blue light of its own for chat messages, such as WhatsApp. The app can't turn it off without root, so it can mix with your colours or cover them. The helper turns it off.

## What it does

- Any mix of red, orange, yellow, green and blue, separately for every app
- Own lights for a person: WhatsApp blinks green for Mia and red for Alex. With the helper, calls and SMS too
- Steady, blink, fade or chase, with speed and brightness
- 5 to 60 seconds, or until you have read the message
- Quiet hours
- Works entirely from the keypad

Unofficial. Not made or endorsed by Commodore or Jolla.

## Part 1: the app (everyone)

1. Download `lights.apk` from [Releases](../../releases/latest) and put it on the phone, for example in Downloads over USB.
2. Open it on the phone and install it. If the phone refuses, look for **Untrusted software** in Settings and allow it.
3. Open **Lights** and press OK. Choose **Lights** in the list, turn access on and choose **Allow**.
4. Pick an app, pick its colours, and try them with **Test**.

**For one person:** open the app in the list (or Calls, Missed call or SMS, with the helper), choose **Add a person**, allow contacts and pick who it is. Type the name on the keypad to search, as in an old text message (6 is M, 6 twice is N), or use left and right to jump from letter to letter. They start with the lights of that row, and then you change the colours. Everyone else keeps the usual ones. Groups, and people who are not in your contacts, are offered once they have written to you.

Quiet hours are on from 23:00 to 07:00 until you change them, so nothing lights up at night.

Keys: up and down move, left and right change a value, OK switches a colour on or off. The left key under the screen is Back, the right one is Test.

## Part 2: the helper (optional, needs root)

### Read this first

- **Warranty.** The phone itself warns that developer mode may void your warranty, and that damage or data loss from using it is not covered.
- **Lockdown.** Commodore also warns that if you use developer mode to change or remove the phone's built-in protections, such as social media or browser blocking, the phone goes into lockdown: only Phone, Messages and Settings work until a factory reset, which erases your data. The helper does not touch those protections, and it has not caused a lockdown on the phone it was made on. Nobody can promise how a future update will behave.
- **Root means full control.** A mistake made as root can break the phone. Back up first, and type only what is written here.

If any of that worries you, stop at part 1. The app works without it, apart from what the table above says.

### What "root" means here

Nothing is unlocked or flashed. Sailfish OS has an official developer mode, and it comes with a command, `devel-su`, that gives you root after you type a password you choose yourself. You do **not** need to turn on "Enable bootloader unlocking". Leave it off.

### Step 1: turn on developer mode

1. Open **Settings → Developer mode** (it may be called **Developer tools**).
2. Turn on **Developer mode**, read the warnings and accept. The phone may ask for a Jolla account.
3. Let it install and restart the phone. You can't make or take calls while it restarts.

### Step 2: set a password

1. Open the same page again.
2. Turn on **Remote connection**.
3. Type a password under **Set password** and save it. This is the password `devel-su` asks for. Use a good one: anyone on your Wi-Fi who knows it can log in to the phone.
4. Note the **Wi-Fi IP address** on that page, such as `192.168.1.50`.

### Step 3: install the helper

Open Lights once before this, so that its folder exists.

Download `lights-helper.tar.gz` from [Releases](../../releases/latest) to a computer on the same Wi-Fi. Open a terminal there (Terminal on a Mac or Linux, PowerShell on Windows), go to the folder with the file, and use your phone's address in place of `192.168.1.50`:

```
scp lights-helper.tar.gz defaultuser@192.168.1.50:Downloads/
ssh defaultuser@192.168.1.50
```

Each one asks for the password from step 2. Nothing shows while you type it; that is normal. You are now on the phone. Type these one at a time:

```
cd Downloads
tar xzf lights-helper.tar.gz
devel-su
sh helper/install.sh
```

`devel-su` asks for the same password once more. At the end you should see:

```
Helper is active.
```

Type `exit` twice to leave. You can also skip the computer: put the file in Downloads over USB and type the last four commands in the phone's own **Terminal** app.

**Updating from 1.6:** install the new APK over the old one, then do this step again with the new file. Your settings stay. Without the new helper, calls and SMS keep their usual lights for everyone.

### Step 4: check it

Open Lights. Calls, Missed call, SMS, Charging, Battery full and Battery low are now at the top. Plug in the charger: the red light should start to fade in and out.

Then turn **Remote connection** off again. The helper doesn't need it.

### What it changes

- adds `/usr/local/bin/callback-lights`, a short shell script
- adds `/etc/systemd/system/callback-lights.service`, which starts it with the phone
- switches off seven of the phone's own light patterns (incoming call, missed call, SMS, chat message, charging, battery full, battery low), so the two don't fight over the lights

Nothing else. The files are in [`helper/`](helper), and they are short enough to read before you run them.

### Take it all back

Always do this **before** you uninstall the app, or those events will have no lights at all. Log in as in step 3, then:

```
cd Downloads
devel-su
sh helper/install.sh undo
```

## Privacy

The app has no internet permission, so it can't send anything anywhere. Android warns that notification access lets an app read and answer messages. Lights uses only which app a notification came from, its title and chat ID (to tell who wrote), whether it is silent or ongoing, and when it goes away. It does not read the message itself. Recent names are kept in memory only; the name and chat ID are saved only for the people you add, and removing the person deletes them.

Contacts are optional. They are used to show you the list and to find out whose number is calling, or which messenger name belongs to the person you picked. If you don't allow them, everything else works.

The system announces an SMS together with its text, so the text does pass through the helper. It is dropped right away: the app is told only that an SMS came, and from which number. The number of a call is passed on too. Lights looks it up in your contacts and does not save it.

## Good to know

- Tested on one phone, with Sailfish OS 5.3.0.27. A system update may break it. Starting again after a restart has not been tested yet.
- Calls, missed calls and SMS have been tested with simulated events, not yet with a SIM card.
- One thing plays at a time and the newest wins. If a message interrupts a light that was on "until read", that light does not come back. Charging does.
- "Until read" moves for ten minutes, then stays lit, to spare the battery. For SMS it ends when the phone is unlocked.

## Build

You need a JDK and the Android SDK with build-tools 36.0.0 and platform android-36.

```
./build.sh
```

The result is `out/lights.apk`, signed with a throwaway test key unless you set `KEYSTORE` and `KEYSTORE_PASS`. Android won't install it over a release signed with another key.

`PHONE=<ip> dev/install.sh` installs the app and the helper over SSH. It needs root login by key.

The lights are driven by writing `0x<light> 0x<brightness>` to `/sys/class/leds/aw91xxx_led/dim`, with light 0 red to 4 blue.

## Licence

MIT. The font, Source Sans 3, is under the SIL Open Font License: see `licenses/`.
