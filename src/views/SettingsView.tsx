import { useRef, useState, type FC } from 'react';
import {
  Download,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Upload,
} from 'lucide-react';
import type { BackupPayload, MotifPattern, PaperWidth, StoreSettings } from '../types/pos';
import { downloadJson, getLocalDateKey } from '../lib/format';
import { exportFullBackup } from '../lib/db';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ConfirmModal } from '../components/ConfirmModal';

interface SettingsViewProps {
  settings: StoreSettings;
  onSaveSettings: (next: StoreSettings) => Promise<void>;
  onRestoreBackup: (payload: BackupPayload) => Promise<void>;
  onResetSeed: () => Promise<void>;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const MOTIF_OPTIONS: Array<{ id: MotifPattern; label: string; desc: string }> = [
  { id: 'kawung', label: 'Kawung', desc: 'Elips geometris simetris' },
  { id: 'parang', label: 'Parang', desc: 'Gelombang diagonal halus' },
  { id: 'anyaman', label: 'Anyaman', desc: 'Belah ketupat tenun' },
  { id: 'megamendung', label: 'Mega Mendung', desc: 'Lengkungan awan tenang' },
  { id: 'polos', label: 'Polos', desc: 'Kanvas bersih tanpa motif' },
];

export const SettingsView: FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onRestoreBackup,
  onResetSeed,
  onNotify,
}) => {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: StoreSettings = {
      ...draft,
      storeName: draft.storeName.trim() || 'Kedai Nusantara',
      cashierName: draft.cashierName.trim() || 'Kasir Utama',
      taxRate: Math.min(30, Math.max(0, Number(draft.taxRate) || 0)),
    };
    await onSaveSettings(cleaned);
    setDraft(cleaned);
    onNotify('Pengaturan toko disimpan.', 'success');
  };

  const handleImmediateUpdate = async (partial: Partial<StoreSettings>) => {
    const next = { ...draft, ...partial };
    setDraft(next);
    await onSaveSettings(next);
  };

  const handleExportBackup = async () => {
    try {
      const payload = await exportFullBackup();
      downloadJson(`cadangan-kasir-umkm-${getLocalDateKey()}.json`, payload);
      onNotify('Berkas cadangan JSON berhasil diunduh.', 'success');
    } catch {
      onNotify('Gagal membuat cadangan data.', 'error');
    }
  };

  const handlePickBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (parsed?.app !== 'kasir-umkm-pos' || !Array.isArray(parsed.products)) {
        onNotify('Berkas bukan cadangan Kasir UMKM yang valid.', 'error');
        return;
      }
      setPendingBackup(parsed);
    } catch {
      onNotify('Gagal membaca berkas JSON cadangan.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--neu-text)]">
          Pengaturan Toko & Aplikasi
        </h1>
        <p className="text-sm text-[var(--neu-text-muted)] mt-0.5">
          Sesuaikan profil struk, pajak, tampilan neomorfik, motif latar, dan cadangan data offline.
        </p>
      </div>

      {/* Store Profile & Receipt Settings */}
      <form onSubmit={handleSaveProfile} className="neu-raised rounded-3xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 border-b neu-divider pb-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--neu-text)]">
              Profil Usaha & Struk
            </h2>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Ditampilkan pada bagian atas dan bawah struk cetak thermal.
            </p>
          </div>
          <button
            type="submit"
            className="neu-btn-accent h-10 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
              Nama Toko / Usaha
            </label>
            <input
              type="text"
              value={draft.storeName}
              onChange={(e) => setDraft({ ...draft, storeName: e.target.value })}
              className="neu-input w-full h-11 px-3.5 rounded-xl text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
              Nama Kasir Aktif
            </label>
            <input
              type="text"
              value={draft.cashierName}
              onChange={(e) => setDraft({ ...draft, cashierName: e.target.value })}
              className="neu-input w-full h-11 px-3.5 rounded-xl text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
              Alamat Toko
            </label>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
              className="neu-input w-full h-11 px-3.5 rounded-xl text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="text"
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              className="neu-input w-full h-11 px-3.5 rounded-xl text-sm font-mono-num"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--neu-text-secondary)]">
            Pesan Kaki Struk
          </label>
          <input
            type="text"
            value={draft.receiptFooter}
            onChange={(e) => setDraft({ ...draft, receiptFooter: e.target.value })}
            className="neu-input w-full h-11 px-3.5 rounded-xl text-sm"
          />
        </div>

        {/* Tax & Paper Width */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t neu-divider">
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-[var(--neu-text-secondary)]">
              Pajak Pertambahan Nilai (PPN)
            </div>
            <div className="flex items-center gap-3">
              <label className="neu-inset-sm h-11 px-4 rounded-xl flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.taxEnabled}
                  onChange={(e) =>
                    setDraft({ ...draft, taxEnabled: e.target.checked })
                  }
                  className="accent-[var(--neu-accent)] w-4 h-4 rounded"
                />
                <span>Aktifkan PPN</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={draft.taxRate}
                  onChange={(e) =>
                    setDraft({ ...draft, taxRate: Number(e.target.value) })
                  }
                  disabled={!draft.taxEnabled}
                  aria-label="Persentase PPN"
                  className="neu-input w-20 h-11 px-3 rounded-xl text-sm font-mono-num text-center disabled:opacity-50"
                />
                <span className="text-sm text-[var(--neu-text-muted)]">%</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-medium text-[var(--neu-text-secondary)]">
              Lebar Kertas Printer Thermal
            </div>
            <div className="neu-inset-sm rounded-xl p-1 grid grid-cols-2 gap-1">
              {(['58', '80'] as PaperWidth[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => handleImmediateUpdate({ paperWidth: w })}
                  className={`h-9 rounded-lg text-xs font-medium transition ${
                    draft.paperWidth === w
                      ? 'neu-raised-sm text-[var(--neu-accent)] font-semibold'
                      : 'text-[var(--neu-text-secondary)]'
                  }`}
                >
                  {w} mm
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>

      {/* Appearance: Light/Dark & Motif */}
      <div className="neu-raised rounded-3xl p-6 space-y-5">
        <div className="border-b neu-divider pb-3">
          <h2 className="text-base font-semibold text-[var(--neu-text)]">
            Tampilan & Motif Latar
          </h2>
          <p className="text-xs text-[var(--neu-text-muted)]">
            Ubah mode pencahayaan dan tekstur geometris khas Nusantara beropasitas rendah.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-medium text-[var(--neu-text-secondary)]">
            Mode Warna Neomorfik
          </div>
          <div className="neu-inset-sm rounded-2xl p-1 grid grid-cols-2 gap-1 max-w-xs">
            <button
              type="button"
              onClick={() => handleImmediateUpdate({ theme: 'light' })}
              className={`h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition ${
                draft.theme === 'light'
                  ? 'neu-raised-sm text-[var(--neu-accent)] font-semibold'
                  : 'text-[var(--neu-text-secondary)]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Terang</span>
            </button>
            <button
              type="button"
              onClick={() => handleImmediateUpdate({ theme: 'dark' })}
              className={`h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition ${
                draft.theme === 'dark'
                  ? 'neu-raised-sm text-[var(--neu-accent)] font-semibold'
                  : 'text-[var(--neu-text-secondary)]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Gelap</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-medium text-[var(--neu-text-secondary)]">
            Motif Geometris Halus
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {MOTIF_OPTIONS.map((m) => {
              const active = draft.motif === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleImmediateUpdate({ motif: m.id })}
                  className={`rounded-2xl p-3.5 text-left transition ${
                    active
                      ? 'neu-inset ring-1 ring-[var(--neu-accent)]/50'
                      : 'neu-btn'
                  }`}
                >
                  <div
                    className={`text-xs font-semibold ${
                      active ? 'text-[var(--neu-accent)]' : 'text-[var(--neu-text)]'
                    }`}
                  >
                    {m.label}
                  </div>
                  <div className="text-[11px] text-[var(--neu-text-muted)] mt-0.5 leading-snug">
                    {m.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* PWA Installation Section */}
      <div className="neu-raised rounded-3xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--neu-text)]">
            Instalasi Aplikasi (PWA)
          </h2>
          <p className="text-xs text-[var(--neu-text-muted)] mt-0.5">
            Pasang Kasir UMKM langsung ke layar utama atau desktop agar dapat dibuka instan tanpa koneksi internet.
          </p>
        </div>
        <PWAInstallButton variant="card" onNotify={onNotify} />
      </div>

      {/* Backup & Restore */}
      <div className="neu-raised rounded-3xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--neu-text)]">
            Cadangkan & Pulihkan Data Lokal
          </h2>
          <p className="text-xs text-[var(--neu-text-muted)] mt-0.5">
            Seluruh data tersimpan di perangkat Anda (IndexedDB). Unduh cadangan secara berkala untuk pindah perangkat dengan aman.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="neu-btn h-11 px-5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Cadangan JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="neu-btn h-11 px-5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Pulihkan dari Berkas</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handlePickBackupFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="neu-btn h-11 px-5 rounded-xl text-xs font-semibold text-[var(--neu-danger)] flex items-center gap-2 whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Data Contoh</span>
          </button>
        </div>
      </div>

      <ConfirmModal
        open={resetConfirmOpen}
        title="Reset ke Data Contoh UMKM"
        description="Seluruh produk, kategori, dan riwayat transaksi saat ini akan diganti kembali dengan data contoh awal Kedai Nusantara."
        confirmLabel="Reset Sekarang"
        danger
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={async () => {
          await onResetSeed();
          setResetConfirmOpen(false);
        }}
      />

      <ConfirmModal
        open={!!pendingBackup}
        title="Pulihkan Data Cadangan"
        description={
          pendingBackup
            ? `Berkas berisi ${pendingBackup.products.length} produk dan ${pendingBackup.transactions.length} transaksi. Data saat ini akan ditimpa seluruhnya.`
            : ''
        }
        confirmLabel="Pulihkan Data"
        onCancel={() => setPendingBackup(null)}
        onConfirm={async () => {
          if (!pendingBackup) return;
          await onRestoreBackup(pendingBackup);
          setPendingBackup(null);
        }}
      />
    </div>
  );
};
