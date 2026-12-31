# Langit Kota

Berlari di atas atap Kota Tua Jakarta saat senja, ambil 48 berlian dan capai menara jam berbendera merah putih. Lanskap fiktif ini terinspirasi gedung kolonial di sekitar Taman Fatahillah. Atap genteng, jendela kayu, menara, langit berlapis dan pelari bergaya balok dibuat secara prosedural.

## Main

Ekstrak ZIP. Dari folder yang berisi index.html, jalankan server statis dengan Python 3.

    python3 -m http.server 8000 --bind 127.0.0.1

Di Windows ganti python3 dengan py -3. Buka http://127.0.0.1:8000/ di browser modern dengan WebGL 2. Modul ES dimuat lewat HTTP. Tidak perlu build, internet, npm atau layanan backend. Untuk hosting statis, pertahankan struktur folder dan sajikan .mjs sebagai JavaScript.

| Aksi | Desktop | Layar sentuh |
| --- | --- | --- |
| Mulai, lanjut, lari lagi | Klik tombol utama | Ketuk tombol utama |
| Pindah satu jalur | A / D atau kiri / kanan | Geser horizontal atau ketuk panah |
| Lompat | Spasi, W atau atas | Geser atas atau ketuk Lompat |
| Slide | S atau bawah | Geser bawah atau ketuk Slide |
| Jeda | P, Esc atau tombol jeda | Ketuk tombol jeda |

- Pelari maju otomatis dari 9 sampai 12 m/s sepanjang 864 m. Autopilot membutuhkan sekitar 83 detik.
- Lompat sebelum palang merah. Untuk gerbang biru, slide sesaat sebelum lewat. Slide berlangsung 0,84 detik.
- Garis kuning menandai tepi. Lompat saat berjarak sekitar 2–3 meter. Di enam celah panjang, pindah dulu ke jalur paling dekat dengan dinding biru lalu lompat. Pelari menempel otomatis selama melintasi celah.
- Skor berasal dari jarak terjauh dalam meter ditambah 50 per berlian unik dan dikurangi 25 per jatuh, minimum nol. Maksimum 3.264. Setelah jatuh, pelari kembali ke titik aman pada atap yang sama. Berlian tetap tersimpan selama ronde.
- Rekor ronde manual yang selesai disimpan di localStorage jika tersedia. Suara sintetis WebAudio bisa dimatikan dari menu. Berpindah tab menjeda game.

## Teknis

Rute dan posisi rintangan ada di route.mjs. Fisika di run.mjs berjalan pada langkah tetap 1/120 detik dengan batas akumulasi waktu masuk 0,2 detik per frame. main.mjs menangani input, audio, langit, status dan skor. render.mjs menggunakan WebGL 2 langsung dengan satu kubus, satu program shader, buffer instans dan tekstur noise 64 × 64 piksel. Langit memakai Canvas 2D yang hanya digambar saat awal dan resize. Menu serta HUD memakai HTML dan CSS.

Otomatis mengukur interval frame selama permainan dalam jendela sekitar 1,1 detik. Di bawah 38 FPS atau jika lebih dari 27% interval melebihi 26 ms, kualitas turun satu tingkat. Resolusi, jarak dan detail dekorasi, detail tekstur, serta bayangan kontak disesuaikan. Dua profil otomatis terendah membatasi sisi panjang buffer ke 380 atau 320 piksel. Rintangan dan kontrol identik. Pilih Tinggi, Sedang atau Hemat dari menu untuk mengunci profil. Pilih Otomatis lagi untuk mengulang pengukuran dari profil awal.

## Uji

Dengan Node.js 24 jalankan perintah berikut.

    node tests/run.mjs

Tes menjalankan autopilot lewat kontrol pemain pada 10, 30, 60, 90 dan 144 pembaruan per detik, memeriksa finis, semua berlian, enam wall-run, jatuh, pemulihan dan reset. Frekuensi simulasi ini terpisah dari FPS grafis.

Tambahkan ?bot=1 ke URL dan klik Mulai lari untuk autopilot. Gunakan ?bot=1&man=1 untuk langkah manual setelah window.READY. Panggil G.play() lalu G.step(1/60) di konsol. G.stats memuat FPS terbaru, rasio, profil, drawCalls dan triangles. Biaya geometri dihitung dari instans yang dikirim, termasuk segitiga yang terpotong atau tertutup. Angka ini hanya untuk adegan WebGL, di luar komposisi browser, HUD dan latar 2D.

## Kredit

MIT, lihat LICENSE. Mengadaptasi metode [browser-game oleh anstap](https://anstap.pages.dev/k/17221f82f6876c6b77360045/browser-game-skill.zip) untuk rute bersama, simulasi langkah tetap, autopilot dan kualitas adaptif. Renderer parkour ditulis dengan WebGL 2. Seluruh visual dan suara dibuat di browser tanpa berkas aset eksternal, pelacakan atau iklan.
