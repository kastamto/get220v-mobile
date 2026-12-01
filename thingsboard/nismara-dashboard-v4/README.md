# NISMARA Water & Irrigation — dashboard v5 (redesign)

```
widget.html / widget.js     sumber widget (bisa di-paste manual ke tab HTML / JS widget Time series)
build_bundle.js             node build_bundle.js  ->  nismara_water_bundle.json
build_dashboard.js          node build_dashboard.js  ->  nismara_dashboard.json + nismara_irrigation_dashboard.json
nismara_water_bundle.json   WIDGETS BUNDLE (import ke ThingsBoard)
firmware/PINOUT.md           tabel pin, wiring, kalibrasi
firmware/ready_to_flash/     3 folder SIAP FLASH: nismara_gwt, nismara_garden_lt1, nismara_garden_roof
firmware/nismara_gwt/ + nismara_irrigation/   sumber kode (edit di sini, lalu jalankan firmware/make_ready_to_flash.py)
preview.html                 preview standalone dengan data simulasi (node build_preview.js)
```


## v6 — SCADA satu frame + navigator (enterprise)

Halaman pertama (**SCADA**) menampilkan seluruh pabrik air dalam **satu frame** yang menskalakan diri ke ukuran widget
(tanpa scroll, tanpa terpecah): GWT → Transfer → Roof → Booster → Gedung, Rain Harvesting, 3 zona irigasi, tag instrumen
ISA-5.1 (LT/FIT/PIT/MT/XV/P), panel alarm gaya ISA-18.2 (CRITICAL/HIGH/LOW, UNACK berkedip, ACK, RTN), jurnal event,
KPI, tren 24 jam, dan status bar komunikasi. Halaman lain (Overview, Water, Irrigation, Analytics, Events) ada di **navigator** kiri
(bisa diciutkan). Klik valve/pompa/tangki → *faceplate* (kontrol AUTO/MANUAL, buka 5/10/15 menit, threshold). Esc menutup.

| File | Isi |
|---|---|
| `nismara_water_bundle.json` | 4 widget: Overview (navigator + SCADA), **SCADA Single Frame**, Water, Irrigation |
| `nismara_dashboard.json` | dashboard LIVE lengkap (alias `nismara*`) |
| `nismara_irrigation_dashboard.json` | dashboard LIVE khusus irigasi |
| `nismara_enterprise_demo_dashboard.json` | dashboard DEMO lengkap — tanpa device |
| `nismara_scada_demo_dashboard.json` | dashboard DEMO SCADA saja (layar kontrol / TV) |

**Mode data** (`dataMode` di pengaturan widget): `live` = telemetry device ThingsBoard; `demo` = mesin data simulasi di dalam widget
(riwayat 24 jam + pergerakan realistis, tanpa device). Pada mode demo, perintah valve hanya mengubah simulasi — **tidak menulis ke device** —
dan header menampilkan penanda kecil **DEMO DATA** (sengaja dipertahankan agar data simulasi tidak terbaca sebagai telemetry nyata).
Label **DEMO DATA** diatur oleh pengaturan widget `showDemoLabel` (default `true`; dashboard demo bawaan men-set `false`). Ubah di Edit widget → Settings. Pada preview: `?label=1`.
Peran tampilan (`userRole`: viewer/operator/admin) hanya mengatur tombol di UI; hak akses sebenarnya tetap diatur di ThingsBoard.

### Catatan teknis ThingsBoard (penting)
ThingsBoard mengompilasi `templateHtml` sebagai template Angular dan men-scope CSS di dalam `<style>` dengan atribut `[_ngcontent-*]`
yang **hanya** dipasang pada elemen statis. Elemen buatan JavaScript (SVG SCADA, kartu zona, alarm, tooltip) tidak memilikinya,
sehingga tampil tanpa gaya (teks/latar hitam). Karena itu `build_bundle.js` mengeluarkan CSS dari template dan menyuntiknya lewat JS
(`lib_build.js`: setiap selector diberi awalan `.wtr-root` agar tidak bocor ke halaman ThingsBoard).
Tes regresi (meniru scoping Angular, membuktikan bug lama dan perbaikannya):
`node dashboard_tests/tb_encapsulation.test.js`  (butuh Playwright).

## Import (2 langkah)
1. **Widgets bundle dulu**: Widgets Library → Widgets bundles → Import → `nismara_water_bundle.json`
2. **Dashboard**: Dashboards → Import → `nismara_dashboard.json` (lengkap, semua tab)
   atau `nismara_irrigation_dashboard.json` (khusus irigasi, cocok untuk HP).

Dashboard memakai 1 entity alias **"NISMARA Devices"** = semua device bertipe DEVICE yang namanya diawali `nismara`
(mis. `nismara gwt`, `nismara flow`, `nismara roof`, `nismara garden lt1`, `nismara garden roof`).
Jika nama device Anda berbeda: Dashboard → Edit → Entity aliases → ubah *name filter*, atau jalankan
`NAME_PREFIX=awalan node build_dashboard.js` lalu import ulang.
Garden Roof harus punya kata "roof"/"atap" di namanya; Garden Lt.1 tidak boleh.

### Jika muncul "Problem loading widget configuration"
Artinya dashboard tidak menemukan tipe widget. Cek: (1) bundle sudah di-import lebih dulu; (2) di Widgets Library, bundle
**NISMARA Water & Irrigation** berisi 3 widget; (3) jika bundle Anda ter-import sebagai *system* (bukan tenant),
buat ulang dashboard dengan `WIDGET_SCOPE=system node build_dashboard.js`. Cara paling aman: di dashboard klik
widget → Edit → hapus lalu **Add widget** dari bundle NISMARA, kemudian set datasource ke alias "NISMARA Devices".

## Import widget saja
Widgets Library → Widgets bundles → Import → `nismara_water_bundle.json`
Berisi 3 widget: **Water System Overview** (semua tab), **Water System**, **Smart Irrigation**.
Setelah `widget.html/js` diubah, jalankan `node build_bundle.js` lagi.

## Datasource
Assign device ke widget (urutan bebas, routing otomatis berdasarkan key):
GWT, Transfer flow, Roof tank, Garden Lt.1 (nama TANPA "roof"), Garden Roof (nama mengandung "roof"/"atap").
Tambahkan data key sesuai header `widget.html`. Time window ≥ 24 jam.

## Kontrol irigasi
Tombol AUTO/MANUAL, Open 5/10/15m, Stop, dan threshold menulis **shared attribute** device
(`zN_cmd`, `zN_auto`, `zN_start_pct`, `zN_stop_pct`). Firmware membacanya, jadi user dashboard
butuh hak tulis atribut. Matikan dengan setting `irrigControl = false`.
