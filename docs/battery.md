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

## The front screen

The front screen of Lights is newer than the test above, so it got its own on 24 Dec, with Lights 2.0.6, IPv6 off and the phone closed and off the charger.

In the dark, one night with a SIM card in the phone (LTE), untouched. Raw numbers: [`battery-front-screen.csv`](battery-front-screen.csv). The other night is the one with IPv6 off [further down](#the-router-and-ipv6), from before Lights had a front screen (an early trial page was on the phone then) and without a SIM card.

| Front screen | Time | Battery | Average draw | Awake | Woke up |
|---|---|---|---|---|---|
| With it on | 6 h 12 min | 38 % to 36 % | about 8 mA | 2 % of the time | once in 3 minutes |
| Without it | 8 h 3 min | 69 % to 65 % | about 10 mA | 2 % of the time | once in 2 minutes |

That is 0.4 and 0.5 % an hour. The small difference comes from the nights themselves: Lights does not save battery, but in the dark its front screen cost nothing that could be seen.

One look is one press of volume up, which lights the front screen for about 10 seconds. A script on the phone pressed it 12 times with each front screen, at least 16 seconds apart, and let the phone sleep in between. Lights was measured before and after the phone's own, 6 looks each time, with the same result.

| Front screen | Looks | Time | Used in all | One look | 100 looks |
|---|---|---|---|---|---|
| Lights | 12 | 3 min 15 s | 3.6 mAh | 0.27 mAh | 1.5 % of the battery |
| The phone's own | 12 | 4 min 45 s | 3.4 mAh | 0.24 mAh | 1.3 % of the battery |

"One look" leaves out the 6.4 mA the closed phone uses while it sleeps. The numbers come from the phone's own battery counter, which moves in steps of 0.1 mAh, so 0.03 mAh between the two is about as small a difference as this test can show. Over 10 % of the battery the counter gave 184 mAh, and 10 % of 1850 mAh is 185. In the night it corrected itself once, just before 02:00 (it jumped back by 51.6 mAh); that step is left out. Only the first page was lit: music and weather were not measured.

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
