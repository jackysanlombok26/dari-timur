#!/bin/sh
# Rakit "Dari Timur.app" dan file .dmg. Jalan di Mac dengan Xcode Command Line Tools.
set -eu
cd "$(dirname "$0")/.."
V=$(cat VERSI); B=${GITHUB_RUN_NUMBER:-0}; A="keluar/Dari Timur.app"; MIN=14.0
rm -rf keluar; mkdir -p "$A/Contents/MacOS" "$A/Contents/Resources" keluar/tmp
for m in arm64 x86_64; do
  swiftc -O -swift-version 5 -parse-as-library -target $m-apple-macos$MIN -module-name DariTimur Sources/*.swift -o keluar/tmp/$m -framework AppKit -framework WebKit -framework EventKit -framework ServiceManagement -framework UserNotifications
done
lipo -create keluar/tmp/arm64 keluar/tmp/x86_64 -output "$A/Contents/MacOS/DariTimur"
sed -e "s/VERSI/$V/" -e "s/RAKITAN/$B/" alat/Info.plist > "$A/Contents/Info.plist"; plutil -lint "$A/Contents/Info.plist"
cp -R web "$A/Contents/Resources/web"
I=keluar/tmp/AppIcon.iconset; mkdir -p $I
for s in 16 32 128 256 512; do sips -z $s $s alat/ikon.png --out $I/icon_${s}x$s.png >/dev/null; d=$((s*2)); sips -z $d $d alat/ikon.png --out $I/icon_${s}x$s@2x.png >/dev/null; done
iconutil -c icns $I -o "$A/Contents/Resources/AppIcon.icns"
# Tanda tangan lokal. Belum pakai Developer ID, jadi Mac lain perlu Open Anyway sekali.
codesign --force --sign - "$A"; codesign --verify --strict "$A"
mkdir keluar/dmg; cp -R "$A" keluar/dmg/; ln -s /Applications keluar/dmg/Applications; cp "alat/BACA DULU.txt" keluar/dmg/
n=0; until hdiutil create -volname "Dari Timur" -srcfolder keluar/dmg -ov -format UDZO "keluar/Dari-Timur-$V.dmg"; do n=$((n+1)); [ $n -ge 4 ] && exit 5; sleep 4; done
ls -la keluar; lipo -info "$A/Contents/MacOS/DariTimur"
