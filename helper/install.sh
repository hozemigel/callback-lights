#!/bin/sh
# Run on the phone, as root, from this folder:
#   sh install.sh        start the helper and switch off the seven system light patterns it replaces
#   sh install.sh undo   take it all back
[ "$(id -u)" = 0 ] || { echo "Run this as root: devel-su sh install.sh"; exit 1; }
patterns() {
  for p in CallRinging CommunicationCall CommunicationSMS CommunicationIM BatteryCharging BatteryFull BatteryLow; do
    dbus-send --system --print-reply --dest=com.nokia.mce /com/nokia/mce/request com.nokia.mce.request.set_config \
      string:/system/osso/dsm/leds/Pattern$p variant:boolean:$1 > /dev/null || echo "Could not set Pattern$p"
  done
}
if [ "$1" = undo ]; then
  systemctl disable --now callback-lights
  rm -f /usr/local/bin/callback-lights /etc/systemd/system/callback-lights.service
  rm -f /home/.appsupport/instance/defaultuser/data/data/app.callback.lights/files/events/helper
  systemctl daemon-reload
  patterns true
  echo "Removed. The phone's own light patterns are back."
else
  cd "$(dirname "$0")" || exit 1
  mkdir -p /usr/local/bin
  cp callback-lights /usr/local/bin/ && chmod 755 /usr/local/bin/callback-lights || exit 1
  cp callback-lights.service /etc/systemd/system/ && chmod 644 /etc/systemd/system/callback-lights.service || exit 1
  systemctl daemon-reload
  systemctl enable callback-lights
  systemctl restart callback-lights
  patterns false
  sleep 1
  echo "Helper is $(systemctl is-active callback-lights)."
fi
