#!/bin/sh
# Builds out/lights-helper.rpm, with the version of the app. Needs Docker.
set -e
cd "$(dirname "$0")/.."
V=${VERSION:-$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml)}
mkdir -p out
docker run --rm -v "$PWD/helper:/src:ro" -v "$PWD/out:/out" fedora:41 sh -c '
  command -v rpmbuild > /dev/null || dnf -qy install rpm-build > /dev/null 2>&1
  rpmbuild --quiet -bb --define "ver $0" --define "src /src" --define "_binary_payload w9.gzdio" --define "_build_id_links none" /src/lights-helper.spec
  cp /root/rpmbuild/RPMS/noarch/*.rpm /out/lights-helper.rpm' "$V"
ls -l out/lights-helper.rpm
