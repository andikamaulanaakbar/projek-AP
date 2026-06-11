import React, { useState, useEffect, type FormEvent, type SVGProps } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield, 
  LayoutDashboard, 
  PackageX, 
  Handshake, 
  Search, 
  Lock, 
  Folder, 
  AlertCircle, 
  CheckCircle, 
  List, 
  Compass, 
  Target, 
  Megaphone, 
  Copy, 
  Phone, 
  X, 
  KeyRound, 
  ShieldAlert, 
  Truck, 
  Newspaper 
} from 'lucide-react';

interface InventarisItem {
  id_barang: string;
  nama_barang: string;
  kategori: string;
  lokasi_ditemukan_atau_hilang: string;
  tanggal: string;
  status: string;
  nama_pelapor: string;
  kontak: string;
  jenis_laporan: string;
  penerima?: string;
  nim_penerima?: string;
  tanggal_ambil?: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'lapor-kehilangan' | 'lapor-penemuan' | 'pencarian' | 'pos-keamanan'>('dashboard');
  const [adminSubTab, setAdminSubTab] = useState<'serah-terima' | 'audit-logs' | 'ubah-password'>('serah-terima');
  
  const [inventaris, setInventaris] = useState<InventarisItem[]>([]);
  const [statistik, setStatistik] = useState({ total: 0, belum: 0, selesai: 0 });
  const [adminAccess, setAdminAccess] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  
  // Forms state
  const [lostNama, setLostNama] = useState('');
  const [lostKategori, setLostKategori] = useState('Elektronik');
  const [lostLokasi, setLostLokasi] = useState('');
  const [lostPelapor, setLostPelapor] = useState('');
  const [lostKontak, setLostKontak] = useState('');

  const [findNama, setFindNama] = useState('');
  const [findKategori, setFindKategori] = useState('Elektronik');
  const [findLokasi, setFindLokasi] = useState('');
  const [findPelapor, setFindPelapor] = useState('');
  const [findKontak, setFindKontak] = useState('');

  // Search state
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState<InventarisItem[]>([]);
  const [searchLogs, setSearchLogs] = useState<string[]>(['[SYSTEM] Idle. Siap melakukan linear scan.']);

  // Admin section state
  const [klaimId, setKlaimId] = useState('');
  const [klaimNim, setKlaimNim] = useState('');
  const [klaimPenerima, setKlaimPenerima] = useState('');
  const [rawLogs, setRawLogs] = useState('[Loading logs...]');

  const [passLama, setPassLama] = useState('');
  const [passBaru, setPassBaru] = useState('');
  const [passKonfirm, setPassKonfirm] = useState('');

