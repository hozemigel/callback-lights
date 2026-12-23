# Battery test

Does Lights drain the battery? Short answer: no, not in a way you can measure.

![Battery level during the test](battery.svg)

## How it was tested

- One Callback 8020, Sailfish OS 5.3.0.27, Lights 1.7 with the helper installed, no SIM card, Wi-Fi on.
- Off the charger for 16 h 48 min, from 19 Dec 17:13 to 20 Dec 10:01.
- [`dev/battery-log.sh`](../dev/battery-log.sh) ran on the phone and wrote the battery level, the screen state and the CPU time of the app and of the helper to a CSV whenever the phone was awake, at most every 5 minutes. The raw numbers are in [`battery.csv`](battery.csv).
- Until about 22:30 the phone was in use: it was connected over SSH and things were being tried on it. After that nobody touched it.

## Results

| Part | Time | Battery | Average draw |
|---|---|---|---|
| Phone in use | 17:13 to 22:24 | 79 % to 70 % | about 32 mA |
| Night, idle | 22:24 to 03:02 | 70 % to 68 % | about 8 mA |
| Morning, idle | 03:02 to 10:01 | 68 % to 59 % | about 24 mA |
| Whole test | 16 h 48 min | 79 % to 59 % | about 22 mA, 1.2 % an hour |

The battery has 1850 mAh. The phone reports 2946 mAh, but its numbers are only the percentage times 2946, so the mA here are worked out from the percentage and 1850 mAh.

CPU time used during the whole test:

| | CPU time |
|---|---|
| Lights app | about 5 seconds |
| Lights helper | about 4 seconds |
| Whole phone | about 6,200 seconds |

Together, Lights used about 0.16 % of all the CPU time the phone used.

## What this means

- Lights itself costs next to nothing. Most of the time it sleeps and waits for a notification.
- Left alone at night, the phone used about 1 % an hour.
- From about 3:00 the phone started to wake up much more often (about 12 times a minute instead of less than once), and the draw went up about three times. Lights did not cause this: its CPU time stayed the same. It was the home router, see below.
- Around 19:30 the system closed the app once. It started again by itself and kept working, as it should.

## The router and IPv6

The wake-ups from 3:00 came from the home router. It sent an IPv6 check (a neighbour probe) to the phone every 5 seconds, and every one woke it. Two more idle tests, on 20 and 21 Dec, no SIM card, Wi-Fi on, Lights and the helper running:

| | Time | Average draw | Battery | Awake | Full battery lasts |
|---|---|---|---|---|---|
| IPv6 off on Wi-Fi | 5 h, by day | about 14 mA | 0.8 % an hour | 1 % of the time | about 5 days |
| IPv6 on | 8 h, at night | about 23 mA | 1.2 % an hour | 18 % of the time | about 3.5 days |

With IPv6 on, the phone woke about 12 times a minute all night. With it off, it slept. Lights 1.9 has a setting for this: **Battery**, **IPv6 on Wi-Fi**, **Off**. It needs the helper.

A cleaner comparison came on 22 and 23 Dec: two whole nights, the phone closed, on Wi-Fi, untouched. Raw numbers: [`battery-ipv6-off.csv`](battery-ipv6-off.csv), [`battery-ipv6-on.csv`](battery-ipv6-on.csv), and with a chart on [the website](https://hozemigel.github.io/callback-lights/battery.html).

| | Time | Battery | Average draw | Awake | Woke up |
|---|---|---|---|---|---|
| IPv6 off on Wi-Fi | 8 h 3 min | 69 % to 65 % | about 10 mA | 2 % of the time | once in 2 minutes |
| IPv6 on | 8 h 31 min | 86 % to 78 % | about 16 mA | 15 % of the time | 12 times a minute |

Not every router does this. A test with flight mode on was disturbed by use of the phone and is left out.

## Run it yourself

Copy `dev/battery-log.sh` to the phone and, as root:

```sh
systemd-run --unit=lights-battery-test sh /home/defaultuser/battery-log.sh /home/defaultuser/lights-battery.csv
```

Unplug the charger and leave the phone alone for a few hours, then stop it with `systemctl stop lights-battery-test` and look at the CSV.
