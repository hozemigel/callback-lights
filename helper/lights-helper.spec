# Built by helper/build.sh. Installing it needs no Terminal: open the file on the phone, like an APK.
Name:       callback-lights-helper
Version:    %{ver}
Release:    1
Summary:    Calls, SMS and charging for the Lights app
License:    MIT
URL:        https://github.com/hozemigel/callback-lights
BuildArch:  noarch

%description
Tells the Lights app about calls, SMS, charging and the battery, and switches off
the phone's own light patterns for them. Removing it brings those patterns back.

%define patterns() for p in CallRinging CommunicationCall CommunicationSMS CommunicationIM BatteryCharging BatteryFull BatteryLow; do dbus-send --system --print-reply --dest=com.nokia.mce /com/nokia/mce/request com.nokia.mce.request.set_config string:/system/osso/dsm/leds/Pattern$p variant:boolean:%1 > /dev/null || :; done

%install
install -Dm755 %{src}/callback-lights %{buildroot}/usr/libexec/callback-lights
install -Dm644 %{src}/callback-lights.service %{buildroot}/usr/lib/systemd/system/callback-lights.service
install -Dm644 %{src}/callback-lights-wifi.service %{buildroot}/usr/lib/systemd/system/callback-lights-wifi.service
install -Dm644 %{src}/callback-lights-wifi.path %{buildroot}/usr/lib/systemd/system/callback-lights-wifi.path
install -Dm644 %{src}/lights-helper.desktop %{buildroot}/usr/share/applications/lights-helper.desktop
for s in 86 108 128 172; do install -Dm644 %{src}/icons/$s.png %{buildroot}/usr/share/icons/hicolor/${s}x$s/apps/lights-helper-gear.png; done

%pre
[ -e /sys/class/leds/aw91xxx_led/dim ] || { echo "This is only for the Callback 8020."; exit 1; }

%post
# The helper of 1.6 and 1.7 was installed by hand, in other places.
rm -f /usr/local/bin/callback-lights /etc/systemd/system/callback-lights.service /etc/systemd/system/multi-user.target.wants/callback-lights.service
systemctl daemon-reload || :
systemctl enable callback-lights callback-lights-wifi.path || :
systemctl restart callback-lights callback-lights-wifi.path || :
%patterns false

%preun
if [ "$1" = 0 ]; then
  systemctl disable --now callback-lights callback-lights-wifi.path || :
  /bin/sh /usr/libexec/callback-lights wifi on || :
  rm -f /home/.appsupport/instance/defaultuser/data/data/app.callback.lights/files/events/helper
  %patterns true
fi

%postun
systemctl daemon-reload || :

%files
/usr/libexec/callback-lights
/usr/lib/systemd/system/callback-lights.service
/usr/lib/systemd/system/callback-lights-wifi.service
/usr/lib/systemd/system/callback-lights-wifi.path
/usr/share/applications/lights-helper.desktop
/usr/share/icons/hicolor/*/apps/lights-helper-gear.png
