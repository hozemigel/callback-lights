#!/bin/sh
# Logs what Lights and its helper cost, every 5 minutes, to a CSV. Run on the phone as root:
#   systemd-run --unit=lights-battery-test sh battery-log.sh /home/defaultuser/lights-battery.csv
# Stop it with: systemctl stop lights-battery-test
# Only numbers are written: battery, screen, and CPU time (in 1/100 s) of each process.
OUT=${1:-/home/defaultuser/lights-battery.csv}
B=/sys/class/power_supply/battery
ticks() { [ -r "/proc/$1/stat" ] && awk '{print $14+$15}' "/proc/$1/stat" || echo 0; }
pids() { for p in /proc/[0-9]*; do grep -qa "$1" "$p/cmdline" 2>/dev/null && echo "${p#/proc/}"; done; }
sum() { t=0; for p in $1; do t=$((t + $(ticks "$p"))); done; echo $t; }
[ -s "$OUT" ] || echo "time,percent,charge_uah,current_ua,voltage_uv,status,screen,app_pid,app_cpu,helper_cpu,total_cpu,idle_cpu,suspends" > "$OUT"
# Looking through every process is slow, so it is done only when one of them is gone.
alive() { for p in $1; do [ -d "/proc/$p" ] || return 1; done; [ -n "$1" ]; }
find_all() {
  app=$(for p in $(pids app.callback.lights); do [ "$(tr -d '\0' < /proc/$p/cmdline)" = app.callback.lights ] && echo "$p"; done | head -1)
  helper=$(pids /usr/libexec/callback-lights)
  for p in $(pids dbus-monitor); do grep -qa org.ofono.VoiceCallManager "/proc/$p/cmdline" && helper="$helper $p"; done
}
find_all
while :; do
  alive "$app" && alive "$helper" || find_all
  set -- $(head -1 /proc/stat)
  screen=$(dbus-send --system --print-reply --dest=com.nokia.mce /com/nokia/mce/request com.nokia.mce.request.get_display_status 2>/dev/null | sed -n 's/.*string "\(.*\)"/\1/p')
  echo "$(date +%s),$(cat $B/capacity),$(cat $B/charge_counter),$(cat $B/current_now),$(cat $B/voltage_now),$(cat $B/status),$screen,${app:-0},$(sum "$app"),$(sum "$helper"),$(($2+$3+$4+$5+$6+$7+$8)),$5,$(cat /sys/power/suspend_stats/success 2>/dev/null || echo 0)" >> "$OUT"
  sleep 300
done
