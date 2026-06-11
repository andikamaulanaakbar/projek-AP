import os
import json
from datetime import datetime
from flask import Flask, request, jsonify, render_template_string, redirect, url_for

app = Flask(__name__)

# Config
DATABASE_FILE = "database.json"
LOG_FILE = "activity_log.txt"
CONFIG_FILE = "config.json"

# Default Admin Password
DEFAULT_PASSWORD = "admin123"

def catat_log(aktivitas: str):
    waktu = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    baris_log = f"[{waktu}] {aktivitas}\n"
    try:
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(baris_log)
    except IOError:
        pass

def muat_password_admin() -> str:
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                config = json.load(f)
                return config.get("admin_password", DEFAULT_PASSWORD)
        except Exception:
            return DEFAULT_PASSWORD
    return DEFAULT_PASSWORD

def simpan_password_admin(password: str):
    config = {"admin_password": password}
    try:
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(config, f, indent=4)
        catat_log("Password admin diperbarui.")
        return True
    except Exception as e:
        catat_log(f"Gagal menyimpan password admin: {str(e)}")
        return False

def muat_data() -> list:
    if not os.path.exists(DATABASE_FILE):
        with open(DATABASE_FILE, "w", encoding="utf-8") as f:
            json.dump([], f, indent=4)
        catat_log("Database baru diinisialisasi via Web.")
        return []
    
    try:
        with open(DATABASE_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, IOError) as e:
        catat_log(f"Error pembacaan database.json: {str(e)}")
        return []

