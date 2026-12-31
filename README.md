# Langit Kota

Berlari di atas atap Kota Tua Jakarta saat senja, ambil 48 berlian dan capai menara jam berbendera merah putih. Lanskap fiktif ini terinspirasi gedung kolonial di sekitar Taman Fatahillah. Edisi Senja memadukan material hasil pemindaian, langit fotografis dan pelari beranimasi dengan jaket biru kehijauan serta syal jingga.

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

Rute dan posisi rintangan ada di route.mjs. Fisika di run.mjs berjalan pada langkah tetap 1/120 detik dengan batas akumulasi waktu masuk 0,2 detik per frame. main.mjs menangani input, audio, langit, status dan skor. Menu dan HUD memakai HTML dan CSS. Langit memakai panorama statis serta siluet kota yang digambar ulang saat ukuran layar berubah.

- render.mjs memakai WebGL 2 dengan dua kelompok instans untuk bangunan dan bentuk membulat. Kota memuat kabel, antena, tangki air, AC, burung, jendela menyala dan debu. runner.mjs mengikuti posisi pelari dari simulasi untuk menggerakkan badan, persendian dan syal.
- light.mjs memuat dua larik tekstur untuk albedo dan normal/roughness. Profil 0–3 memakai cahaya lingkungan dan refleksi dari HDRI, matahari rendah, kurva filmis pendekatan ACES dan bayangan lembut analitik pada lantai. Kabut dan vignette diterapkan dalam shader. Bloom menambah satu tahap jika profil 0–1 mencapai lebih dari 54 FPS dan kurang dari 7% frame lambat.
- Otomatis mengukur interval frame setiap sekitar 1,1 detik atau lebih awal ketika sangat lambat. Di bawah 40 FPS atau saat lebih dari 27% interval melebihi 26 ms, kualitas turun satu atau beberapa tingkat. Profil 4–6 memakai albedo asli, langit fotografis, pencahayaan lebih sederhana dan geometri lebih ringan. Profil 5 dan 6 membatasi sisi panjang buffer ke 380 dan 320 piksel. Detail tipis dapat terlihat bergerigi.
- Gunakan Tinggi untuk detail lengkap, Sedang untuk profil 2 atau Hemat untuk profil 4. Pilih Otomatis lagi untuk memulai pengukuran dari profil 1. Ponsel atau GPU fisik belum diuji.

## Uji

Dengan Node.js 24 jalankan perintah berikut.

    node tests/run.mjs

Tes menjalankan autopilot lewat kontrol pemain pada 10, 30, 60, 90 dan 144 pembaruan per detik, memeriksa finis, semua berlian, enam wall-run, jatuh, pemulihan dan reset. Frekuensi simulasi ini terpisah dari FPS grafis.

Tambahkan ?bot=1 ke URL dan klik Mulai lari untuk autopilot. Gunakan ?bot=1&man=1 untuk langkah manual setelah window.READY. Panggil G.play() lalu G.step(1/60) di konsol. G.stats memuat FPS terbaru, rasio, profil, drawCalls dan triangles. Biaya geometri dihitung dari instans yang dikirim, termasuk segitiga yang terpotong atau tertutup. Angka ini hanya untuk adegan WebGL, di luar komposisi browser, HUD dan latar 2D.

## Kredit dan sumber asli

Kode proyek berlisensi MIT, lihat LICENSE. Desain mengadaptasi [metode browser-game anstap](https://anstap.pages.dev/k/17221f82f6876c6b77360045/browser-game-skill.zip) untuk rute bersama, fisika langkah tetap, autopilot dan pengukuran waktu frame. Geometri, animasi serta suara dibuat lewat kode.

Tekstur dan HDRI berasal dari [Poly Haven, CC0 1.0](https://polyhaven.com/license). Modifikasi meliputi pengubahan resolusi, pengemasan kanal, penyesuaian warna dan kompresi. URL berikut membuka halaman unduhan setiap aset.

| Permukaan | Sumber |
| --- | --- |
| Genteng | https://polyhaven.com/a/clay_roof_tiles |
| Dinding tua | https://polyhaven.com/a/rough_plaster_brick_02 |
| Beton atap lintasan | https://polyhaven.com/a/concrete_floor_02 |
| Bingkai, daun jendela, palang | https://polyhaven.com/a/wood_planks |
| Jalan di bawah atap | https://polyhaven.com/a/asphalt_02 |
| Langit dan cahaya | https://polyhaven.com/a/kloppenheim_06_puresky |

Setiap material memakai JPG 1K dari Poly Haven, diperkecil menjadi WebP 512 × 512. Ganti ID dengan nama aset pada kolom sumber dan MAP dengan diff, nor_gl atau rough untuk memperoleh URL berkas asli.

    https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/ID/ID_MAP_1k.jpg
    https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/kloppenheim_06_puresky_4k.hdr

Berkas berakhiran _nr.webp menyimpan normal OpenGL X dan Y di kanal merah dan hijau, serta roughness di kanal biru. Shader menghitung ulang Z. HDRI Radiance 4K dikonversi ke panorama cahaya logaritmik 512 × 256 (light.png) dan latar langit dengan kurva ACES (sunset.webp). Semua 12 aset disertakan lokal. Game tidak menghubungi Poly Haven saat dimainkan.

### Membuat ulang aset secara opsional

Jika aset hilang, jalankan dari root proyek dengan Python 3.10+ serta koneksi internet. Skrip mengunduh 15 peta JPG dan satu HDRI, lalu menulis ulang isi folder assets. Hasil kompresi dapat bervariasi antarversi pustaka.

    python3 -m pip install Pillow numpy requests
    python3 tools/assets.py

Salin folder assets bersama berkas aplikasi ke hosting statis. Python dan skrip ini hanya dipakai untuk regenerasi aset.
