# Double Melt

Konsep independen oleh DC Technologies. Pilihan produk hanya mengubah tampilan lokal.

## Menjalankan di Windows

Gunakan Node.js 22.12 atau lebih baru dan npm. Pada pemakaian pertama, buka CMD dan jalankan

```bat
cd /d "D:\Frontend porto\MCD"
npm ci
npm run dev
```

Buka alamat yang dicetak terminal, biasanya [http://127.0.0.1:5173/](http://127.0.0.1:5173/). Jika port tersebut sedang dipakai, server memilih port lokal berikutnya. Tekan **Ctrl+C** untuk berhenti.

Untuk membuka kembali dari CMD

```bat
cd /d "D:\Frontend porto\MCD"
npm run dev
```

## Kontrol model

| Aksi | Mouse | Sentuh | Keyboard ketika model difokuskan |
| --- | --- | --- | --- |
| Buka atau satukan | Gulir ke atas atau bawah | Usap ke atas atau bawah | ↑ atau ↓ |
| Putar sampai dilepas | Tahan klik kiri | Tekan lama | Tahan spasi |
| Atur sudut | Seret mendatar | Geser mendatar | ← atau → |
| Kembali ke pose awal | Klik dua kali | Ketuk dua kali | Home atau Esc |

Pilih **Lihat paket** untuk melihat semua komponen. Pilih **Burger saja** untuk kembali. Saat WebGL 2 tidak tersedia, penghemat data aktif, atau gerakan dikurangi, gunakan gulir, usapan vertikal, atau tombol ↑ dan ↓ pada gambar untuk mengganti pose.

## Pemeriksaan lokal

Tes browser menggunakan Chrome yang sudah terpasang. Untuk memakai Edge, jalankan `set BROWSER_CHANNEL=msedge` di CMD terlebih dahulu.

```bat
npm test
npm run build
npm run test:browser -- --preview
```

Build menjalankan pemeriksaan sintaks dan menyalin situs ke `dist`. Tes browser membuka server lokal sementara dan menyimpan tangkapan layar di `.work\gestur`. Gunakan `npm run preview` untuk melihat build secara manual.

Playwright memeriksa tampilan awal di Chrome pada 320×568, 360×800, 390×844, 760×990, 761×990, 768×1024, 844×390, 970×720, 1024×768, 1366×768, 1440×900 dan 1920×1080. Tes sentuh memakai emulasi 390×844. Jika Chrome headless mempertahankan fokus saat pindah tab, tes menyimulasikan `blur`.

## Aset dan konten

| Bagian | Sumber lokal | Implementasi |
| --- | --- | --- |
| Double Melt utuh dan terbuka | McD-Figma-Sides/Burger dan McD-Figma-Kit/PNG/03-Lapisan | `#hero-stage`, `burger*.webp` |
| Paket dan pendamping | McD-Figma-Sides/Figma | `#hero-stage`, `#fries-stage`, poster paket, cola dan kentang |
| Model dan gestur | McD-Gestur-Web dan McD-Ayam-3D | `site/media/*.glb`, `model.js`, `stage.js`, `gestures.js` |
| Logo, favicon dan pratinjau | Aset proyek | `site/media/arches.svg` dan `double-melt.jpg` |

Teks produk, tautan resmi, tanggal pengecekan dan periode promo WIB berada di `site/data.js`. Pemetaan memakai ekspor lokal karena tautan frame Figma belum tersedia.
