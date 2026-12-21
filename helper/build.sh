#!/bin/sh
# Builds out/lights-helper.rpm, with the version of the app and out/lights.apk inside. Needs Docker.
# Build the app first (./build.sh).
set -e
cd "$(dirname "$0")/.."
V=${VERSION:-$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml)}
C=$(sed -n 's/.*versionCode="\([0-9]*\)".*/\1/p' AndroidManifest.xml)
[ -f out/lights.apk ] || { echo "Build out/lights.apk first."; exit 1; }
docker run --rm -v "$PWD/helper:/src:ro" -v "$PWD/out:/out" fedora:41 sh -c '
  command -v rpmbuild > /dev/null || dnf -qy install rpm-build > /dev/null 2>&1
  rpmbuild --quiet -bb --define "ver $0" --define "code $1" --define "apk /out/lights.apk" --define "src /src" --define "_binary_payload w9.gzdio" --define "_build_id_links none" /src/lights-helper.spec
  cp /root/rpmbuild/RPMS/noarch/*.rpm /out/lights-helper.rpm' "$V" "$C"
ls -l out/lights-helper.rpm
