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
| Phone in use | 17:13 to 22:24 | 79 % to 70 % | about 51 mA |
| Night, idle | 22:24 to 03:02 | 70 % to 68 % | about 13 mA |
| Morning, idle | 03:02 to 10:01 | 68 % to 59 % | about 38 mA |
| Whole test | 16 h 48 min | 79 % to 59 % | about 35 mA, 1.2 % an hour |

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
- From about 3:00 the phone started to wake up much more often (about 12 times a minute instead of less than once), and the draw went up about three times. Lights did not cause this: its CPU time stayed the same. Something else on the phone did.
- Around 19:30 the system closed the app once. It started again by itself and kept working, as it should.

## Run it yourself

Copy `dev/battery-log.sh` to the phone and, as root:

```sh
systemd-run --unit=lights-battery-test sh /home/defaultuser/battery-log.sh /home/defaultuser/lights-battery.csv
```

Unplug the charger and leave the phone alone for a few hours, then stop it with `systemctl stop lights-battery-test` and look at the CSV.