def simpan_data(data: list) -> bool:
    try:
        with open(DATABASE_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        return True
    except IOError as e:
        catat_log(f"Gagal menulis database ke disk: {str(e)}")
        return False

def buat_id_baru(data: list) -> str:
    if not data:
        return "UMB-001"
    try:
        max_idx = 0
        for b in data:
            id_str = b.get("id_barang", "UMB-000")
            parts = id_str.split("-")
            if len(parts) == 2 and parts[1].isdigit():
                val = int(parts[1])
                if val > max_idx:
                    max_idx = val
        return f"UMB-{max_idx + 1:03d}"
    except Exception:
        return f"UMB-{len(data) + 1:03d}"

def cari_kecocokan_kehilangan_global(database: list, nama_temuan: str, kategori_temuan: str) -> list:
    nama_t_lower = nama_temuan.lower().strip()
    tokens_t = [t for t in nama_t_lower.split() if len(t) >= 2]
    
    cocok = []
    for item in database:
        if item.get("jenis_laporan") == "Kehilangan" and item.get("status") != "Sudah Diambil":
            if item.get("kategori") == kategori_temuan:
                nama_k_lower = item.get("nama_barang", "").lower().strip()
                matched = False
                if nama_t_lower in nama_k_lower or nama_k_lower in nama_t_lower:
                    matched = True
                else:
                    tokens_k = [t for t in nama_k_lower.split() if len(t) >= 2]
                    for t in tokens_t:
                        if t in tokens_k:
                            matched = True
                            break
                if matched:
                    cocok.append(item)
    return cocok

# manual selection sort logic (no built-in sorts)
def algoritma_selection_sort(database: list, parameter: str = "id_barang", terbaru_ke_terlama: bool = True) -> list:
    arr = list(database)
    n = len(arr)
    for i in range(n - 1):
        indeks_pilihan = i
        for j in range(i + 1, n):
            nilai_pilih = arr[indeks_pilihan].get(parameter, "")
            nilai_banding = arr[j].get(parameter, "")
            
            if parameter == "tanggal":
                try:
                    tgl_pilih = datetime.strptime(nilai_pilih, "%Y-%m-%d")
                    tgl_banding = datetime.strptime(nilai_banding, "%Y-%m-%d")
                except ValueError:
                    tgl_pilih = nilai_pilih
                    tgl_banding = nilai_banding
                
                if terbaru_ke_terlama:
                    if tgl_banding > tgl_pilih:
                        indeks_pilihan = j
                else:
                    if tgl_banding < tgl_pilih:
                        indeks_pilihan = j
            else:
                if terbaru_ke_terlama:
                    if nilai_banding > nilai_pilih:
                        indeks_pilihan = j
                else:
                    if nilai_banding < nilai_pilih:
                        indeks_pilihan = j
        arr[i], arr[indeks_pilihan] = arr[indeks_pilihan], arr[i]
    return arr

# manual linear search logic
def algoritma_linear_search(database: list, kata_kunci: str) -> list:
    hasil = []
    kunci_lower = kata_kunci.lower().strip()
    for barang in database:
        nama = barang.get("nama_barang", "").lower()
        lokasi = barang.get("lokasi_ditemukan_atau_hilang", "").lower()
        kategori = barang.get("kategori", "").lower()
        id_b = barang.get("id_barang", "").lower()
        if (kunci_lower in nama) or (kunci_lower in lokasi) or (kunci_lower in kategori) or (kunci_lower in id_b):
            hasil.append(barang)
    return hasil

# HTML Template with beautiful Tailwind and Dark-Slate aesthetics
HTML_TEMPLATE = """
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>UMB Lost & Found - Universitas Mayasari Bakti</title>
    <!-- Tailwind CSS -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- Lucide Icons -->
    <script src="https://unpkg.com/lucide@latest"></script>
    <!-- Google Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Inter', sans-serif;
            background-color: #0b1311;
        }
        .font-mono {
            font-family: 'JetBrains Mono', monospace;
        }
    </style>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    colors: {
                        umb: {
                            bg: '#0b1311',
                            card: '#142421',
                            primary: '#00875a',
                            primaryHover: '#006c47',
                            gold: '#ffc72c',
                            goldHover: '#e0af26',
                            textLight: '#e2f0ec',
                            textMuted: '#7d928d'
                        }
                    }
                }
            }
        }
    </script>
</head>
<body class="text-umb-textLight min-h-screen flex flex-col md:flex-row">

    <!-- SIDEBAR -->
    <aside class="w-full md:w-64 bg-umb-card flex flex-col justify-between border-r border-[#1b322d] shrink-0">
        <div class="p-6">
            <!-- Logo Section -->
            <div class="flex flex-col items-center mb-8 border-b border-[#1b322d] pb-6">
                <div class="w-16 h-16 bg-umb-primary rounded-xl flex items-center justify-center mb-3 shadow-lg shadow-umb-primary/20 border border-umb-gold/30">
                    <i data-lucid="shield" class="w-10 h-10 text-umb-gold"></i>
                </div>
                <h1 class="text-umb-gold font-extrabold text-lg text-center tracking-wider">PORTAL KEAMANAN</h1>
                <p class="text-xs text-umb-textMuted tracking-widest uppercase font-semibold mt-1">UMB Lost & Found</p>
            </div>

            <!-- Navigation Menu -->
            <nav class="space-y-2">
                <button onclick="switchTab('dashboard')" class="tab-btn w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left text-sm font-medium transition duration-200 bg-umb-primary text-white" id="tab-btn-dashboard">
                    <i data-lucid="layout-dashboard" class="w-5 h-5"></i>
                    <span>Dashboard & Stats</span>
                </button>
                <button onclick="switchTab('lapor-kehilangan')" class="tab-btn w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left text-sm font-medium transition duration-200 hover:bg-[#1b322d] text-umb-textLight/80 hover:text-white" id="tab-btn-lapor-kehilangan">
                    <i data-lucid="package-x" class="w-5 h-5"></i>
                    <span>Lapor Kehilangan</span>
                </button>
                <button onclick="switchTab('lapor-penemuan')" class="tab-btn w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left text-sm font-medium transition duration-200 hover:bg-[#1b322d] text-umb-textLight/80 hover:text-white" id="tab-btn-lapor-penemuan">
                    <i data-lucid="handshake" class="w-5 h-5"></i>
                    <span>Lapor Penemuan</span>
                </button>
                <button onclick="switchTab('pencarian')" class="tab-btn w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left text-sm font-medium transition duration-200 hover:bg-[#1b322d] text-umb-textLight/80 hover:text-white" id="tab-btn-pencarian">
                    <i data-lucid="search" class="w-5 h-5"></i>
                    <span>Pencarian (Linear)</span>
                </button>
                <button onclick="switchTab('pos-keamanan')" class="tab-btn w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left text-sm font-bold transition duration-200 hover:bg-[#1b322d] text-umb-gold hover:text-white border border-umb-gold/20" id="tab-btn-pos-keamanan">
                    <i data-lucid="lock" class="w-5 h-5"></i>
                    <span>Pos Keamanan Admin</span>
                </button>
            </nav>
        </div>

        <!-- Footer -->
        <div class="p-6 border-t border-[#1b322d] bg-[#0d1a18]">
            <p class="text-[10px] text-center text-umb-textMuted font-medium leading-relaxed">
                UNIT LAYANAN KEAMANAN UMB<br>
                <span class="text-umb-gold">Web-Railway Engine v2.1</span>
            </p>
        </div>
    </aside>

    <!-- MAIN CONTENT -->
    <main class="flex-1 p-6 md:p-10 flex flex-col">
        <!-- TOP BRANDING HEADER -->
        <header class="bg-umb-card border border-[#1b322d] rounded-2xl p-6 mb-8 shadow-xl">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 class="text-xs font-semibold tracking-wider text-umb-gold uppercase">UNIVERSITAS MAYASARI BAKTI</h2>
                    <h3 class="text-xl md:text-2xl font-extrabold text-white mt-1">Sistem Pelacak Barang Hilang & Ditemukan</h3>
                </div>
                <div class="flex items-center space-x-3 self-start md:self-auto bg-umb-bg/60 border border-[#1b322d] px-4 py-2 rounded-xl">
                    <div class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                    <span class="text-xs font-mono text-umb-textMuted">Railway Server: Live</span>
                </div>
            </div>
        </header>

        <!-- Dynamic Success Alert / Messages -->
        <div id="alert-container" class="hidden mb-6"></div>

        <!-- TAB CONTENT: DASHBOARD -->
        <section id="tab-dashboard" class="tab-content space-y-8">
            <!-- STATISTICS grid -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <!-- Card 1: Total -->
                <div class="bg-umb-card border border-[#1b322d] rounded-2xl p-6 shadow-xl flex items-center justify-between">
                    <div>
                        <p class="text-sm text-umb-textMuted font-medium">Total Inventaris</p>
                        <h4 class="text-3xl font-extrabold text-white mt-2" id="stat-total">0</h4>
                    </div>
                    <div class="p-4 bg-umb-primary/10 rounded-xl border border-umb-primary/20">
                        <i data-lucid="folder" class="w-8 h-8 text-umb-primary"></i>
                    </div>
                </div>
                <!-- Card 2: Belum Diambil -->
                <div class="bg-red-950/20 border border-red-900/30 rounded-2xl p-6 shadow-xl flex items-center justify-between">
                    <div>
                        <p class="text-sm text-red-300 font-medium">🔴 Belum Diambil</p>
                        <h4 class="text-3xl font-extrabold text-red-400 mt-2" id="stat-belum">0</h4>
                    </div>
                    <div class="p-4 bg-red-950/40 rounded-xl border border-red-800/30">
                        <i data-lucid="alert-circle" class="w-8 h-8 text-red-400"></i>
                    </div>
                </div>
                <!-- Card 3: Sudah Diambil -->
                <div class="bg-emerald-950/20 border border-emerald-900/30 rounded-2xl p-6 shadow-xl flex items-center justify-between">
                    <div>
                        <p class="text-sm text-emerald-300 font-medium">🟢 Sudah Diserahkan</p>
                        <h4 class="text-3xl font-extrabold text-emerald-400 mt-2" id="stat-selesai">0</h4>
                    </div>
                    <div class="p-4 bg-emerald-950/40 rounded-xl border border-emerald-800/30">
                        <i data-lucid="check-circle" class="w-8 h-8 text-emerald-400"></i>
                    </div>
                </div>
            </div>

            <!-- INVENTARIS SECTION -->
            <div class="bg-umb-card border border-[#1b322d] rounded-2xl shadow-xl overflow-hidden flex flex-col flex-1">
                <div class="p-6 border-b border-[#1b322d] flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0d1a18]">
                    <div class="flex items-center space-x-3">
                        <i data-lucid="list" class="w-5 h-5 text-umb-gold"></i>
                        <h4 class="font-extrabold text-lg text-white">Daftar Inventaris Aktif UMB</h4>
                    </div>
                    <!-- Sorting control -->
                    <div class="flex flex-wrap gap-2">
                        <button onclick="muatDaftarInventaris('id_barang')" class="px-3 py-1.5 bg-[#1b322d] hover:bg-umb-primary text-xs font-semibold rounded-lg text-white transition duration-200">
                            Urutkan ID
                        </button>
                        <button onclick="muatDaftarInventaris('tanggal')" class="px-3 py-1.5 bg-[#1b322d] hover:bg-umb-primary text-xs font-semibold rounded-lg text-white transition duration-200">
                            Urutkan Tanggal (Terbaru)
                        </button>
                    </div>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full text-left text-sm border-collapse">
                        <thead>
                            <tr class="border-b border-[#1b322d] text-umb-gold font-bold text-xs uppercase bg-black/25">
                                <th class="p-4">ID</th>
                                <th class="p-4">Nama Barang</th>
                                <th class="p-4">Kategori</th>
                                <th class="p-4">Jenis</th>
                                <th class="p-4">Detail Lokasi</th>
                                <th class="p-4">Tanggal Lapor</th>
                                <th class="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody id="inventaris-table-body" class="divide-y divide-[#1b322d]/40">
                            <!-- JS loaded -->
                        </tbody>
                    </table>
                </div>
            </div>
        </section>

        <!-- TAB CONTENT: LAPOR KEHILANGAN & PENEUAN -->
        <section id="tab-lapor-kehilangan" class="tab-content hidden">
            <div class="max-w-2xl mx-auto bg-umb-card border border-[#1b322d] rounded-2xl p-8 shadow-xl">
                <div class="flex items-center space-x-3 mb-6 border-b border-[#1b322d] pb-4">
                    <i data-lucid="package-x" class="w-6 h-6 text-red-400"></i>
                    <h4 class="font-extrabold text-xl text-white">Formulir Laporan Kehilangan Barang</h4>
                </div>
                <form id="form-kehilangan" onsubmit="submitLaporan(event, 'Kehilangan')">
                    <div class="space-y-5">
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Nama Barang Hilang</label>
                            <input type="text" id="lost-nama" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Contoh: Kunci Motor Honda, Laptop Asus Slate">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Kategori Barang</label>
                            <select id="lost-kategori" class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white">
                                <option value="Elektronik">Elektronik</option>
                                <option value="Dokumen">Dokumen</option>
                                <option value="Fasilitas/Pribadi">Fasilitas/Pribadi/Lain-lain</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Estimasi Lokasi Hilang</label>
                            <input type="text" id="lost-lokasi" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Contoh: Area Parkir Fakultas Teknik, Masjid Kampus">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Nama Lengkap Pemilik (Pelapor)</label>
                            <input type="text" id="lost-pelapor" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Nama Anda...">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">No WA Aktif Koordinasi</label>
                            <input type="text" id="lost-kontak" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Contoh: 0812XXXXXXXX">
                        </div>
                        <button type="submit" class="w-full py-4 bg-umb-gold hover:bg-umb-goldHover text-umb-bg font-extrabold rounded-xl transition duration-200 shadow-lg flex items-center justify-center space-x-2">
                            <i data-lucid="save" class="w-5 h-5"></i>
                            <span>Terbitkan Laporan Kehilangan</span>
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <section id="tab-lapor-penemuan" class="tab-content hidden">
            <div class="max-w-2xl mx-auto bg-umb-card border border-[#1b322d] rounded-2xl p-8 shadow-xl">
                <div class="flex items-center space-x-3 mb-6 border-b border-[#1b322d] pb-4">
                    <i data-lucid="handshake" class="w-6 h-6 text-emerald-400"></i>
                    <h4 class="font-extrabold text-xl text-white">Formulir Laporan Penemuan Barang</h4>
                </div>
                <form id="form-penemuan" onsubmit="submitLaporan(event, 'Penemuan')">
                    <div class="space-y-5">
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Nama Barang Ditemukan</label>
                            <input type="text" id="find-nama" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Contoh: Dompet Hitam Kulit, Kunci Kos">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Kategori Barang</label>
                            <select id="find-kategori" class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white">
                                <option value="Elektronik">Elektronik</option>
                                <option value="Dokumen">Dokumen</option>
                                <option value="Fasilitas/Pribadi">Fasilitas/Pribadi/Lain-lain</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Lokasi Penemuan</label>
                            <input type="text" id="find-lokasi" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Contoh: Meja Perpustakaan Lt. 2, Kantin Utama">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Nama Lengkap Penemu (Pelapor)</label>
                            <input type="text" id="find-pelapor" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Nama Anda...">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">No WA Aktif Koordinasi</label>
                            <input type="text" id="find-kontak" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Contoh: 0812XXXXXXXX">
                        </div>
                        <button type="submit" class="w-full py-4 bg-umb-primary hover:bg-umb-primaryHover text-white font-extrabold rounded-xl transition duration-200 shadow-lg flex items-center justify-center space-x-2">
                            <i data-lucid="save" class="w-5 h-5"></i>
                            <span>Terbitkan Laporan Penemuan</span>
                        </button>
                    </div>
                </form>
            </div>
        </section>

        <!-- TAB CONTENT: PENCARIAN -->
        <section id="tab-pencarian" class="tab-content hidden space-y-6">
            <div class="bg-umb-card border border-[#1b322d] rounded-2xl p-6 shadow-xl">
                <div class="flex items-center space-x-3 mb-4">
                    <i data-lucid="search" class="w-5 h-5 text-umb-gold"></i>
                    <h4 class="font-extrabold text-lg text-white">Trans-Scanning Algoritma Linear Search</h4>
                </div>
                <div class="flex flex-col md:flex-row gap-3">
                    <input type="text" id="search-keyword" class="flex-1 bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Cari nama barang, kategori, lokasi, atau ID...">
                    <button onclick="eksekusiSearch()" class="px-6 py-3 bg-umb-gold hover:bg-umb-goldHover text-umb-bg font-bold rounded-xl transition duration-200 flex items-center justify-center space-x-2">
                        <i data-lucid="compass" class="w-5 h-5"></i>
                        <span>Eksekusi Scan</span>
                    </button>
                </div>
            </div>

            <!-- Run-time Log Terminal -->
            <div class="bg-black border border-zinc-800 rounded-2xl p-5 shadow-2xl">
                <p class="text-xs font-bold text-zinc-500 mb-2 font-mono uppercase tracking-wider">🖥️ Log Algoritma Sandi-Sistem (Run-time scanning):</p>
                <div id="search-logs" class="font-mono text-xs text-green-400 space-y-1 h-36 overflow-y-auto bg-black/60 p-4 rounded-xl border border-zinc-900 leading-relaxed">
                    [SYSTEM] Idle. Siap melakukan linear scan.
                </div>
            </div>

            <!-- Search Results Table -->
            <div class="bg-umb-card border border-[#1b322d] rounded-2xl shadow-xl overflow-hidden">
                <div class="p-5 border-b border-[#1b322d] bg-[#0d1a18]">
                    <h5 class="font-extrabold text-sm text-white flex items-center space-x-2">
                        <i data-lucid="target" class="w-4 h-4 text-umb-gold"></i>
                        <span>Hasil Linear Scan</span>
                    </h5>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full text-left text-sm border-collapse">
                        <thead>
                            <tr class="border-b border-[#1b322d] text-umb-gold font-bold text-xs uppercase bg-black/25">
                                <th class="p-4">ID</th>
                                <th class="p-4">Nama Barang</th>
                                <th class="p-4">Kategori</th>
                                <th class="p-4">Jenis</th>
                                <th class="p-4">Detail Lokasi</th>
                                <th class="p-4">Tanggal Lapor</th>
                                <th class="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody id="search-table-body">
                            <tr>
                                <td colspan="7" class="p-8 text-center text-umb-textMuted">Gunakan scan di atas untuk melacak barang.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>

        <!-- TAB CONTENT: POS KEAMANAN ADMIN -->
        <section id="tab-pos-keamanan" class="tab-content hidden max-w-4xl mx-auto">
            <!-- Admin Login Box -->
            <div id="admin-login-box" class="bg-umb-card border border-[#1b322d] rounded-2xl p-8 shadow-2xl text-center max-w-md mx-auto">
                <div class="w-16 h-16 bg-red-950/40 border border-red-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-red-950/20">
                    <i data-lucid="lock" class="w-8 h-8 text-umb-gold"></i>
                </div>
                <h4 class="font-extrabold text-lg text-white mb-2">Verifikasi Keamanan Pos Satpam</h4>
                <p class="text-xs text-umb-textMuted mb-6">Akses khusus petugas dan administrator Unit Layanan Keamanan UMB.</p>
                <div class="space-y-4">
                    <input type="password" id="admin-password-input" class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white text-center" placeholder="Kata Sandi Pos Keamanan...">
                    <button onclick="verifikasiAdmin()" class="w-full py-3 bg-umb-gold hover:bg-umb-goldHover text-umb-bg font-extrabold rounded-xl transition duration-200">
                        Masuk Pos Admin
                    </button>
                    <p class="text-[10px] text-zinc-500 mt-2">Hint: default password is <code class="bg-[#1b322d] px-1 rounded text-red-400 font-mono">admin123</code></p>
                </div>
            </div>

            <!-- Admin Area dashboard (initially hidden) -->
            <div id="admin-dashboard" class="hidden space-y-8">
                <!-- Segmented Tabs for Admin -->
                <div class="flex space-x-2 border-b border-[#1b322d] pb-px">
                    <button onclick="switchAdminSubTab('serah-terima')" class="admin-subtab-btn px-5 py-3 border-b-2 border-umb-gold text-white font-bold text-sm" id="btn-sub-serah-terima">
                        🤝 Formulir Serah Terima
                    </button>
                    <button onclick="switchAdminSubTab('audit-logs')" class="admin-subtab-btn px-5 py-3 border-b-2 border-transparent text-umb-textMuted hover:text-white font-medium text-sm" id="btn-sub-audit-logs">
                        📜 Riwayat Serah Terima
                    </button>
                    <button onclick="switchAdminSubTab('ubah-password')" class="admin-subtab-btn px-5 py-3 border-b-2 border-transparent text-umb-textMuted hover:text-white font-medium text-sm" id="btn-sub-ubah-password">
                        ⚙️ Pengaturan Sandi
                    </button>
                </div>

                <!-- Admin sub-tab 1: Form Serah Terima -->
                <div id="admin-sub-serah-terima" class="admin-sub-content bg-umb-card border border-[#1b322d] rounded-2xl p-8 shadow-xl max-w-2xl mx-auto">
                    <h5 class="font-extrabold text-lg text-white mb-6 border-b border-[#1b322d] pb-3 flex items-center space-x-2">
                        <i data-lucid="shield-alert" class="w-5 h-5 text-umb-gold"></i>
                        <span>Proses Verifikasi Klaim Barang Hilang</span>
                    </h5>
                    <div class="space-y-5">
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">ID Laporan Barang</label>
                            <input type="text" id="klaim-id" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white font-mono uppercase" placeholder="Contoh: UMB-001">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">NIM Pengambil (9 Digit)</label>
                            <input type="text" id="klaim-nim" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Masukkan NIM Mahasiswa...">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Nama Lengkap Pengambil</label>
                            <input type="text" id="klaim-penerima" required class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Sesuai kartu KTM/KTP...">
                        </div>
                        <button onclick="submitKlaim()" class="w-full py-4 bg-umb-primary hover:bg-umb-primaryHover text-white font-extrabold rounded-xl transition duration-200 flex items-center justify-center space-x-2 shadow-lg">
                            <i data-lucid="truck" class="w-5 h-5"></i>
                            <span>Verifikasi & Serahkan Barang secara Sah</span>
                        </button>
                    </div>
                </div>

                <!-- Admin sub-tab 2: Audit Logs -->
                <div id="admin-sub-audit-logs" class="admin-sub-content hidden bg-umb-card border border-[#1b322d] rounded-2xl shadow-xl overflow-hidden">
                    <div class="p-5 border-b border-[#1b322d] bg-[#0d1a18]">
                        <h5 class="font-extrabold text-sm text-white flex items-center space-x-2">
                            <i data-lucid="newspaper" class="w-4 h-4 text-umb-gold"></i>
                            <span>Catatan Log Aktivitas Satpam & Serah Terima</span>
                        </h5>
                    </div>
                    <!-- Audit Logs Text Box -->
                    <div class="p-6 space-y-4">
                        <div class="bg-black/40 border border-zinc-800 p-4 rounded-xl">
                            <h6 class="text-xs font-bold text-umb-gold uppercase mb-2">Riwayat Log Keamanan (System Audit Log)</h6>
                            <pre id="raw-audit-logs" class="font-mono text-xs text-zinc-300 h-48 overflow-y-auto p-4 bg-black/60 border border-zinc-900 rounded-lg whitespace-pre-wrap leading-relaxed">[Loading logs...]</pre>
                        </div>

                        <!-- Table of claimed items -->
                        <div>
                            <h6 class="text-xs font-bold text-umb-gold uppercase mb-3">Tabel Inventaris Yang Sudah Diserahkan</h6>
                            <div class="overflow-x-auto border border-[#1b322d]/60 rounded-xl">
                                <table class="w-full text-left text-sm border-collapse">
                                    <thead>
                                        <tr class="border-b border-[#1b322d] text-umb-gold font-bold text-xs uppercase bg-[#0d1a18]">
                                            <th class="p-4">ID</th>
                                            <th class="p-4">Nama Barang</th>
                                            <th class="p-4">Penerima (NIM)</th>
                                            <th class="p-4">Tanggal Serah Terima</th>
                                            <th class="p-4">Pelapor Awal</th>
                                        </tr>
                                    </thead>
                                    <tbody id="claimed-items-table" class="divide-y divide-[#1b322d]/20 bg-black/10">
                                        <!-- JS -->
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Admin sub-tab 3: Password settings -->
                <div id="admin-sub-ubah-password" class="admin-sub-content hidden bg-umb-card border border-[#1b322d] rounded-2xl p-8 shadow-xl max-w-md mx-auto">
                    <h5 class="font-extrabold text-lg text-white mb-6 border-b border-[#1b322d] pb-3 flex items-center space-x-2">
                        <i data-lucid="key-round" class="w-5 h-5 text-umb-gold"></i>
                        <span>Ganti Sandi Pos Keamanan</span>
                    </h5>
                    <div class="space-y-4">
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Kata Sandi Lama</label>
                            <input type="password" id="pass-lama" class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Masukkan sandi lama...">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Kata Sandi Baru</label>
                            <input type="password" id="pass-baru" class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Minimal 4 karakter...">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-umb-textMuted uppercase mb-2">Ketik Ulang Sandi Baru</label>
                            <input type="password" id="pass-konfirm" class="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-umb-gold text-white" placeholder="Ketik ulang sandi baru...">
                        </div>
                        <button onclick="gantiPasswordAdmin()" class="w-full py-3 bg-red-800 hover:bg-red-700 text-white font-extrabold rounded-xl transition duration-200 flex items-center justify-center space-x-2 mt-4 shadow-lg">
                            <i data-lucid="save" class="w-4 h-4"></i>
                            <span>Simpan Sandi Baru</span>
                        </button>
                    </div>
                </div>
            </div>
        </section>
    </main>

    <!-- WHATSAPP MODAL DIALOG (MODAL RECONCILIATION / UPDATE BROADCAST) -->
    <div id="wa-modal" class="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 hidden">
        <div class="bg shadow-2xl rounded-3xl max-w-xl w-full border border-zinc-800 bg-[#12201d] overflow-hidden flex flex-col transform transition-all p-6">
            <div class="flex items-center justify-between pb-4 border-b border-[#1b322d] mb-4">
                <h4 class="text-umb-gold text-lg font-extrabold flex items-center space-x-2">
                    <i data-lucid="megaphone" class="w-5 h-5 text-umb-gold"></i>
                    <span>BROADCAST WHATSAPP DISIAPKAN!</span>
                </h4>
                <button onclick="tutupWaModal()" class="text-zinc-400 hover:text-white p-1">
                    <i data-lucid="x" class="w-5 h-5"></i>
                </button>
            </div>
            
            <p class="text-xs text-umb-textMuted mb-3">Teks broadcast kampanye formal berhasil di-generate secara murni di server. Silakan salin atau bagikan ke Civitas Akademika UMB.</p>
            
            <textarea id="wa-textarea" class="w-full bg-black/60 border border-[#1b322d] rounded-xl p-4 text-xs font-mono text-zinc-300 h-64 focus:outline-none text-left leading-relaxed resize-none"></textarea>
            
            <input type="hidden" id="wa-phone-number">

            <div class="flex gap-3 mt-5">
                <button onclick="copyToClipboard()" class="flex-1 py-3 bg-[#1e293b] hover:bg-zinc-700 text-white font-bold rounded-xl transition duration-200 flex items-center justify-center space-x-2 text-sm">
                    <i data-lucid="copy" class="w-4 h-4"></i>
                    <span>Salin Teks</span>
                </button>
                <button onclick="kirimKeWhatsApp()" class="flex-1 py-3 bg-[#10b981] hover:bg-emerald-600 text-white font-bold rounded-xl transition duration-200 flex items-center justify-center space-x-2 text-sm shadow-lg shadow-emerald-500/10">
                    <i data-lucid="phone" class="w-4 h-4"></i>
                    <span>Bagikan WA</span>
                </button>
            </div>
        </div>
    </div>

    <script>
        // CLIENT STATE
        let activeTab = 'dashboard';
        let adminAuthorized = false;
        let adminSubTab = 'serah-terima';

        // Initialize lucide
        document.addEventListener('DOMContentLoaded', () => {
            lucide.createIcons();
            muatDaftarInventaris();
            muatStatistik();
        });

        // Tab routing switcher
        function switchTab(tabName) {
            document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
            document.getElementById(`tab-${tabName}`).classList.remove('hidden');

            document.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.remove('bg-umb-primary', 'text-white');
                btn.classList.add('text-umb-textLight/80', 'hover:bg-[#1b322d]');
            });
            const activeBtn = document.getElementById(`tab-btn-${tabName}`);
            activeBtn.classList.remove('text-umb-textLight/80', 'hover:bg-[#1b322d]');
            activeBtn.classList.add('bg-umb-primary', 'text-white');

            activeTab = tabName;
            
            if (tabName === 'dashboard') {
                muatDaftarInventaris();
                muatStatistik();
            }
        }

        // Sub tab switcher for Admin
        function switchAdminSubTab(subTabName) {
            document.querySelectorAll('.admin-sub-content').forEach(el => el.classList.add('hidden'));
            document.getElementById(`admin-sub-${subTabName}`).classList.remove('hidden');

            document.querySelectorAll('.admin-subtab-btn').forEach(btn => {
                btn.classList.remove('border-umb-gold', 'text-white');
                btn.classList.add('border-transparent', 'text-umb-textMuted');
            });
            const activeBtn = document.getElementById(`btn-sub-${subTabName}`);
            activeBtn.classList.remove('border-transparent', 'text-umb-textMuted');
            activeBtn.classList.add('border-umb-gold', 'text-white');

            adminSubTab = subTabName;
            if (subTabName === 'audit-logs') {
                muatAuditLogs();
            }
        }

        // Fetch Stats
        async function muatStatistik() {
            try {
                const res = await fetch('/api/inventaris');
                const data = await res.json();
                const total = data.length;
                const belum = data.filter(x => x.status === 'Belum Diambil').length;
                const selesai = total - belum;

                document.getElementById('stat-total').innerText = total;
                document.getElementById('stat-belum').innerText = belum;
                document.getElementById('stat-selesai').innerText = selesai;
            } catch(e) {
                console.error("Gagal muat stats", e);
            }
        }

        // Fetch inventaris & sort
        async function muatDaftarInventaris(sortBy = '') {
            try {
                const res = await fetch(`/api/inventaris?sort=${sortBy}`);
                const data = await res.json();
                const tbody = document.getElementById('inventaris-table-body');
                tbody.innerHTML = '';

                if (data.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-umb-textMuted">Database kosong. Belum ada laporan terdaftar.</td></tr>`;
                    return;
                }

                data.forEach(x => {
                    const statusClass = x.status === 'Sudah Diambil' 
                        ? 'text-emerald-400 bg-emerald-950/20 px-2.5 py-1 rounded-full border border-emerald-900/30' 
                        : (x.status === 'Ditemukan/Matched' ? 'text-yellow-400 bg-yellow-950/20 px-2.5 py-1 rounded-full border border-yellow-900/30' : 'text-red-400 bg-red-950/20 px-2.5 py-1 rounded-full border border-red-900/30');
                    
                    const jenisClass = x.jenis_laporan === 'Kehilangan' ? 'text-sky-400 font-semibold' : 'text-emerald-400 font-semibold';

                    tbody.innerHTML += `
                        <tr class="hover:bg-black/10 transition border-b border-[#1b322d]/40">
                            <td class="p-4 font-mono font-bold text-umb-gold">${x.id_barang}</td>
                            <td class="p-4 font-semibold text-white">${x.nama_barang}</td>
                            <td class="p-4 text-umb-textMuted">${x.kategori}</td>
                            <td class="p-4 text-xs"><span class="${jenisClass}">${x.jenis_laporan}</span></td>
                            <td class="p-4 text-sm">${x.lokasi_ditemukan_atau_hilang}</td>
                            <td class="p-4 font-mono text-xs text-umb-textMuted">${x.tanggal}</td>
                            <td class="p-4 text-xs"><span class="${statusClass}">${x.status}</span></td>
                        </tr>
                    `;
                });
            } catch (e) {
                console.error("Gagal muat inventaris", e);
            }
        }

        // Submit form
        async function submitLaporan(e, jenis) {
            e.preventDefault();
            const prefix = jenis === 'Kehilangan' ? 'lost' : 'find';
            
            const payload = {
                jenis_laporan: jenis,
                nama_barang: document.getElementById(`${prefix}-nama`).value.trim(),
                kategori: document.getElementById(`${prefix}-kategori`).value,
                lokasi: document.getElementById(`${prefix}-lokasi`).value.trim(),
                pelapor: document.getElementById(`${prefix}-pelapor`).value.trim(),
                kontak: document.getElementById(`${prefix}-kontak`).value.trim()
            };

            try {
                const res = await fetch('/api/lapor', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const result = await res.json();

                if (res.ok) {
                    // Reset forms
                    document.getElementById(`form-${jenis.toLowerCase()}`).reset();
                    
                    // Show custom broadcast Modal WA
                    bukaWaModal(result.msg_template, payload.kontak);
                    
                    // Switch to dashboard
                    switchTab('dashboard');
                    tampilkanAlert(`Berhasil memproses laporan baru dengan ID: <strong>\${result.id_barang}</strong>`, 'success');
                } else {
                    tampilkanAlert(result.error || 'Gagal menyimpan laporan.', 'error');
                }
            } catch (error) {
                console.error(error);
                tampilkanAlert('Terjadi error jaringan', 'error');
            }
        }

        // Open WhatsApp generator Modal
        function bukaWaModal(text, phone) {
            document.getElementById('wa-textarea').value = text;
            document.getElementById('wa-phone-number').value = phone;
            document.getElementById('wa-modal').classList.remove('hidden');
            lucide.createIcons();
        }

        function tutupWaModal() {
            document.getElementById('wa-modal').classList.add('hidden');
        }

        function copyToClipboard() {
            const txt = document.getElementById('wa-textarea');
            txt.select();
            document.execCommand('copy');
            alert('Teks WhatsApp Broadcast berhasil disalin ke clipboard!');
        }

        function kirimKeWhatsApp() {
            const text = encodeURIComponent(document.getElementById('wa-textarea').value);
            let phone = document.getElementById('wa-phone-number').value.replace(/[^0-9]/g, '');
            if (phone.startsWith('0')) {
                phone = '62' + phone.substring(1);
            }
            const url = `https://api.whatsapp.com/send?text=\${text}&phone=\${phone}`;
            window.open(url, '_blank');
            tutupWaModal();
        }

        // Linear Search trigger
        async function eksekusiSearch() {
            const keyword = document.getElementById('search-keyword').value.strip || document.getElementById('search-keyword').value;
            const logBox = document.getElementById('search-logs');
            const tbody = document.getElementById('search-table-body');
            
            if (!keyword.trim()) {
                logBox.innerHTML = `[SYSTEM] Masukan kata kunci kosong. Pencarian dibatalkan.`;
                return;
            }

            logBox.innerHTML = `[START] Memulai algoritma Linear Search untuk kata kunci: '\${keyword}'...<br>`;
            
            try {
                const res = await fetch(`/api/search?keyword=\${encodeURIComponent(keyword)}`);
                const result = await res.json();
                
                logBox.innerHTML += `[INFO] Scanning database baris-demi-baris (indeks ke-0 s.d. \${result.scanned} record)...<br>`;
                
                tbody.innerHTML = '';
                if (result.results.length === 0) {
                    logBox.innerHTML += `[FINISH] Linear Search selesai. 0 hasil cocok.<br>`;
                    tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-umb-textMuted">Yaaahh, data tidak ditemukan.</td></tr>`;
                } else {
                    result.matched_indices.forEach(idx => {
                        logBox.innerHTML += `  -> Indeks ke-\${idx} <span class="text-yellow-400 font-bold">[ COCOK! ]</span><br>`;
                    });
                    logBox.innerHTML += `[FINISH] Linear Search selesai. Menemukan \${result.results.length} kecocokan.<br>`;

                    result.results.forEach(x => {
                        const statusClass = x.status === 'Sudah Diambil' 
                            ? 'text-emerald-400 bg-emerald-950/20 px-2.5 py-1 rounded-full border border-emerald-900/30' 
                            : (x.status === 'Ditemukan/Matched' ? 'text-yellow-400 bg-yellow-950/20 px-2.5 py-1 rounded-full border border-yellow-900/30' : 'text-red-400 bg-red-950/20 px-2.5 py-1 rounded-full border border-red-900/30');

                        const jenisClass = x.jenis_laporan === 'Kehilangan' ? 'text-sky-400 font-semibold' : 'text-emerald-400 font-semibold';

                        tbody.innerHTML += `
                            <tr class="hover:bg-black/10 transition border-b border-[#1b322d]/40">
                                <td class="p-4 font-mono font-bold text-umb-gold">\${x.id_barang}</td>
                                <td class="p-4 font-semibold text-white">\${x.nama_barang}</td>
                                <td class="p-4 text-umb-textMuted">\${x.kategori}</td>
                                <td class="p-4 text-xs"><span class="${jenisClass}">\${x.jenis_laporan}</span></td>
                                <td class="p-4 text-sm">\${x.lokasi_ditemukan_atau_hilang}</td>
                                <td class="p-4 font-mono text-xs text-umb-textMuted">\${x.tanggal}</td>
                                <td class="p-4 text-xs"><span class="\${statusClass}">\${x.status}</span></td>
                            </tr>
                        `;
                    });
                }
            } catch (e) {
                console.error(e);
                logBox.innerHTML += `<span class="text-red-500">[ERROR] Gagal melakukan request scan</span>`;
            }
        }

        // Admin Authorization validation
        async function verifikasiAdmin() {
            const pwd = document.getElementById('admin-password-input').value;
            try {
                const res = await fetch('/api/admin-auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ password: pwd })
                });
                
                if (res.ok) {
                    adminAuthorized = true;
                    document.getElementById('admin-login-box').classList.add('hidden');
                    document.getElementById('admin-dashboard').classList.remove('hidden');
                    switchAdminSubTab('serah-terima');
                    tampilkanAlert('Berhasil masuk Pos Keamanan dengan aman!', 'success');
                } else {
                    alert('Sandi Pos Keamanan Salah! Akses Ditolak.');
                }
            } catch(e) {
                console.error(e);
            }
        }

        // Submit Klaim / Serah Terima Barang
        async function submitKlaim() {
            const payload = {
                id_barang: document.getElementById('klaim-id').value.trim().toUpperCase(),
                nim_penerima: document.getElementById('klaim-nim').value.trim(),
                penerima: document.getElementById('klaim-penerima').value.trim()
            };

            if (!payload.id_barang || !payload.nim_penerima || !payload.penerima) {
                alert('Semua kolom wajib diisi untuk keamanan arsip!');
                return;
            }

            try {
                const res = await fetch('/api/klaim', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const result = await res.json();

                if (res.ok) {
                    alert('SAH! Penyerahan barang berhasil tercatat di database & log kearsipan.');
                    document.getElementById('klaim-id').value = '';
                    document.getElementById('klaim-nim').value = '';
                    document.getElementById('klaim-penerima').value = '';
                    switchAdminSubTab('audit-logs');
                } else {
                    alert(result.error || 'Terjadi kesalahan pemrosesan');
                }
            } catch(e) {
                console.error(e);
            }
        }

        // Retrieve raw logs & claimed items status
        async function muatAuditLogs() {
            try {
                // Catatan mentah log
                const logRes = await fetch('/api/audit-logs');
                const logText = await logRes.text();
                document.getElementById('raw-audit-logs').innerText = logText || "[Logs Kosong]";

                // Table claimed
                const res = await fetch('/api/inventaris');
                const data = await res.json();
                const claimed = data.filter(x => x.status === 'Sudah Diambil');
                const tbody = document.getElementById('claimed-items-table');
                tbody.innerHTML = '';

                if (claimed.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-umb-textMuted text-xs">Belum ada riwayat penyerahan barang secara sah.</td></tr>`;
                    return;
                }

                claimed.forEach(c => {
                    tbody.innerHTML += `
                        <tr class="hover:bg-zinc-900 border-b border-[#1b322d]/25 transition">
                            <td class="p-4 font-mono font-bold text-umb-gold text-xs">\${c.id_barang}</td>
                            <td class="p-4 text-white font-semibold text-xs">\${c.nama_barang}</td>
                            <td class="p-4 text-xs font-semibold text-emerald-400">\${c.penerima} (\${c.nim_penerima})</td>
                            <td class="p-4 font-mono text-[11px] text-umb-textMuted">\${c.tanggal_ambil || 'N/A'}</td>
                            <td class="p-4 text-xs text-umb-textMuted">\${c.nama_pelapor} (\${c.kontak})</td>
                        </tr>
                    `;
                });
            } catch (e) {
                console.error(e);
            }
        }

        // Update admin pass
        async function gantiPasswordAdmin() {
            const payload = {
                pass_lama: document.getElementById('pass-lama').value,
                pass_baru: document.getElementById('pass-baru').value,
                pass_konfirm: document.getElementById('pass-konfirm').value
            };

            if (!payload.pass_lama || !payload.pass_baru || !payload.pass_konfirm) {
                alert('Sandi harus diisi lengkap.');
                return;
            }

            try {
                const res = await fetch('/api/ubah-passwd', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const result = await res.json();

                if (res.ok) {
                    alert('Sandi Keamanan Berhasil Diganti!');
                    document.getElementById('pass-lama').value = '';
                    document.getElementById('pass-baru').value = '';
                    document.getElementById('pass-konfirm').value = '';
                } else {
                    alert(result.error);
                }
            } catch(e) {
                console.error(e);
            }
        }

        // Visual top banner notification alert helper
        function tampilkanAlert(message, type = 'success') {
            const container = document.getElementById('alert-container');
            const bgClass = type === 'success' ? 'bg-emerald-950/40 border-emerald-500/20 text-emerald-300' : 'bg-red-950/40 border-red-500/20 text-red-300';
            const icon = type === 'success' ? 'check' : 'alert-triangle';

            container.innerHTML = `
                <div class="flex items-center space-x-3 border px-6 py-4 rounded-xl \${bgClass}">
                    <i data-lucid="\${icon}" class="w-5 h-5"></i>
                    <p class="text-sm">\${message}</p>
                </div>
            `;
            container.classList.remove('hidden');
            lucide.createIcons();
            
            // Auto disappear
            setTimeout(() => {
                container.classList.add('hidden');
            }, 6000);
        }
    </script>
</body>
</html>
"""

def generate_whatsapp_template(barang: dict) -> str:
    jenis = barang.get("jenis_laporan", "Penemuan")
    id_barang = barang.get("id_barang", "UMB-XXX")
    nama = barang.get("nama_barang", "")
    kategori = barang.get("kategori", "Umum")
    lokasi = barang.get("lokasi_ditemukan_atau_hilang", "")
    tanggal = barang.get("tanggal", "")
    kontak = barang.get("kontak", "")
    pelapor = barang.get("nama_pelapor", "")
    
    tgl_format = tanggal
    try:
        tgl_obj = datetime.strptime(tanggal, "%Y-%m-%d")
        tgl_format = tgl_obj.strftime("%d %B %Y")
    except Exception:
        pass
        
    status = barang.get("status", "Belum Diambil")
    if status == "Ditemukan/Matched":
        template = (
            f"📢 *UPDATE PERKEMBANGAN BARANG KAMPUS UMB*\n"
            f"-----------------------------------------------\n"
            f"Yth. Civitas Akademika Universitas Mayasari Bakti,\n"
            f"Sistem UMB Lost & Found mendeteksi adanya laporan yang telah COCOK / RECONCILED:\n\n"
            f"📌 *Kode Laporan*: {id_barang}\n"
            f"📦 *Nama Barang*: {nama}\n"
            f"📁 *Kategori*: {kategori}\n"
            f"📍 *Lokasi Kejadian*: {lokasi}\n"
            f"🗓️ *Tanggal Lapor*: {tgl_format}\n"
            f"👥 *Status Rekonsiliasi*: BERHASIL DIHUBUNGKAN\n"
            f"👤 *Nama Pemilik*: {pelapor}\n"
            f"🤝 *Nama Penemu*: {barang.get('nama_penemu', 'Seseorang (UMB)')}\n\n"
            f"Barang saat ini disimpan dengan aman di Pos Satpam Rektorat UMB. Bagi pemilik (pelapor), silakan lakukan serah terima ke Pos Keamanan dengan membawa kartu tanda identitas KTM/KTP resmi.\n\n"
            f"📞 *Kontak Koordinasi*: {kontak}\n"
            f"-----------------------------------------------\n"
            f"🏛️ *UNIT LAYANAN KEAMANAN & KETERTIBAN KAMPUS - UNIVERSITAS MAYASARI BAKTI*"
        )
    else:
        template = (
            f"📢 *PENGUMUMAN {jenis.upper()} BARANG KAMPUS UMB*\n"
            f"-----------------------------------------------\n"
            f"Yth. Civitas Akademika Universitas Mayasari Bakti,\n"
            f"Telah diinventarisasi laporan {jenis.lower()} barang oleh petugas keamanan:\n\n"
            f"📌 *Kode Laporan*: {id_barang}\n"
            f"📦 *Nama Barang*: {nama}\n"
            f"📁 *Kategori*: {kategori}\n"
            f"📍 *Lokasi Kejadian*: {lokasi}\n"
            f"🗓️ *Tanggal*: {tgl_format}\n"
            f"👤 *Nama Pelapor*: {pelapor}\n\n"
            f"Bagi yang merasa kehilangan atau mengenali pemilik barang ini, silakan koordinasikan ke "
            f"Pos Satpam Rektorat UMB dengan membawa KTM/KTP asli untuk proses verifikasi.\n\n"
            f"📞 *Kontak Koordinasi*: {kontak}\n"
            f"-----------------------------------------------\n"
            f"🏛️ *UNIT LAYANAN KEAMANAN & KETERTIBAN KAMPUS - UNIVERSITAS MAYASARI BAKTI*"
        )
    return template


# ROUTES
@app.route("/")
def index():
    return render_template_string(HTML_TEMPLATE)

@app.route("/api/inventaris", methods=["GET"])
def get_inventaris():
    db = muat_data()
    sort_by = request.args.get("sort", "")
    if sort_by in ["id_barang", "tanggal"]:
        db = algoritma_selection_sort(db, sort_by, terbaru_ke_terlama=True)
    return jsonify(db)

@app.route("/api/lapor", methods=["POST"])
def post_lapor():
    req = request.json
    if not req:
        return jsonify({"error": "Payload request kosong"}), 400
        
    jenis = req.get("jenis_laporan")
    nama = req.get("nama_barang", "").strip()
    kategori = req.get("kategori")
    lokasi = req.get("lokasi", "").strip()
    pelapor = req.get("pelapor", "").strip() or "Seseorang"
    kontak = req.get("kontak", "").strip() or "0812"

    if not nama or not jenis:
        return jsonify({"error": "Nama barang dan jenis laporan wajib diisi"}), 400

    database = muat_data()

    # Auto-Reconciliation / Auto-Matching if Penemuan
    if jenis == "Penemuan":
        matches = cari_kecocokan_kehilangan_global(database, nama, kategori)
        if matches:
            # We match the first eligible one to show reconciliation flow!
            match = matches[0]
            match["status"] = "Ditemukan/Matched"
            match["nama_penemu"] = pelapor
            match["kontak_penemu"] = kontak
            match["lokasi_ditemukan"] = lokasi
            match["tanggal_ditemukan"] = datetime.now().strftime("%Y-%m-%d")
            
            simpan_data(database)
            catat_log(f"Laporan {match['id_barang']} di-match dengan penemuan {nama}")
            
            wa_template = generate_whatsapp_template(match)
            return jsonify({
                "status": "matched",
                "id_barang": match["id_barang"],
                "nama_barang": match["nama_barang"],
                "msg_template": wa_template
            })

    # Save new report
    new_id = buat_id_baru(database)
    new_item = {
        "id_barang": new_id,
        "nama_barang": nama,
        "kategori": kategori,
        "lokasi_ditemukan_atau_hilang": lokasi if lokasi else "Lingkungan Kampus",
        "tanggal": datetime.now().strftime("%Y-%m-%d"),
        "status": "Belum Diambil",
        "nama_pelapor": pelapor,
        "kontak": kontak,
        "jenis_laporan": jenis
    }
    database.append(new_item)
    simpan_data(database)
    catat_log(f"Laporan baru {jenis} dibuat: {new_id} ({nama})")

    wa_template = generate_whatsapp_template(new_item)
    return jsonify({
        "status": "created",
        "id_barang": new_id,
        "msg_template": wa_template
    })

@app.route("/api/search", methods=["GET"])
def api_search():
    keyword = request.args.get("keyword", "")
    database = muat_data()
    
    # manual linear scan tracking indices for output logs
    results = []
    matched_indices = []
    for idx, item in enumerate(database):
        nama = item.get("nama_barang", "").lower()
        lokasi = item.get("lokasi_ditemukan_atau_hilang", "").lower()
        kategori = item.get("kategori", "").lower()
        id_b = item.get("id_barang", "").lower()
        
        if (keyword.lower() in nama) or (keyword.lower() in lokasi) or (keyword.lower() in kategori) or (keyword.lower() in id_b):
            results.append(item)
            matched_indices.append(idx)
            
    return jsonify({
        "scanned": len(database),
        "results": results,
        "matched_indices": matched_indices
    })

@app.route("/api/admin-auth", methods=["POST"])
def admin_auth():
    req = request.json
    pwd = req.get("password")
    correct_p = muat_password_admin()
    if pwd == correct_p:
        catat_log("Admin berhasil login ke panel kontrol.")
        return jsonify({"success": True})
    return jsonify({"error": "Sandi salah"}), 401

@app.route("/api/klaim", methods=["POST"])
def api_klaim():
    req = request.json
    id_barang = req.get("id_barang")
    nim = req.get("nim_penerima")
    penerima = req.get("penerima")

    if not id_barang or not nim or not penerima:
        return jsonify({"error": "Parameter klaim tidak lengkap"}), 400

    db = muat_data()
    item_target = None
    for item in db:
        if item.get("id_barang") == id_barang:
            item_target = item
            break

    if not item_target:
        return jsonify({"error": "ID Barang tidak ditemukan"}), 404

    if item_target.get("status") == "Sudah Diambil":
        return jsonify({"error": "Barang ini sudah pernah diserahkan"}), 400

    item_target["status"] = "Sudah Diambil"
    item_target["penerima"] = penerima
    item_target["nim_penerima"] = nim
    item_target["tanggal_ambil"] = datetime.now().strftime("%Y-%m-%d %H:%M")

    simpan_data(db)
    catat_log(f"Pemberian barang {id_barang} disahkan ke {penerima} ({nim})")
    return jsonify({"success": True})

@app.route("/api/audit-logs", methods=["GET"])
def get_audit_logs():
    if not os.path.exists(LOG_FILE):
        return ""
    try:
        with open(LOG_FILE, "r", encoding="utf-8") as f:
            return f.read()
    except Exception:
        return "[Error membaca log]"

@app.route("/api/ubah-passwd", methods=["POST"])
def ubah_passwd():
    req = request.json
    p_lama = req.get("pass_lama")
    p_baru = req.get("pass_baru")
    p_konf = req.get("pass_konfirm")

    current_p = muat_password_admin()
    if p_lama != current_p:
        return jsonify({"error": "Sandi lama tidak cocok"}), 400

    if not p_baru or p_baru != p_konf:
        return jsonify({"error": "Sandi baru kosong atau tidak cocok dengan konfirmasi"}), 400

    if simpan_password_admin(p_baru):
        return jsonify({"success": True})
    return jsonify({"error": "Gagal menyimpan password"}), 500


if __name__ == "__main__":
    # Railway passes PORT environment variable to run the server
    port = int(os.environ.get("PORT", 3000))
    app.run(host="0.0.0.0", port=port, debug=False)
