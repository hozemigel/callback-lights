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
install -d %{buildroot}/usr/libexec
sed 's/@VERSION@/%{ver}/' %{src}/callback-lights > %{buildroot}/usr/libexec/callback-lights
chmod 755 %{buildroot}/usr/libexec/callback-lights
install -Dm644 %{src}/callback-lights.service %{buildroot}/usr/lib/systemd/system/callback-lights.service
install -Dm644 %{src}/lights-helper.desktop %{buildroot}/usr/share/applications/lights-helper.desktop
for s in 86 108 128 172; do install -Dm644 %{src}/icons/$s.png %{buildroot}/usr/share/icons/hicolor/${s}x$s/apps/lights-helper-gear.png; done

%pre
[ -e /sys/class/leds/aw91xxx_led/dim ] || { echo "This is only for the Callback 8020."; exit 1; }

%post
# The helper of 1.6 and 1.7 was installed by hand, in other places.
rm -f /usr/local/bin/callback-lights /etc/systemd/system/callback-lights.service /etc/systemd/system/multi-user.target.wants/callback-lights.service
systemctl daemon-reload || :
# 1.9 had a path unit here. Under /home it could hold up the start of the phone: gone.
systemctl disable --now callback-lights-wifi.path 2> /dev/null || :
rm -f /etc/systemd/system/multi-user.target.wants/callback-lights-wifi.path
systemctl daemon-reload || :
systemctl enable callback-lights || :
systemctl restart callback-lights || :
%patterns false

%preun
if [ "$1" = 0 ]; then
  systemctl disable --now callback-lights || :
  /bin/sh /usr/libexec/callback-lights wifi on || :
  rm -f /home/.appsupport/instance/defaultuser/data/data/app.callback.lights/files/events/helper
  %patterns true
fi

%postun
systemctl daemon-reload || :

%files
/usr/libexec/callback-lights
/usr/lib/systemd/system/callback-lights.service
/usr/share/applications/lights-helper.desktop
/usr/share/icons/hicolor/*/apps/lights-helper-gear.png
