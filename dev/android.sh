#!/bin/sh
# Runs a script from stdin inside the phone's Android, as root:  echo 'logcat -d -s Lights' | PHONE=<ip> dev/android.sh
ssh "root@${PHONE:?set PHONE to the phone\'s IP address}" 'f=$(mktemp); cat > "$f"; appsupport-attach /system/bin/sh -c "$(cat "$f")" </dev/null; rm "$f"'
