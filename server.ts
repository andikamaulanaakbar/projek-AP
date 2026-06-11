import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json());

const DATABASE_FILE = path.join(process.cwd(), "database.json");
const LOG_FILE = path.join(process.cwd(), "activity_log.txt");
const CONFIG_FILE = path.join(process.cwd(), "config.json");
const DEFAULT_PASSWORD = "admin123";

function catatLog(aktivitas: string) {
  const waktu = new Date().toISOString().replace(/T/, ' ').replace(/\..+/, '');
  const barisLog = `[${waktu}] ${aktivitas}\n`;
  try {
    fs.appendFileSync(LOG_FILE, barisLog, "utf-8");
  } catch (e) {
    console.error("Gagal menulis log", e);
  }
}

function muatPasswordAdmin(): string {
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const b = fs.readFileSync(CONFIG_FILE, "utf-8");
      const config = JSON.parse(b);
      return config.admin_password || DEFAULT_PASSWORD;
    } catch (e) {
      return DEFAULT_PASSWORD;
    }
  }
  return DEFAULT_PASSWORD;
}

function simpanPasswordAdmin(password: string): boolean {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify({ admin_password: password }, null, 4), "utf-8");
    catatLog("Password admin diperbarui.");
    return true;
  } catch (e) {
    catatLog("Gagal menyimpan password admin: " + String(e));
    return false;
  }
}