  // Alert State
  const [alertMsg, setAlertMsg] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Broadcast WA modal state
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waModalText, setWaModalText] = useState('');
  const [waModalPhone, setWaModalPhone] = useState('');

  useEffect(() => {
    muatStatistikDanInventaris();
  }, []);

  const muatStatistikDanInventaris = async (sortOption = '') => {
    try {
      const res = await fetch(`/api/inventaris?sort=${sortOption}`);
      const data: InventarisItem[] = await res.json();
      setInventaris(data);

      const total = data.length;
      const belum = data.filter(x => x.status === 'Belum Diambil').length;
      const selesai = total - belum;
      setStatistik({ total, belum, selesai });
    } catch (e) {
      console.error('Gagal memuat inventaris', e);
    }
  };

  const tampilkanAlert = (message: string, type: 'success' | 'error' = 'success') => {
    setAlertMsg({ message, type });
    setTimeout(() => {
      setAlertMsg(null);
    }, 6000);
  };

  const submitLaporan = async (e: FormEvent, jenis: 'Kehilangan' | 'Penemuan') => {
    e.preventDefault();
    const isLost = jenis === 'Kehilangan';
    
    const payload = {
      jenis_laporan: jenis,
      nama_barang: isLost ? lostNama : findNama,
      kategori: isLost ? lostKategori : findKategori,
      lokasi: isLost ? lostLokasi : findLokasi,
      pelapor: isLost ? lostPelapor : findPelapor,
      kontak: isLost ? lostKontak : findKontak
    };

    if (!payload.nama_barang) {
      tampilkanAlert('Kolom nama barang wajib diisi!', 'error');
      return;
    }

    try {
      const res = await fetch('/api/lapor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await res.json();

      if (res.ok) {
        // Clear inputs
        if (isLost) {
          setLostNama('');
          setLostLokasi('');
          setLostPelapor('');
          setLostKontak('');
        } else {
          setFindNama('');
          setFindLokasi('');
          setFindPelapor('');
          setFindKontak('');
        }

        // Open WA template modal
        setWaModalText(result.msg_template);
        setWaModalPhone(payload.kontak);
        setWaModalOpen(true);

        // Switch to dashboard
        setActiveTab('dashboard');
        muatStatistikDanInventaris();
        
        tampilkanAlert(
          `Berhasil memproses laporan baru dengan ID: ${result.id_barang}`,
          'success'
        );
      } else {
        tampilkanAlert(result.error || 'Gagal menyimpan laporan.', 'error');
      }
    } catch (error) {
      console.error(error);
      tampilkanAlert('Terjadi error jaringan', 'error');
    }
  };

  const eksekusiSearch = async () => {
    if (!searchKeyword.trim()) {
      setSearchLogs(['[SYSTEM] Masukan kata kunci kosong. Pencarian dibatalkan.']);
      return;
    }

    setSearchLogs([`[START] Memulai algoritma Linear Search untuk kata kunci: '${searchKeyword}'...`]);

    try {
      const res = await fetch(`/api/search?keyword=${encodeURIComponent(searchKeyword)}`);
      const result = await res.json();

      const newLogs = [
        `[START] Memulai algoritma Linear Search untuk kata kunci: '${searchKeyword}'...`,
        `[INFO] Scanning database baris-demi-baris (indeks ke-0 s.d. ${result.scanned} record)...`
      ];

      if (result.results.length === 0) {
        newLogs.push(`[FINISH] Linear Search selesai. 0 hasil cocok.`);
        setSearchResults([]);
      } else {
        result.matched_indices.forEach((idx: number) => {
          newLogs.push(`  -> Indeks ke-${idx} [ COCOK! ]`);
        });
        newLogs.push(`[FINISH] Linear Search selesai. Menemukan ${result.results.length} kecocokan.`);
        setSearchResults(result.results);
      }

      setSearchLogs(newLogs);
    } catch (e) {
      console.error(e);
      setSearchLogs(prev => [...prev, '[ERROR] Gagal melakukan request scan']);
    }
  };

  const verifikasiAdmin = async () => {
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPasswordInput })
      });

      if (res.ok) {
        setAdminAccess(true);
        tampilkanAlert('Berhasil masuk Pos Keamanan dengan aman!', 'success');
        setAdminSubTab('serah-terima');
      } else {
        alert('Sandi Pos Keamanan Salah! Akses Ditolak.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const submitKlaim = async () => {
    if (!klaimId || !klaimNim || !klaimPenerima) {
      alert('Semua kolom wajib diisi untuk keamanan arsip!');
      return;
    }

    try {
      const res = await fetch('/api/klaim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_barang: klaimId.trim().toUpperCase(),
          nim_penerima: klaimNim.trim(),
          penerima: klaimPenerima.trim()
        })
      });
      const result = await res.json();

      if (res.ok) {
        alert('SAH! Penyerahan barang berhasil tercatat di database.');
        setKlaimId('');
        setKlaimNim('');
        setKlaimPenerima('');
        muatStatistikDanInventaris();
        muatAuditLogs();
        setAdminSubTab('audit-logs');
      } else {
        alert(result.error || 'Terjadi kesalahan pemrosesan');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const muatAuditLogs = async () => {
    try {
      const logRes = await fetch('/api/audit-logs');
      const logText = await logRes.text();
      setRawLogs(logText || '[Logs Kosong]');
    } catch (e) {
      console.error(e);
    }
  };

  const gantiPasswordAdmin = async () => {
    if (!passLama || !passBaru || !passKonfirm) {
      alert('Sandi harus diisi lengkap.');
      return;
    }

    try {
      const res = await fetch('/api/ubah-passwd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pass_lama: passLama,
          pass_baru: passBaru,
          pass_konfirm: passKonfirm
        })
      });

      if (res.ok) {
        alert('Sandi Keamanan Berhasil Diganti!');
        setPassLama('');
        setPassBaru('');
        setPassKonfirm('');
      } else {
        const err = await res.json();
        alert(err.error);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(waModalText);
    alert('Teks WhatsApp Broadcast berhasil disalin ke clipboard!');
  };

  const kirimKeWhatsApp = () => {
    const text = encodeURIComponent(waModalText);
    let phone = waModalPhone.replace(/[^0-9]/g, '');
    if (phone.startsWith('0')) {
      phone = '62' + phone.substring(1);
    }
    const url = `https://api.whatsapp.com/send?text=${text}&phone=${phone}`;
    window.open(url, '_blank');
    setWaModalOpen(false);
  };

  return (
    <div id="container-root" className="bg-umb-bg text-gray-100 min-h-screen flex flex-col md:flex-row antialiased">
      
      {/* MOBILE HEADER */}
      <header className="flex md:hidden items-center justify-between bg-[#142421] border-b border-[#1b322d] px-5 py-3.5 sticky top-0 z-40 shadow-md">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-[#00875a] rounded-lg flex items-center justify-center shadow-md shadow-[#00875a]/20 border border-[#ffc72c]/20">
            <Shield className="w-4.5 h-4.5 text-[#ffc72c]" />
          </div>
          <div>
            <h1 className="text-white font-black text-xs tracking-wider">PORTAL KEAMANAN</h1>
            <p className="text-[8px] text-[#ffc72c] font-black uppercase tracking-widest mt-0.5">UMB Lost & Found</p>
          </div>
        </div>
        <div className="px-2.5 py-1 text-[9px] font-mono rounded-full border bg-[#0b1311] border-[#1b322d] text-[#ffc72c] uppercase font-bold tracking-wider">
          {activeTab === 'dashboard' && "Dashboard"}
          {activeTab === 'lapor-kehilangan' && "Lapor Hilang"}
          {activeTab === 'lapor-penemuan' && "Lapor Temu"}
          {activeTab === 'pencarian' && "Linear Scan"}
          {activeTab === 'pos-keamanan' && (adminAccess ? "Pos Admin" : "Akses Admin")}
        </div>
      </header>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="fixed bottom-0 left-0 right-0 bg-[#142421]/95 backdrop-blur-md border-t border-[#1b322d] py-2 px-1 flex justify-around items-center md:hidden z-45 shadow-[0_-8px_30px_rgba(0,0,0,0.6)]">
        <button
          onClick={() => { setActiveTab('dashboard'); muatStatistikDanInventaris(); }}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${activeTab === 'dashboard' ? 'text-[#ffc72c]' : 'text-gray-400 hover:text-white'}`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px] mt-1 font-bold">Dashboard</span>
        </button>
        
        <button
          onClick={() => setActiveTab('lapor-kehilangan')}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${activeTab === 'lapor-kehilangan' ? 'text-[#ffc72c]' : 'text-gray-400 hover:text-white'}`}
        >
          <PackageX className="w-5 h-5" />
          <span className="text-[10px] mt-1 font-bold">Hilang</span>
        </button>

        <button
          onClick={() => setActiveTab('lapor-penemuan')}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${activeTab === 'lapor-penemuan' ? 'text-[#ffc72c]' : 'text-gray-400 hover:text-white'}`}
        >
          <Handshake className="w-5 h-5" />
          <span className="text-[10px] mt-1 font-bold">Temu</span>
        </button>

        <button
          onClick={() => setActiveTab('pencarian')}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${activeTab === 'pencarian' ? 'text-[#ffc72c]' : 'text-gray-400 hover:text-white'}`}
        >
          <Search className="w-5 h-5" />
          <span className="text-[10px] mt-1 font-bold">Scan</span>
        </button>

        <button
          onClick={() => { setActiveTab('pos-keamanan'); if (adminAccess) muatAuditLogs(); }}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition-all ${activeTab === 'pos-keamanan' ? 'text-[#ffc72c]' : 'text-gray-400'}`}
        >
          <Lock className="w-5 h-5" />
          <span className="text-[10px] mt-1 font-bold">Admin</span>
        </button>
      </nav>

      {/* SIDEBAR */}
      <aside className="hidden md:flex w-full md:w-64 bg-[#142421] flex-col justify-between border-r border-[#1b322d] shrink-0 font-sans shadow-2xl">
        <div className="p-6">
          <div className="flex flex-col items-center mb-8 border-b border-[#1b322d] pb-6">
            <div className="w-16 h-16 bg-[#00875a] rounded-xl flex items-center justify-center mb-3 shadow-lg shadow-[#00875a]/20 border border-[#ffc72c]/30">
              <Shield className="w-10 h-10 text-[#ffc72c]" />
            </div>
            <h1 className="text-[#ffc72c] font-black text-lg text-center tracking-wider">PORTAL KEAMANAN</h1>
            <p className="text-[10px] text-gray-400 tracking-widest uppercase font-bold mt-1">UMB Lost & Found</p>
          </div>

          <nav className="space-y-1.5">
            <button 
              onClick={() => { setActiveTab('dashboard'); muatStatistikDanInventaris(); }} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left text-sm font-medium transition duration-200 ${activeTab === 'dashboard' ? 'bg-[#00875a] text-white shadow-md shadow-[#00875a]/10' : 'text-gray-300 hover:bg-[#1b322d] hover:text-white'}`}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0" />
              <span>Dashboard & Stats</span>
            </button>
            <button 
              onClick={() => setActiveTab('lapor-kehilangan')} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left text-sm font-medium transition duration-200 ${activeTab === 'lapor-kehilangan' ? 'bg-[#00875a] text-white' : 'text-gray-300 hover:bg-[#1b322d] hover:text-white'}`}
            >
              <PackageX className="w-5 h-5 shrink-0" />
              <span>Lapor Kehilangan</span>
            </button>
            <button 
              onClick={() => setActiveTab('lapor-penemuan')} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left text-sm font-medium transition duration-200 ${activeTab === 'lapor-penemuan' ? 'bg-[#00875a] text-white' : 'text-gray-300 hover:bg-[#1b322d] hover:text-white'}`}
            >
              <Handshake className="w-5 h-5 shrink-0" />
              <span>Lapor Penemuan</span>
            </button>
            <button 
              onClick={() => setActiveTab('pencarian')} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left text-sm font-medium transition duration-200 ${activeTab === 'pencarian' ? 'bg-[#00875a] text-white' : 'text-gray-300 hover:bg-[#1b322d] hover:text-white'}`}
            >
              <Search className="w-5 h-5 shrink-0" />
              <span>Pencarian (Linear)</span>
            </button>
            <button 
              onClick={() => { setActiveTab('pos-keamanan'); if (adminAccess) muatAuditLogs(); }} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left text-sm font-bold transition duration-200 ${activeTab === 'pos-keamanan' ? 'bg-[#00875a] text-white' : 'text-[#ffc72c] hover:bg-[#1b322d] hover:text-white border border-[#ffc72c]/10'}`}
            >
              <Lock className="w-5 h-5 shrink-0" />
              <span>Pos Keamanan Admin</span>
            </button>
          </nav>
        </div>

        <div className="p-6 border-t border-[#1b322d] bg-[#0d1a18]">
          <p className="text-[10px] text-center text-gray-500 font-semibold leading-relaxed">
            UNIT LAYANAN KEAMANAN UMB<br />
            <span className="text-[#ffc72c]">Web Interface Engine v2.1</span>
          </p>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-4 md:p-10 flex flex-col font-sans overflow-x-hidden pb-24 md:pb-10">
        
        {/* HEADER BRANDING BANNER */}
        <header className="bg-[#142421] border border-[#1b322d] rounded-2xl p-4 md:p-6 mb-6 md:mb-8 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-[11px] font-bold tracking-widest text-[#ffc72c] uppercase">UNIVERSITAS MAYASARI BAKTI</h2>
              <h3 className="text-lg md:text-2xl font-extrabold text-white mt-0.5">Sistem Pelacak Barang Hilang &amp; Ditemukan</h3>
            </div>
            <div className="flex items-center space-x-3 self-start md:self-auto bg-[#0b1311] border border-[#1b322d] px-4 py-1.5 rounded-xl">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-xs font-mono text-gray-400">Preview Engine: Active</span>
            </div>
          </div>
        </header>

        {/* Global Live Notifications Alert */}
        <AnimatePresence>
          {alertMsg && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`mb-6 flex items-center space-x-3 border px-6 py-4 rounded-xl ${alertMsg.type === 'success' ? 'bg-emerald-950/40 border-emerald-500/20 text-emerald-300' : 'bg-red-950/40 border-red-500/20 text-red-300'}`}
            >
              {alertMsg.type === 'success' ? <CheckCircle className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
              <p className="text-sm font-medium">{alertMsg.message}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TAB 1: DASHBOARD STATS */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8 flex-1 flex flex-col">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Card Total */}
              <div className="bg-[#142421] border border-[#1b322d] rounded-2xl p-6 shadow-xl flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400 font-medium">Total Inventaris</p>
                  <h4 className="text-3xl font-extrabold text-white mt-1">{statistik.total}</h4>
                </div>
                <div className="p-3 bg-[#00875a]/10 rounded-xl border border-[#00875a]/20">
                  <Folder className="w-8 h-8 text-[#00875a]" />
                </div>
              </div>

              {/* Card Belum Diambil */}
              <div className="bg-red-950/20 border border-red-900/30 rounded-2xl p-6 shadow-xl flex items-center justify-between">
                <div>
                  <p className="text-sm text-red-300 font-medium">🔴 Belum Diambil</p>
                  <h4 className="text-3xl font-extrabold text-red-400 mt-1">{statistik.belum}</h4>
                </div>
                <div className="p-3 bg-red-950/40 rounded-xl border border-red-800/30">
                  <AlertCircle className="w-8 h-8 text-red-400" />
                </div>
              </div>

              {/* Card Sudah Diambil */}
              <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-2xl p-6 shadow-xl flex items-center justify-between">
                <div>
                  <p className="text-sm text-emerald-300 font-medium">🟢 Sudah Diserahkan</p>
                  <h4 className="text-3xl font-extrabold text-emerald-400 mt-1">{statistik.selesai}</h4>
                </div>
                <div className="p-3 bg-emerald-950/40 rounded-xl border border-emerald-800/30">
                  <CheckCircle className="w-8 h-8 text-emerald-400" />
                </div>
              </div>
            </div>

            {/* TABEL INVENTARIS */}
            <div className="bg-[#142421] border border-[#1b322d] rounded-2xl shadow-xl overflow-hidden flex flex-col flex-1">
              <div className="p-6 border-b border-[#1b322d] flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0d1a18]">
                <div className="flex items-center space-x-3">
                  <List className="w-5 h-5 text-[#ffc72c]" />
                  <h4 className="font-extrabold text-lg text-white">Daftar Inventaris Aktif UMB</h4>
                </div>
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => muatStatistikDanInventaris('id_barang')} 
                    className="px-3.5 py-2 bg-[#1b322d] hover:bg-[#00875a] text-xs font-semibold rounded-lg text-white transition duration-200"
                  >
                    Urutkan ID
                  </button>
                  <button 
                    onClick={() => muatStatistikDanInventaris('tanggal')} 
                    className="px-3.5 py-2 bg-[#1b322d] hover:bg-[#00875a] text-xs font-semibold rounded-lg text-white transition duration-200"
                  >
                    Urutkan Tanggal (Terbaru)
                  </button>
                </div>
              </div>

              {/* DESKTOP VIEW - TABLE */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#1b322d] text-[#ffc72c] font-bold text-xs uppercase bg-black/25">
                      <th className="p-4">ID</th>
                      <th className="p-4">Nama Barang</th>
                      <th className="p-4">Kategori</th>
                      <th className="p-4">Jenis</th>
                      <th className="p-4">Detail Lokasi</th>
                      <th className="p-4">Tanggal Lapor</th>
                      <th className="p-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1b322d]/40">
                    {inventaris.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-gray-500">
                          Database kosong. Belum ada laporan terdaftar.
                        </td>
                      </tr>
                    ) : (
                      inventaris.map((item, index) => {
                        const isClaimed = item.status === 'Sudah Diambil';
                        const isMatched = item.status === 'Ditemukan/Matched';
                        return (
                          <tr key={item.id_barang || index} className="hover:bg-black/10 transition border-b border-[#1b322d]/40">
                            <td className="p-4 font-mono font-bold text-[#ffc72c]">{item.id_barang}</td>
                            <td className="p-4 font-semibold text-white">{item.nama_barang}</td>
                            <td className="p-4 text-gray-300">{item.kategori}</td>
                            <td className="p-4 text-xs font-bold">
                              <span className={item.jenis_laporan === 'Kehilangan' ? 'text-sky-400' : 'text-emerald-400'}>
                                {item.jenis_laporan}
                              </span>
                            </td>
                            <td className="p-4 text-gray-300 text-sm">{item.lokasi_ditemukan_atau_hilang}</td>
                            <td className="p-4 font-mono text-xs text-gray-400">{item.tanggal}</td>
                            <td className="p-4 text-xs">
                              <span className={`px-2.5 py-1 rounded-full border ${isClaimed ? 'text-emerald-400 bg-emerald-950/20 border-emerald-900/30' : isMatched ? 'text-yellow-400 bg-yellow-950/20 border-yellow-900/30' : 'text-red-400 bg-red-950/20 border-red-900/30'}`}>
                                {isClaimed ? '🟢 Sudah Diambil' : isMatched ? '🟡 Ditemukan/Matched' : '🔴 Belum Diambil'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* MOBILE VIEW - CARDS */}
              <div className="block md:hidden divide-y divide-[#1b322d]/40">
                {inventaris.length === 0 ? (
                  <p className="p-8 text-center text-gray-500 text-sm">
                    Database kosong. Belum ada laporan terdaftar.
                  </p>
                ) : (
                  inventaris.map((item, index) => {
                    const isClaimed = item.status === 'Sudah Diambil';
                    const isMatched = item.status === 'Ditemukan/Matched';
                    return (
                      <div key={item.id_barang || index} className="p-4 space-y-3 bg-[#11201d]/10 hover:bg-[#11201d]/30 transition">
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-mono font-extrabold text-xs text-[#ffc72c] bg-[#1a2e2a] px-2.5 py-0.5 rounded border border-[#ffc72c]/20">
                            {item.id_barang}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isClaimed ? 'text-emerald-400 bg-emerald-950/40 border-emerald-900/30' : isMatched ? 'text-yellow-400 bg-yellow-950/40 border-yellow-900/30' : 'text-red-400 bg-red-950/40 border-red-900/30'}`}>
                            {isClaimed ? '🟢 Diambil' : isMatched ? '🟡 Matched' : '🔴 Belum Diambil'}
                          </span>
                        </div>
                        
                        <div>
                          <p className="text-white font-extrabold text-sm">{item.nama_barang}</p>
                          <div className="flex flex-wrap gap-2 mt-1.5">
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider bg-black/20 px-2 py-0.5 rounded-md border border-[#1b322d]/40">
                              {item.kategori}
                            </span>
                            <span className={`text-[10px] font-bold uppercase tracking-wider bg-black/20 px-2 py-0.5 rounded-md border border-[#1b322d]/40 ${item.jenis_laporan === 'Kehilangan' ? 'text-sky-400' : 'text-emerald-400'}`}>
                              Laporan: {item.jenis_laporan}
                            </span>
                          </div>
                        </div>

                        <div className="bg-black/20 p-2.5 rounded-lg border border-[#1b322d]/40 text-xs text-gray-300 space-y-1 font-medium">
                          <div className="flex">
                            <span className="text-gray-500 w-16 shrink-0 font-bold">Lokasi:</span>
                            <span>{item.lokasi_ditemukan_atau_hilang}</span>
                          </div>
                          <div className="flex">
                            <span className="text-gray-500 w-16 shrink-0 font-bold">Tanggal:</span>
                            <span className="font-mono text-gray-400">{item.tanggal}</span>
                          </div>
                          <div className="flex">
                            <span className="text-gray-500 w-16 shrink-0 font-bold">Lapor:</span>
                            <span>{item.nama_pelapor} {item.kontak && `(${item.kontak})`}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LAPOR KEHILANGAN */}
        {activeTab === 'lapor-kehilangan' && (
          <div className="max-w-2xl mx-auto bg-[#142421] border border-[#1b322d] rounded-2xl p-8 shadow-xl w-full">
            <div className="flex items-center space-x-3 mb-6 border-b border-[#1b322d] pb-4">
              <PackageX className="w-6 h-6 text-red-400" />
              <h4 className="font-extrabold text-xl text-white">Formulir Laporan Kehilangan Barang</h4>
            </div>
            
            <form onSubmit={(e) => submitLaporan(e, 'Kehilangan')}>
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Nama Barang Hilang</label>
                  <input 
                    type="text" 
                    value={lostNama} 
                    onChange={e => setLostNama(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Contoh: Kunci Motor Honda, Laptop Asus Slate" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Kategori Barang</label>
                  <select 
                    value={lostKategori} 
                    onChange={e => setLostKategori(e.target.value)} 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white"
                  >
                    <option value="Elektronik">Elektronik</option>
                    <option value="Dokumen">Dokumen</option>
                    <option value="Fasilitas/Pribadi">Fasilitas/Pribadi/Lain-lain</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Estimasi Lokasi Hilang</label>
                  <input 
                    type="text" 
                    value={lostLokasi} 
                    onChange={e => setLostLokasi(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Contoh: Area Parkir Fakultas Teknik, Masjid Kampus" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Nama Lengkap Pemilik (Pelapor)</label>
                  <input 
                    type="text" 
                    value={lostPelapor} 
                    onChange={e => setLostPelapor(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Nama Anda..." 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">No WA Aktif Koordinasi</label>
                  <input 
                    type="text" 
                    value={lostKontak} 
                    onChange={e => setLostKontak(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Contoh: 0812XXXXXXXX" 
                  />
                </div>
                <button 
                  type="submit" 
                  className="w-full py-4 bg-[#ffc72c] hover:bg-[#e0af26] text-[#0b1311] font-extrabold rounded-xl transition duration-200 shadow-lg flex items-center justify-center space-x-2"
                >
                  <ShieldCheckIcon className="w-5 h-5" />
                  <span>Terbitkan Laporan Kehilangan</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: LAPOR PENEUAN */}
        {activeTab === 'lapor-penemuan' && (
          <div className="max-w-2xl mx-auto bg-[#142421] border border-[#1b322d] rounded-2xl p-8 shadow-xl w-full">
            <div className="flex items-center space-x-3 mb-6 border-b border-[#1b322d] pb-4">
              <Handshake className="w-6 h-6 text-emerald-400" />
              <h4 className="font-extrabold text-xl text-white">Formulir Laporan Penemuan Barang</h4>
            </div>
            
            <form onSubmit={(e) => submitLaporan(e, 'Penemuan')}>
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Nama Barang Ditemukan</label>
                  <input 
                    type="text" 
                    value={findNama} 
                    onChange={e => setFindNama(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Contoh: Dompet Hitam Kulit, Kunci Kos" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Kategori Barang</label>
                  <select 
                    value={findKategori} 
                    onChange={e => setFindKategori(e.target.value)} 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white"
                  >
                    <option value="Elektronik">Elektronik</option>
                    <option value="Dokumen">Dokumen</option>
                    <option value="Fasilitas/Pribadi">Fasilitas/Pribadi/Lain-lain</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Lokasi Penemuan</label>
                  <input 
                    type="text" 
                    value={findLokasi} 
                    onChange={e => setFindLokasi(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Contoh: Meja Perpustakaan Lt. 2, Kantin Utama" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Nama Lengkap Penemu (Pelapor)</label>
                  <input 
                    type="text" 
                    value={findPelapor} 
                    onChange={e => setFindPelapor(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Nama Anda..." 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">No WA Aktif Koordinasi</label>
                  <input 
                    type="text" 
                    value={findKontak} 
                    onChange={e => setFindKontak(e.target.value)} 
                    required 
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                    placeholder="Contoh: 0812XXXXXXXX" 
                  />
                </div>
                <button 
                  type="submit" 
                  className="w-full py-4 bg-[#00875a] hover:bg-[#006c47] text-white font-extrabold rounded-xl transition duration-200 shadow-lg flex items-center justify-center space-x-2"
                >
                  <ShieldCheckIcon className="w-5 h-5" />
                  <span>Terbitkan Laporan Penemuan</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 4: PENCARIAN (LINEAR SEARCH) */}
        {activeTab === 'pencarian' && (
          <div className="space-y-6 flex-1 flex flex-col">
            <div className="bg-[#142421] border border-[#1b322d] rounded-2xl p-6 shadow-xl">
              <div className="flex items-center space-x-3 mb-4">
                <Search className="w-5 h-5 text-[#ffc72c]" />
                <h4 className="font-extrabold text-lg text-white">Trans-Scanning Algoritma Linear Search</h4>
              </div>
              <div className="flex flex-col md:flex-row gap-3">
                <input 
                  type="text" 
                  value={searchKeyword} 
                  onChange={e => setSearchKeyword(e.target.value)} 
                  onKeyDown={e => e.key === 'Enter' && eksekusiSearch()}
                  className="flex-1 bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                  placeholder="Cari nama barang, kategori, lokasi, atau ID..." 
                />
                <button 
                  onClick={eksekusiSearch} 
                  className="px-6 py-3 bg-[#ffc72c] hover:bg-[#e0af26] text-[#0b1311] font-bold rounded-xl transition duration-200 flex items-center justify-center space-x-2"
                >
                  <Compass className="w-5 h-5" />
                  <span>Eksekusi Scan</span>
                </button>
              </div>
            </div>

            {/* Run-time Log Terminal */}
            <div className="bg-black border border-zinc-800 rounded-2xl p-5 shadow-2xl">
              <p className="text-[10px] font-bold text-zinc-500 mb-2 font-mono uppercase tracking-wider">🖥️ Log Algoritma Sandi-Sistem (Run-time scanning):</p>
              <div className="font-mono text-xs text-green-400 space-y-1 h-36 overflow-y-auto bg-black/60 p-4 rounded-xl border border-zinc-900 leading-relaxed">
                {searchLogs.map((log, i) => (
                  <div key={i}>{log}</div>
                ))}
              </div>
            </div>

            {/* Search Results Table */}
            <div className="bg-[#142421] border border-[#1b322d] rounded-2xl shadow-xl overflow-hidden flex-1 flex flex-col">
              <div className="p-5 border-b border-[#1b322d] bg-[#0d1a18]">
                <h5 className="font-extrabold text-sm text-white flex items-center space-x-2">
                  <i className="w-4 h-4 text-[#ffc72c]"><Target className="w-4 h-4" /></i>
                  <span>Hasil Linear Scan</span>
                </h5>
              </div>
              {/* DESKTOP VIEW - TABLE */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#1b322d] text-[#ffc72c] font-bold text-xs uppercase bg-black/25">
                      <th className="p-4">ID</th>
                      <th className="p-4">Nama Barang</th>
                      <th className="p-4">Kategori</th>
                      <th className="p-4">Jenis</th>
                      <th className="p-4">Detail Lokasi</th>
                      <th className="p-4">Tanggal Lapor</th>
                      <th className="p-4">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResults.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-gray-500">
                          Gunakan scan di atas untuk melacak barang.
                        </td>
                      </tr>
                    ) : (
                      searchResults.map((x, idx) => {
                        const isClaimed = x.status === 'Sudah Diambil';
                        const isMatched = x.status === 'Ditemukan/Matched';
                        return (
                          <tr key={x.id_barang || idx} className="hover:bg-black/10 transition border-b border-[#1b322d]/40">
                            <td className="p-4 font-mono font-bold text-[#ffc72c]">{x.id_barang}</td>
                            <td className="p-4 font-semibold text-white">{x.nama_barang}</td>
                            <td className="p-4 text-gray-300">{x.kategori}</td>
                            <td className="p-4 text-xs font-bold">
                              <span className={x.jenis_laporan === 'Kehilangan' ? 'text-sky-400' : 'text-emerald-400'}>
                                {x.jenis_laporan}
                              </span>
                            </td>
                            <td className="p-4 text-gray-300 text-sm">{x.lokasi_ditemukan_atau_hilang}</td>
                            <td className="p-4 font-mono text-xs text-gray-400">{x.tanggal}</td>
                            <td className="p-4 text-xs">
                              <span className={`px-2.5 py-1 rounded-full border ${isClaimed ? 'text-emerald-400 bg-emerald-950/20 border-emerald-900/30' : isMatched ? 'text-yellow-400 bg-yellow-950/20 border-yellow-900/30' : 'text-red-400 bg-red-950/20 border-red-900/30'}`}>
                                {isClaimed ? '🟢 Sudah Diambil' : isMatched ? '🟡 Ditemukan/Matched' : '🔴 Belum Diambil'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* MOBILE VIEW - CARDS */}
              <div className="block md:hidden divide-y divide-[#1b322d]/40">
                {searchResults.length === 0 ? (
                  <p className="p-8 text-center text-gray-500 text-sm">
                    Gunakan scan di atas untuk melacak barang.
                  </p>
                ) : (
                  searchResults.map((x, idx) => {
                    const isClaimed = x.status === 'Sudah Diambil';
                    const isMatched = x.status === 'Ditemukan/Matched';
                    return (
                      <div key={x.id_barang || idx} className="p-4 space-y-3 bg-[#11201d]/10 hover:bg-[#11201d]/30 transition">
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-mono font-extrabold text-xs text-[#ffc72c] bg-[#1a2e2a] px-2.5 py-0.5 rounded border border-[#ffc72c]/20">
                            {x.id_barang}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isClaimed ? 'text-emerald-400 bg-emerald-950/40 border-emerald-900/30' : isMatched ? 'text-yellow-400 bg-yellow-950/40 border-yellow-900/30' : 'text-red-400 bg-red-950/40 border-red-900/30'}`}>
                            {isClaimed ? '🟢 Diambil' : isMatched ? '🟡 Matched' : '🔴 Belum Diambil'}
                          </span>
                        </div>
                        
                        <div>
                          <p className="text-white font-extrabold text-sm">{x.nama_barang}</p>
                          <div className="flex flex-wrap gap-2 mt-1.5">
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider bg-black/20 px-2 py-0.5 rounded-md border border-[#1b322d]/40">
                              {x.kategori}
                            </span>
                            <span className={`text-[10px] font-bold uppercase tracking-wider bg-black/20 px-2 py-0.5 rounded-md border border-[#1b322d]/40 ${x.jenis_laporan === 'Kehilangan' ? 'text-sky-400' : 'text-emerald-400'}`}>
                              Laporan: {x.jenis_laporan}
                            </span>
                          </div>
                        </div>

                        <div className="bg-black/20 p-2.5 rounded-lg border border-[#1b322d]/40 text-xs text-gray-300 space-y-1 font-medium">
                          <div className="flex">
                            <span className="text-gray-500 w-16 shrink-0 font-bold">Lokasi:</span>
                            <span>{x.lokasi_ditemukan_atau_hilang}</span>
                          </div>
                          <div className="flex">
                            <span className="text-gray-500 w-16 shrink-0 font-bold">Tanggal:</span>
                            <span className="font-mono text-gray-400">{x.tanggal}</span>
                          </div>
                          <div className="flex">
                            <span className="text-gray-500 w-16 shrink-0 font-bold">Pelapor:</span>
                            <span>{x.nama_pelapor} {x.kontak && `(${x.kontak})`}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: POS ADMIN */}
        {activeTab === 'pos-keamanan' && (
          <div className="w-full flex-1 flex flex-col">
            {!adminAccess ? (
              <div className="bg-[#142421] border border-[#1b322d] rounded-2xl p-8 shadow-2xl text-center max-w-sm mx-auto w-full my-auto">
                <div className="w-16 h-16 bg-red-950/40 border border-red-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <Lock className="w-8 h-8 text-[#ffc72c]" />
                </div>
                <h4 className="font-extrabold text-lg text-white mb-2">Verifikasi Keamanan Pos Satpam</h4>
                <p className="text-xs text-gray-400 mb-6">Akses khusus petugas dan administrator Unit Layanan Keamanan UMB.</p>
                <div className="space-y-4">
                  <input 
                    type="password" 
                    value={adminPasswordInput} 
                    onChange={e => setAdminPasswordInput(e.target.value)} 
                    onKeyDown={e => e.key === 'Enter' && verifikasiAdmin()}
                    className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white text-center" 
                    placeholder="Kata Sandi Pos Keamanan..." 
                  />
                  <button 
                    onClick={verifikasiAdmin} 
                    className="w-full py-3 bg-[#ffc72c] hover:bg-[#e0af26] text-[#0b1311] font-extrabold rounded-xl transition duration-200"
                  >
                    Masuk Pos Admin
                  </button>
                  <p className="text-[10px] text-zinc-500 mt-2">
                    Hint: default password is <code className="bg-[#1b322d] px-1 rounded text-red-400 font-mono">admin123</code>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-8 flex-1 flex flex-col">
                
                {/* Admin Sub Navigation */}
                <div className="flex space-x-2 border-b border-[#1b322d] pb-px overflow-x-auto whitespace-nowrap scrollbar-none">
                  <button 
                    onClick={() => setAdminSubTab('serah-terima')} 
                    className={`shrink-0 px-5 py-3 border-b-2 font-bold text-sm transition ${adminSubTab === 'serah-terima' ? 'border-[#ffc72c] text-white' : 'border-transparent text-gray-400 hover:text-white'}`}
                  >
                    🤝 Formulir Serah Terima
                  </button>
                  <button 
                    onClick={() => { setAdminSubTab('audit-logs'); muatAuditLogs(); }} 
                    className={`shrink-0 px-5 py-3 border-b-2 font-bold text-sm transition ${adminSubTab === 'audit-logs' ? 'border-[#ffc72c] text-white' : 'border-transparent text-gray-400 hover:text-white'}`}
                  >
                    📜 Riwayat Serah Terima & Log
                  </button>
                  <button 
                    onClick={() => setAdminSubTab('ubah-password')} 
                    className={`shrink-0 px-5 py-3 border-b-2 font-bold text-sm transition ${adminSubTab === 'ubah-password' ? 'border-[#ffc72c] text-white' : 'border-transparent text-gray-400 hover:text-white'}`}
                  >
                    ⚙️ Pengaturan Sandi
                  </button>
                </div>

                {/* SUBTAB 1: FORM SERAH TERIMA */}
                {adminSubTab === 'serah-terima' && (
                  <div className="bg-[#142421] border border-[#1b322d] rounded-2xl p-8 shadow-xl max-w-xl mx-auto w-full my-auto">
                    <h5 className="font-extrabold text-lg text-white mb-6 border-b border-[#1b322d] pb-3 flex items-center space-x-2">
                      <ShieldAlert className="w-5 h-5 text-[#ffc72c]" />
                      <span>Proses Verifikasi Klaim Barang Hilang</span>
                    </h5>
                    <div className="space-y-5">
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">ID Laporan Barang</label>
                        <input 
                          type="text" 
                          value={klaimId} 
                          onChange={e => setKlaimId(e.target.value)} 
                          required 
                          className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white font-mono uppercase" 
                          placeholder="Contoh: UMB-001" 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">NIM Pengambil (9 Digit)</label>
                        <input 
                          type="text" 
                          value={klaimNim} 
                          onChange={e => setKlaimNim(e.target.value)} 
                          required 
                          className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                          placeholder="Masukkan NIM Mahasiswa..." 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Nama Lengkap Pengambil</label>
                        <input 
                          type="text" 
                          value={klaimPenerima} 
                          onChange={e => setKlaimPenerima(e.target.value)} 
                          required 
                          className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                          placeholder="Sesuai kartu KTM/KTP..." 
                        />
                      </div>
                      <button 
                        onClick={submitKlaim} 
                        className="w-full py-4 bg-[#00875a] hover:bg-[#006c47] text-white font-extrabold rounded-xl transition duration-200 flex items-center justify-center space-x-2 shadow-lg"
                      >
                        <Truck className="w-5 h-5" />
                        <span>Verifikasi &amp; Serahkan Barang secara Sah</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* SUBTAB 2: LOGS AUDIT */}
                {adminSubTab === 'audit-logs' && (
                  <div className="space-y-6 flex-1 flex flex-col">
                    <div className="bg-[#142421] border border-[#1b322d] rounded-2xl shadow-xl overflow-hidden">
                      <div className="p-5 border-b border-[#1b322d] bg-[#0d1a18] flex items-center space-x-2">
                        <Newspaper className="w-5 h-5 text-[#ffc72c]" />
                        <h5 className="font-extrabold text-sm text-white">Catatan Log Aktivitas Satpam &amp; Serah Terima</h5>
                      </div>
                      
                      <div className="p-6">
                        <div className="bg-black/40 border border-zinc-800 p-4 rounded-xl mb-6">
                          <h6 className="text-xs font-bold text-[#ffc72c] uppercase mb-2">Riwayat Log Keamanan (System Audit Log)</h6>
                          <pre className="font-mono text-xs text-zinc-300 h-48 overflow-y-auto p-4 bg-black/60 border border-zinc-900 rounded-lg whitespace-pre-wrap leading-relaxed">
                            {rawLogs}
                          </pre>
                        </div>

                        <div>
                          <h6 className="text-xs font-bold text-[#ffc72c] uppercase mb-3">Tabel Inventaris Yang Sudah Diserahkan</h6>
                          
                          {/* DESKTOP VIEW - TABLE */}
                          <div className="hidden md:block overflow-x-auto border border-[#1b322d]/60 rounded-xl">
                            <table className="w-full text-left text-sm border-collapse">
                              <thead>
                                <tr className="border-b border-[#1b322d] text-[#ffc72c] font-bold text-xs uppercase bg-[#0d1a18]">
                                  <th className="p-4">ID</th>
                                  <th className="p-4">Nama Barang</th>
                                  <th className="p-4">Penerima (NIM)</th>
                                  <th className="p-4">Tanggal Serah Terima</th>
                                  <th className="p-4">Pelapor Awal</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#1b322d]/20 bg-black/10">
                                {inventaris.filter(x => x.status === 'Sudah Diambil').length === 0 ? (
                                  <tr>
                                    <td colSpan={5} className="p-4 text-center text-gray-500 text-xs">
                                      Belum ada riwayat penyerahan barang secara sah.
                                    </td>
                                  </tr>
                                ) : (
                                  inventaris.filter(x => x.status === 'Sudah Diambil').map((c, i) => (
                                    <tr key={c.id_barang || i} className="hover:bg-zinc-900 border-b border-[#1b322d]/25 transition">
                                      <td className="p-4 font-mono font-bold text-[#ffc72c] text-xs">{c.id_barang}</td>
                                      <td className="p-4 text-white font-semibold text-xs">{c.nama_barang}</td>
                                      <td className="p-4 text-xs font-semibold text-emerald-400">{c.penerima} ({c.nim_penerima})</td>
                                      <td className="p-4 font-mono text-[11px] text-gray-400">{c.tanggal_ambil || 'N/A'}</td>
                                      <td className="p-4 text-xs text-gray-400">{c.nama_pelapor} ({c.kontak})</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>

                          {/* MOBILE VIEW - CARDS */}
                          <div className="block md:hidden border border-[#1b322d]/60 rounded-xl divide-y divide-[#1b322d]/20 overflow-hidden bg-[#142421]/40">
                            {inventaris.filter(x => x.status === 'Sudah Diambil').length === 0 ? (
                              <p className="p-4 text-center text-gray-500 text-xs">
                                Belum ada riwayat penyerahan barang secara sah.
                              </p>
                            ) : (
                              inventaris.filter(x => x.status === 'Sudah Diambil').map((c, i) => (
                                <div key={c.id_barang || i} className="p-4 space-y-2 text-xs">
                                  <div className="flex justify-between items-center bg-[#0d1a18]/40 -mx-4 -mt-4 p-3 border-b border-[#1b322d]/20">
                                    <span className="font-mono font-extrabold text-[#ffc72c]">{c.id_barang}</span>
                                    <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-900/30">Diserahkan</span>
                                  </div>
                                  <div className="pt-2">
                                    <p className="text-white font-extrabold text-xs">{c.nama_barang}</p>
                                  </div>
                                  <div className="bg-black/20 p-2.5 rounded-lg border border-[#1b322d]/40 text-xs text-gray-300 space-y-1 mt-1 font-medium">
                                    <div className="flex">
                                      <span className="text-gray-500 w-24 shrink-0 font-bold">Penerima:</span>
                                      <span className="text-emerald-400">{c.penerima} ({c.nim_penerima})</span>
                                    </div>
                                    <div className="flex">
                                      <span className="text-gray-500 w-24 shrink-0 font-bold">Tgl Ambil:</span>
                                      <span className="font-mono text-gray-400">{c.tanggal_ambil || 'N/A'}</span>
                                    </div>
                                    <div className="flex">
                                      <span className="text-gray-500 w-24 shrink-0 font-bold">Pelapor Awal:</span>
                                      <span>{c.nama_pelapor} {c.kontak && `(${c.kontak})`}</span>
                                    </div>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SUBTAB 3: PASSWORD SETTINGS */}
                {adminSubTab === 'ubah-password' && (
                  <div className="bg-[#142421] border border-[#1b322d] rounded-2xl p-8 shadow-xl max-w-sm mx-auto w-full my-auto">
                    <h5 className="font-extrabold text-[#ffc72c] text-center mb-6 flex items-center justify-center space-x-2">
                      <KeyRound className="w-5 h-5" />
                      <span>Ganti Sandi Pos Keamanan</span>
                    </h5>
                    
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Kata Sandi Lama</label>
                        <input 
                          type="password" 
                          value={passLama} 
                          onChange={e => setPassLama(e.target.value)} 
                          className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                          placeholder="Masukkan sandi lama..." 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Kata Sandi Baru</label>
                        <input 
                          type="password" 
                          value={passBaru} 
                          onChange={e => setPassBaru(e.target.value)} 
                          className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                          placeholder="Minimal 4 karakter..." 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Ketik Ulang Sandi Baru</label>
                        <input 
                          type="password" 
                          value={passKonfirm} 
                          onChange={e => setPassKonfirm(e.target.value)} 
                          className="w-full bg-[#0b1311] border border-[#1b322d] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#ffc72c] text-white" 
                          placeholder="Ketik ulang sandi baru..." 
                        />
                      </div>
                      <button 
                        onClick={gantiPasswordAdmin} 
                        className="w-full py-3 bg-red-800 hover:bg-red-700 text-white font-extrabold rounded-xl transition duration-200 flex items-center justify-center space-x-2 mt-4 shadow-lg"
                      >
                        <Folder className="w-4 h-4" />
                        <span>Simpan Sandi Baru</span>
                      </button>
                    </div>
                  </div>
                )}

              </div>
            )}
          </div>
        )}

      </main>

      {/* WHATSAPP TEMPLATE ENGINE OVERLAY MODAL */}
      <AnimatePresence>
        {waModalOpen && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#12201d] border border-[#1b322d] shadow-2xl rounded-3xl max-w-xl w-full overflow-hidden flex flex-col p-6"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#1b322d] mb-4">
                <h4 className="text-[#ffc72c] text-md font-extrabold flex items-center space-x-2">
                  <Megaphone className="w-5 h-5 text-[#ffc72c]" />
                  <span>BROADCAST WHATSAPP DISIAPKAN!</span>
                </h4>
                <button onClick={() => setWaModalOpen(false)} className="text-zinc-400 hover:text-white p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <p className="text-xs text-gray-400 mb-3">
                Teks broadcast kampanye formal berhasil di-generate secara murni di server. Silakan salin atau bagikan ke Grup Civitas Akademika UMB.
              </p>
              
              <textarea 
                value={waModalText} 
                onChange={e => setWaModalText(e.target.value)}
                className="w-full bg-black/60 border border-[#1b322d] rounded-xl p-4 text-xs font-mono text-zinc-300 h-64 focus:outline-none text-left leading-relaxed resize-none"
              />

              <div className="flex gap-3 mt-5">
                <button 
                  onClick={copyToClipboard} 
                  className="flex-1 py-3 bg-[#1e293b] hover:bg-zinc-700 text-white font-bold rounded-xl transition duration-200 flex items-center justify-center space-x-2 text-sm"
                >
                  <Copy className="w-4 h-4" />
                  <span>Salin Teks</span>
                </button>
                <button 
                  onClick={kirimKeWhatsApp} 
                  className="flex-1 py-3 bg-[#10b981] hover:bg-emerald-600 text-white font-bold rounded-xl transition duration-200 flex items-center justify-center space-x-2 text-sm shadow-lg"
                >
                  <Phone className="w-4 h-4" />
                  <span>Bagikan WA</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

// Custom simple icon component fallbacks to guarantee flawless rendering
function ShieldCheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 9.7a1 1 0 0 1-.68 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 .76-.97l8-2a1 1 0 0 1 .48 0l8 2a1 1 0 0 1 .76.97z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
