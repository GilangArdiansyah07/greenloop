# Deploy GreenLoop ke Vercel

## Konfigurasi proyek
- Framework Preset: Other (atau Node.js jika pilihan Other tidak tersedia)
- Root Directory: `./`
- Build Command: kosongkan / Override off
- Output Directory: `public`
- Install Command: `npm install` (boleh default)
- Folder `api/` berisi Vercel Serverless Function. Endpoint autentikasi dibuat eksplisit di `api/auth/` agar URL login/registrasi dikenali Vercel secara langsung; `api/[...path].js` tetap menjadi handler rute API lainnya.

## Environment Variable
Tambahkan `GREENLOOP_SESSION_SECRET` dengan nilai acak panjang (minimal 32 karakter), lalu redeploy.

## Catatan penting untuk demo
Versi ini mengubah sesi login menjadi token bertanda tangan agar tidak bergantung pada memori proses Node.js yang persisten. Database JSON diarahkan ke `/tmp` agar API tidak mencoba menulis ke filesystem deployment Vercel yang read-only.

`/tmp` bersifat sementara dan tidak dibagikan secara konsisten antar instance serverless. Karena itu, data yang dibuat melalui registrasi/laporan/transaksi dapat hilang saat instance diganti dan data antar permintaan tidak dijamin konsisten. Ini cukup untuk uji tampilan/demo terbatas, bukan penggunaan produksi. Untuk data permanen, database perlu dipindahkan ke layanan eksternal seperti Supabase Postgres.

## Menjalankan lokal
`npm start` tetap menjalankan server lokal lama pada port 3000.