function muatData(): any[] {
  if (!fs.existsSync(DATABASE_FILE)) {
    try {
      fs.writeFileSync(DATABASE_FILE, JSON.stringify([], null, 4), "utf-8");
      catatLog("Database baru diinisialisasi via Express.");
      return [];
    } catch (e) {
      return [];
    }
  }
  try {
    const raw = fs.readFileSync(DATABASE_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (e) {
    catatLog("Error pembacaan database.json: " + String(e));
    return [];
  }
}

function simpanData(data: any[]): boolean {
  try {
    fs.writeFileSync(DATABASE_FILE, JSON.stringify(data, null, 4), "utf-8");
    return true;
  } catch (e) {
    catatLog("Gagal menulis database ke disk: " + String(e));
    return false;
  }
}

function buatIdBaru(data: any[]): string {
  if (!data || data.length === 0) {
    return "UMB-001";
  }
  try {
    let maxIdx = 0;
    for (const b of data) {
      const idStr = b.id_barang || "UMB-000";
      const parts = idStr.split("-");
      if (parts.length === 2 && !isNaN(Number(parts[1]))) {
        const val = parseInt(parts[1], 10);
        if (val > maxIdx) {
          maxIdx = val;
        }
      }
    }
    const nextVal = maxIdx + 1;
    return `UMB-${nextVal.toString().padStart(3, '0')}`;
  } catch (e) {
    return `UMB-${(data.length + 1).toString().padStart(3, '0')}`;
  }
}

function cariKecocokanKehilanganGlobal(database: any[], namaTemuan: string, kategoriTemuan: string): any[] {
  const namaTLower = namaTemuan.toLowerCase().trim();
  const tokensT = namaTLower.split(/\s+/).filter(t => t.length >= 2);

  const cocok: any[] = [];
  for (const item of database) {
    if (item.jenis_laporan === "Kehilangan" && item.status !== "Sudah Diambil") {
      if (item.kategori === kategoriTemuan) {
        const namaKLower = (item.nama_barang || "").toLowerCase().trim();
        let matched = false;
        if (namaTLower.includes(namaKLower) || namaKLower.includes(namaTLower)) {
          matched = true;
        } else {
          const tokensK = namaKLower.split(/\s+/).filter(t => t.length >= 2);
          for (const t of tokensT) {
            if (tokensK.includes(t)) {
              matched = true;
              break;
            }
          }
        }
        if (matched) {
          cocok.push(item);
        }
      }
    }
  }
  return cocok;
}

// manual selection sort
function algoritmaSelectionSort(database: any[], parameter = "id_barang", terbaruKeTerlama = true): any[] {
  const arr = [...database];
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let indeksPilihan = i;
    for (let j = i + 1; j < n; j++) {
      const nilaiPilih = arr[indeksPilihan][parameter] || "";
      const nilaiBanding = arr[j][parameter] || "";

      if (parameter === "tanggal") {
        const tglPilih = new Date(nilaiPilih).getTime();
        const tglBanding = new Date(nilaiBanding).getTime();
        if (terbaruKeTerlama) {
          if (tglBanding > tglPilih) {
            indeksPilihan = j;
          }
        } else {
          if (tglBanding < tglPilih) {
            indeksPilihan = j;
          }
        }
      } else {
        if (terbaruKeTerlama) {
          if (nilaiBanding > nilaiPilih) {
            indeksPilihan = j;
          }
        } else {
          if (nilaiBanding < nilaiPilih) {
            indeksPilihan = j;
          }
        }
      }
    }
    const temp = arr[i];
    arr[i] = arr[indeksPilihan];
    arr[indeksPilihan] = temp;
  }
  return arr;
}

function generateWhatsappTemplate(barang: any): string {
  const jenis = barang.jenis_laporan || "Penemuan";
  const idBarang = barang.id_barang || "UMB-XXX";
  const nama = barang.nama_barang || "";
  const kategori = barang.kategori || "Umum";
  const lokasi = barang.lokasi_ditemukan_atau_hilang || "";
  let tanggal = barang.tanggal || "";
  const kontak = barang.kontak || "";
  const pelapor = barang.nama_pelapor || "";

  const status = barang.status || "Belum Diambil";
  if (status === "Ditemukan/Matched") {
    return (
      `📢 *UPDATE PERKEMBANGAN BARANG KAMPUS UMB*\n` +
      `-----------------------------------------------\n` +
      `Yth. Civitas Akademika Universitas Mayasari Bakti,\n` +
      `Sistem UMB Lost & Found mendeteksi adanya laporan yang telah COCOK / RECONCILED:\n\n` +
      `📌 *Kode Laporan*: ${idBarang}\n` +
      `📦 *Nama Barang*: ${nama}\n` +
      `📁 *Kategori*: ${kategori}\n` +
      `📍 *Lokasi Kejadian*: ${lokasi}\n` +
      `🗓️ *Tanggal Lapor*: ${tanggal}\n` +
      `👥 *Status Rekonsiliasi*: BERHASIL DIHUBUNGKAN\n` +
      `👤 *Nama Pemilik*: ${pelapor}\n` +
      `🤝 *Nama Penemu*: ${barang.nama_penemu || "Seseorang (UMB)"}\n\n` +
      `Barang saat ini disimpan dengan aman di Pos Satpam Rektorat UMB. Bagi pemilik (pelapor), silakan lakukan serah terima ke Pos Keamanan dengan membawa kartu tanda identitas KTM/KTP resmi.\n\n` +
      `📞 *Kontak Koordinasi*: ${kontak}\n` +
      `-----------------------------------------------\n` +
      `🏛️ *UNIT LAYANAN KEAMANAN & KETERTIBAN KAMPUS - UNIVERSITAS MAYASARI BAKTI*`
    );
  } else {
    return (
      `📢 *PENGUMUMAN ${jenis.toUpperCase()} BARANG KAMPUS UMB*\n` +
      `-----------------------------------------------\n` +
      `Yth. Civitas Akademika Universitas Mayasari Bakti,\n` +
      `Telah diinventarisasi laporan ${jenis.toLowerCase()} barang oleh petugas keamanan:\n\n` +
      `📌 *Kode Laporan*: ${idBarang}\n` +
      `📦 *Nama Barang*: ${nama}\n` +
      `📁 *Kategori*: ${kategori}\n` +
      `📍 *Lokasi Kejadian*: ${lokasi}\n` +
      `🗓️ *Tanggal*: ${tanggal}\n` +
      `👤 *Nama Pelapor*: ${pelapor}\n\n` +
      `Bagi yang merasa kehilangan atau mengenali pemilik barang ini, silakan koordinasikan ke ` +
      `Pos Satpam Rektorat UMB dengan membawa KTM/KTP asli untuk proses verifikasi.\n\n` +
      `📞 *Kontak Koordinasi*: ${kontak}\n` +
      `-----------------------------------------------\n` +
      `🏛️ *UNIT LAYANAN KEAMANAN & KETERTIBAN KAMPUS - UNIVERSITAS MAYASARI BAKTI*`
    );
  }
}

// REST API
app.get("/api/inventaris", (req, res) => {
  const db = muatData();
  const sort = req.query.sort as string;
  if (sort === "id_barang" || sort === "tanggal") {
    res.json(algoritmaSelectionSort(db, sort, true));
  } else {
    res.json(db);
  }
});

app.post("/api/lapor", (req, res) => {
  const { jenis_laporan, nama_barang, kategori, lokasi, pelapor, kontak } = req.body;
  if (!nama_barang || !jenis_laporan) {
    res.status(400).json({ error: "Nama barang dan jenis laporan wajib diisi" });
    return;
  }

  const database = muatData();

  if (jenis_laporan === "Penemuan") {
    const matches = cariKecocokanKehilanganGlobal(database, nama_barang, kategori);
    if (matches && matches.length > 0) {
      const match = matches[0];
      match.status = "Ditemukan/Matched";
      match.nama_penemu = pelapor || "Seseorang (UMB)";
      match.kontak_penemu = kontak || "0812";
      match.lokasi_ditemukan = lokasi || "Lingkungan Kampus";
      match.tanggal_ditemukan = new Date().toISOString().split("T")[0];

      simpanData(database);
      catatLog(`Laporan ${match.id_barang} di-match dengan penemuan oleh penemu ${pelapor}`);

      const waTemplate = generateWhatsappTemplate(match);
      res.json({
        status: "matched",
        id_barang: match.id_barang,
        nama_barang: match.nama_barang,
        msg_template: waTemplate
      });
      return;
    }
  }

  const newId = buatIdBaru(database);
  const newItem = {
    id_barang: newId,
    nama_barang,
    kategori,
    lokasi_ditemukan_atau_hilang: lokasi || "Lingkungan Kampus",
    tanggal: new Date().toISOString().split("T")[0],
    status: "Belum Diambil",
    nama_pelapor: pelapor || "Seseorang",
    kontak: kontak || "0812",
    jenis_laporan
  };

  database.push(newItem);
  simpanData(database);
  catatLog(`Laporan baru ${jenis_laporan} dibuat: ${newId} (${nama_barang})`);

  const waTemplate = generateWhatsappTemplate(newItem);
  res.json({
    status: "created",
    id_barang: newId,
    msg_template: waTemplate
  });
});

app.get("/api/search", (req, res) => {
  const keyword = ((req.query.keyword as string) || "").toLowerCase().trim();
  const database = muatData();

  const results: any[] = [];
  const matched_indices: number[] = [];

  for (let i = 0; i < database.length; i++) {
    const b = database[i];
    const nama = (b.nama_barang || "").toLowerCase();
    const lks = (b.lokasi_ditemukan_atau_hilang || "").toLowerCase();
    const kat = (b.kategori || "").toLowerCase();
    const code = (b.id_barang || "").toLowerCase();

    if (nama.includes(keyword) || lks.includes(keyword) || kat.includes(keyword) || code.includes(keyword)) {
      results.push(b);
      matched_indices.push(i);
    }
  }

  res.json({
    scanned: database.length,
    results,
    matched_indices
  });
});

app.post("/api/admin-auth", (req, res) => {
  const { password } = req.body;
  const correct = muatPasswordAdmin();
  if (password === correct) {
    catatLog("Admin berhasil login ke panel kontrol Express.");
    res.json({ success: true });
  } else {
    res.status(401).json({ error: "Sandi salah" });
  }
});

app.post("/api/klaim", (req, res) => {
  const { id_barang, nim_penerima, penerima } = req.body;
  if (!id_barang || !nim_penerima || !penerima) {
    res.status(400).json({ error: "Parameter klaim tidak lengkap" });
    return;
  }

  const db = muatData();
  const item = db.find(x => x.id_barang === id_barang);

  if (!item) {
    res.status(404).json({ error: "ID Barang tidak ditemukan" });
    return;
  }

  if (item.status === "Sudah Diambil") {
    res.status(400).json({ error: "Barang ini sudah pernah diserahkan" });
    return;
  }

  item.status = "Sudah Diambil";
  item.penerima = penerima;
  item.nim_penerima = nim_penerima;
  item.tanggal_ambil = new Date().toISOString().replace(/T/, ' ').slice(0, 16);

  simpanData(db);
  catatLog(`Pemberian barang ${id_barang} disahkan ke ${penerima} (${nim_penerima})`);
  res.json({ success: true });
});

app.get("/api/audit-logs", (req, res) => {
  if (!fs.existsSync(LOG_FILE)) {
    res.send("");
    return;
  }
  try {
    const raw = fs.readFileSync(LOG_FILE, "utf-8");
    res.send(raw);
  } catch (e) {
    res.status(500).send("[Error membaca log]");
  }
});

app.post("/api/ubah-passwd", (req, res) => {
  const { pass_lama, pass_baru, pass_konfirm } = req.body;
  const current = muatPasswordAdmin();

  if (pass_lama !== current) {
    res.status(400).json({ error: "Sandi lama tidak cocok" });
    return;
  }

  if (!pass_baru || pass_baru !== pass_konfirm) {
    res.status(400).json({ error: "Sandi baru kosong atau tidak cocok dengan konfirmasi" });
    return;
  }

  if (simpanPasswordAdmin(pass_baru)) {
    res.json({ success: true });
  } else {
    res.status(500).json({ error: "Gagal menyimpan password" });
  }
});

// START EXPRESS + VITE SERVER
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
