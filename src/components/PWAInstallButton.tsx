import { useState, type FC } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
  onNotify?: (text: string, tone: 'success' | 'info' | 'error') => void;
}

export const PWAInstallButton: FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, isMacSafari, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted && onNotify) {
        onNotify('Aplikasi Kasir UMKM berhasil dipasang.', 'success');
      }
      return;
    }
    setShowGuide(true);
  };

  if (isInstalled && variant === 'header') {
    return null;
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          className="neu-btn-accent h-10 px-4 rounded-xl flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Pasang</span>
        </button>
      ) : isInstalled ? (
        <div className="neu-inset-sm rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--neu-success-soft)] text-[var(--neu-success)] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--neu-text)]">
              Sudah Terpasang sebagai Aplikasi
            </div>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Aplikasi berjalan dalam mode mandiri dan siap digunakan offline.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleClick}
            className="neu-btn-accent h-11 px-5 rounded-xl flex items-center gap-2 text-sm font-medium whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {isInstallable ? 'Pasang Sekarang' : 'Panduan Instalasi'}
          </button>
          <span className="text-xs text-[var(--neu-text-muted)]">
            Android · iOS · macOS · Windows
          </span>
        </div>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Pemasangan Aplikasi"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="neu-raised w-full max-w-md rounded-3xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--neu-text)]">
                  Pasang Kasir UMKM
                </h3>
                <p className="text-xs text-[var(--neu-text-muted)] mt-0.5">
                  Berjalan cepat seperti aplikasi native dan tetap aktif tanpa internet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan"
                className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-[var(--neu-text-secondary)]">
              <div className="neu-inset-sm rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-[var(--neu-text)] text-xs">
                  <Share className="w-3.5 h-3.5 text-[var(--neu-accent)]" />
                  <span>{isIOS ? 'iPhone / iPad (Safari — Perangkat Anda)' : 'iPhone / iPad (Safari)'}</span>
                </div>
                <p className="text-xs leading-relaxed">
                  Ketuk ikon <strong>Bagikan (Share)</strong> di bilah Safari, lalu pilih{' '}
                  <strong>Tambahkan ke Layar Utama</strong>.
                </p>
              </div>

              <div className="neu-inset-sm rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-[var(--neu-text)] text-xs">
                  <Smartphone className="w-3.5 h-3.5 text-[var(--neu-accent)]" />
                  <span>Android (Chrome / Edge)</span>
                </div>
                <p className="text-xs leading-relaxed">
                  Buka menu titik tiga di pojok kanan atas, lalu ketuk{' '}
                  <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                </p>
              </div>

              <div className="neu-inset-sm rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-[var(--neu-text)] text-xs">
                  <Monitor className="w-3.5 h-3.5 text-[var(--neu-accent)]" />
                  <span>
                    {isMacSafari
                      ? 'macOS Safari (Perangkat Anda) / Windows'
                      : 'Windows & macOS (Chrome / Edge / Safari)'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed">
                  Di Chrome/Edge klik ikon pasang di bilah alamat. Di Safari macOS pilih{' '}
                  <strong>File &rarr; Add to Dock</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="neu-btn w-full h-11 rounded-xl text-sm font-medium"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
