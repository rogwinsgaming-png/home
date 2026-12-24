import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export default function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Sembunyikan otomatis bila sudah dibuka sebagai aplikasi terinstal
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Instal aplikasi di HP"
        className="inline-flex items-center gap-1.5 rounded-md border border-[#DCDAD3] bg-[#FAF9F6] px-2.5 py-2 text-xs font-medium text-[#1B1C1E] transition-colors hover:bg-[#ECEBE6] whitespace-nowrap shrink-0 sm:px-3"
      >
        <Smartphone className="h-3.5 w-3.5 text-[#8A6D32]" />
        <span className="hidden sm:inline">Instal App</span>
        <span className="sm:hidden">Instal</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-[#DCDAD3] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="./pwa-192x192.png"
                  alt="Ikon ArsiScript"
                  className="h-11 w-11 rounded-xl border border-[#DCDAD3] object-cover"
                />
                <div>
                  <h2
                    id="install-guide-title"
                    className="font-display text-sm font-semibold text-[#1B1C1E]"
                  >
                    Instal ArsiScript 6×10
                  </h2>
                  <p className="text-xs text-[#595651]">
                    {isIOS ? 'Panduan iPhone / iPad' : 'Panduan Android (Chrome)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#595651] hover:bg-[#F2F1EC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#3C3A36]">
                <li>
                  1. Ketuk tombol <strong className="text-[#1B1C1E]">Share (Bagikan)</strong> di toolbar Safari.
                </li>
                <li>
                  2. Gulir ke bawah lalu pilih{' '}
                  <strong className="text-[#1B1C1E]">Add to Home Screen</strong> (Tambah ke Layar Utama).
                </li>
                <li>
                  3. Ketuk <strong className="text-[#1B1C1E]">Add</strong> untuk menyimpan sebagai aplikasi.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#3C3A36]">
                <li>
                  1. Buka halaman web ini lewat <strong className="text-[#1B1C1E]">Google Chrome</strong> di HP Android.
                </li>
                <li>
                  2. Ketuk ikon menu <strong className="text-[#1B1C1E]">⋮</strong> (tiga titik) di pojok kanan atas.
                </li>
                <li>
                  3. Pilih <strong className="text-[#1B1C1E]">Instal aplikasi</strong> atau{' '}
                  <strong className="text-[#1B1C1E]">Tambahkan ke layar utama</strong>.
                </li>
                <li className="rounded-lg bg-[#F6F6F3] p-2.5 text-[11px] text-[#595651]">
                  Setelah terinstal, ArsiScript tampil layar penuh tanpa bilah browser dan tetap bisa dibuka saat offline.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-md bg-[#8A6D32] py-2 text-xs font-medium text-white transition-colors hover:bg-[#7A602B]"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
