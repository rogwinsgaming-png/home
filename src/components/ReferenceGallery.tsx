import { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { REFERENCE_ASSETS, type ReferenceAsset } from '../utils/houseConfig';

export default function ReferenceGallery() {
  const [zoomed, setZoomed] = useState<ReferenceAsset | null>(null);

  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#F6F6F3] px-5 py-7 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="border-b border-[#DCDAD3] pb-5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1B1C1E] [text-wrap:balance]">
            Tiga Dokumen Acuan Proyek
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#595651]">
            Dimensi utama mengacu pada gambar kerja AR-01 dan AR-03; warna, material, taman depan, serta detail fasad mengacu pada foto eksisting.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {REFERENCE_ASSETS.map((asset) => (
            <article
              key={asset.id}
              className="flex flex-col overflow-hidden rounded-xl border border-[#DCDAD3] bg-white"
            >
              <button
                type="button"
                onClick={() => setZoomed(asset)}
                className={`group relative block aspect-[4/3] w-full overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-[#8A6D32] ${
                  asset.id === 'foto' ? 'bg-[#ECEBE6]' : 'bg-white p-2'
                }`}
                aria-label={`Perbesar ${asset.title}`}
              >
                <img
                  src={asset.src}
                  alt={asset.title}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full transition-transform duration-200 group-hover:scale-[1.02] ${
                    asset.id === 'foto' ? 'object-cover' : 'object-contain'
                  }`}
                />
                <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md bg-black/68 px-2 py-1 text-[11px] font-medium text-white">
                  <Maximize2 className="h-3 w-3" />
                  Perbesar
                </span>
              </button>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-2 text-xs text-[#595651]">
                  <span className="font-mono font-medium text-[#8A6D32]">{asset.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>Lampiran Referensi</span>
                </div>
                <h2 className="mt-1 font-display text-base font-semibold text-[#1B1C1E]">
                  {asset.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#595651]">{asset.subtitle}</p>
                <ul className="mt-4 space-y-2 border-t border-[#ECEBE6] pt-4 text-xs leading-relaxed text-[#3C3A36]">
                  {asset.notes.map((note, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#8A6D32]" aria-hidden="true" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Simple accessible lightbox */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={zoomed.title}
          onClick={() => setZoomed(null)}
        >
          <div
            className="relative flex max-h-[92vh] max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCDAD3] px-4 py-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#1B1C1E]">{zoomed.title}</h3>
                <p className="text-xs text-[#595651]">{zoomed.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                aria-label="Tutup pratinjau"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#3C3A36] hover:bg-[#F2F1EC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-[#1E1F22] p-2">
              <img
                src={zoomed.src}
                alt={zoomed.title}
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[78vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
