# Kode dan cara rakit

- `web/` tampilan, dipakai bareng oleh island, dasbor, dan wallpaper (`?v=isle|dash|wall`)
- `web/native.js` jembatan halaman ke app Mac
- `Sources/` bagian Mac (Swift, tanpa pustaka luar): jendela, data, alarm, disk, kalender, musik
- `alat/rakit.sh` bikin `.app` dan `.dmg`
- `VERSI` nomor versi. Kalau dinaikkan dan ujinya lolos, halaman download baru dibuat otomatis.

Tiap perubahan di `main` dirakit dan diuji di GitHub Actions (macOS). Log dan gambar hasil ujinya ada di cabang `hasil`.

## Rakit sendiri

Perlu Mac dengan Xcode Command Line Tools.

```sh
sh alat/rakit.sh
```

Hasilnya di `keluar/`. Uji mandiri pakai data sementara, ngga nyentuh data asli:

```sh
mkdir -p /tmp/uji && DT_SELFTEST=/tmp/uji "keluar/Dari Timur.app/Contents/MacOS/DariTimur"
```

## Data

`~/Library/Application Support/com.daritimur.app/state.json`. Jangan taruh data pribadi di repo ini.
