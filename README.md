# Dari Timur

Wallpaper hidup dan Dynamic island buat Mac. Mataharinya jalan ngikutin jam asli, dari subuh sampai malam.

![Dari Timur menjelang senja](gambar/senja.png)

**[Download versi terbaru](../../releases/latest)** · Gratis · macOS 14 ke atas · Apple Silicon dan Intel

## Isinya

- **Wallpaper hidup.** Langit, matahari, dan bulan ikut jam dan lokasi lu. Tetap ada waktu lu buka app lain.
- **Dynamic island.** Pil kecil di tengah atas layar. Deketin kursor, dia melebar jadi panel.
- **Jadwal dan tiga fokus.** Tiap fokus punya timer mundur, lengkap dengan popup dan bunyi waktu habis.
- **Waktu sholat** dan hitung mundurnya.
- **Sisa drive.** Disk Mac dan SSD luar kebaca otomatis. Google Drive bisa disambungin.
- **Sisa limit Claude.** Diisi manual, atau otomatis kalau lu pakai Claude Code.
- **Kalender dan musik.** Acara dari app Kalender Mac, serta kontrol Spotify dan Apple Music.
- **Tombol sendiri.** Deretan link di bawah layar bisa lu ganti sesuka lu.

![Dynamic island waktu dibuka](gambar/island.png)

## Cara pasang

1. Buka [halaman download](../../releases/latest), klik file yang berakhiran `.dmg`.
2. Buka file itu, tarik **Dari Timur** ke folder Applications.
3. Buka app-nya dari Applications. Mac bakal nahan dan bilang app ini belum bisa diverifikasi. Klik **Done**.
4. Buka **System Settings**, **Privacy & Security**, gulir ke bawah, klik **Open Anyway**, lalu buka lagi.

Langkah 3 dan 4 muncul karena app ini belum didaftarkan ke Apple. Cukup sekali tiap ganti versi. Kalau lu ragu, kodenya ada di sini semua: baca dulu, atau rakit sendiri.

## Setelah kepasang

Klik ikon matahari di menu bar. Semua pengaturan ada di situ.

- **Ganti lokasi dulu.** Bawaannya Mataram, Lombok. Buka **Lokasi dan pengaturan**, isi nama kota, lintang, dan bujur.
- **Atur tombol** ada di ujung deretan link paling bawah.
- **Wallpaper bisa diklik** bikin panelnya bisa dipakai langsung dari desktop. Selama nyala, ikon desktop ketutup.
- **Google Calendar** ikut kebaca kalau akun Google lu ada di System Settings, bagian Internet Accounts, dengan Calendars dinyalain.

## Data lu

- Disimpan di Mac lu aja. Ngga ada akun, iklan, atau pelacakan.
- App ini cuma nyambung ke internet kalau lu nyambungin Google Drive, atau waktu lu klik link.
- Kalender cuma dibaca, ngga pernah diubah.
- Bisa dicadangin lewat ikon matahari, **Simpan cadangan data**.

## Yang perlu lu tahu

- Ini versi awal (0.1), jadi mungkin masih ada yang aneh.
- Update belum otomatis. Versi baru diambil manual dari halaman download.
- Setelah ganti versi, Mac bisa minta izin kalender dan musik lagi.
- Waktu sholat dihitung dengan kriteria Kemenag dan bisa beda sekitar 1 menit. Patokannya tetap jadwal resmi dan adzan masjid setempat.

## Copot

Matiin **Buka otomatis saat Mac nyala** kalau tadinya nyala, klik **Keluar** dari ikon matahari, lalu buang app-nya ke Trash. Datanya ada di `~/Library/Application Support/com.daritimur.app`, buang juga kalau mau bersih total.

## Buat yang mau ngoprek

Penjelasan kode dan cara rakit sendiri ada di [docs/KODE.md](docs/KODE.md).

Terinspirasi dari postingan [@priawadi di Threads](https://www.threads.com/@priawadi/post/DhYNaXeEgef).
