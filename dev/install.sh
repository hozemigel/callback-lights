#!/bin/sh
# Installs out/lights.apk and the helper over SSH:  PHONE=<ip> dev/install.sh
set -e
cd "$(dirname "$0")/.."
H="root@${PHONE:?set PHONE to the phone\'s IP address}"
D=/home/defaultuser/android_storage/Download/lights.apk
ssh "$H" "cat > $D; chown --reference=/home/defaultuser/android_storage/Download $D 2>/dev/null || chown 510058 $D; chmod 664 $D" < out/lights.apk
echo 'cp /data/media/0/Download/lights.apk /data/local/tmp/lights.apk && chmod 644 /data/local/tmp/lights.apk && pm install -r /data/local/tmp/lights.apk; rm -f /data/local/tmp/lights.apk /data/media/0/Download/lights.apk' | dev/android.sh
tar -C helper -cf - . | ssh "$H" 'd=$(mktemp -d); tar -C "$d" -xf - && sh "$d/install.sh"; rm -r "$d"'
