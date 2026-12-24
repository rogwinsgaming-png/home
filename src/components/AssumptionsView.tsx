import {
  ASSUMPTION_ITEMS,
  CAM_FOTO_COMPARISON,
  CAMERA_SPECS,
  ROOM_SPECS,
  roomAreaM2,
} from '../utils/houseConfig';

export default function AssumptionsView() {
  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#F6F6F3] px-5 py-7 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-10">
        {/* Header */}
        <div className="border-b border-[#DCDAD3] pb-5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1B1C1E] [text-wrap:balance]">
            Asumsi Pemodelan & Pencocokan CAM_Foto
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#595651]">
            Daftar keputusan dimensi dan detail yang ditetapkan sebelum penulisan script Blender 4.x, diikuti hasil perbandingan visual antara kamera <span className="font-mono text-[#1B1C1E]">CAM_Foto</span> dan foto eksisting.
          </p>
        </div>

        {/* Section 1: Assumptions */}
        <section>
          <h2 className="font-display text-lg font-semibold text-[#1B1C1E]">
            01. Asumsi Sebelum Penulisan Script
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {ASSUMPTION_ITEMS.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#DCDAD3] bg-white p-5"
              >
                <div className="flex items-center gap-2 text-xs text-[#595651]">
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.source}</span>
                </div>
                <h3 className="mt-1.5 font-display text-sm font-semibold text-[#1B1C1E]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#45423D]">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: CAM_Foto Comparison */}
        <section>
          <h2 className="font-display text-lg font-semibold text-[#1B1C1E]">
            02. Hasil Pencocokan CAM_Foto vs Foto Eksisting
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#DCDAD3] bg-white">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCDAD3] bg-[#FAF9F6] text-[#595651]">
                  <th className="px-4 py-3 font-medium">Elemen Fasad</th>
                  <th className="px-4 py-3 font-medium">Foto Eksisting</th>
                  <th className="px-4 py-3 font-medium">Model 3D & Blender</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEBE6]">
                {CAM_FOTO_COMPARISON.map((row, i) => (
                  <tr key={i} className="align-top hover:bg-[#FAF9F6]/70">
                    <td className="px-4 py-3 font-medium text-[#1B1C1E]">{row.element}</td>
                    <td className="px-4 py-3 text-[#45423D]">{row.photoStatus}</td>
                    <td className="px-4 py-3 text-[#45423D]">{row.modelStatus}</td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-[#1B1C1E]">
                      {row.match === 'Cocok' && (
                        <span className="text-[#2F6836]">Cocok</span>
                      )}
                      {row.match === 'Sedikit Berbeda' && (
                        <span className="text-[#8A6D32]">Sedikit Berbeda</span>
                      )}
                      {row.match === 'Penyesuaian Sengaja' && (
                        <span className="text-[#4B5563]">Penyesuaian Sengaja</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#595651]">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 3: Compact Room & Camera tables */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1B1C1E]">
              03. Koordinat Ruang (Lahan 6×10 m)
            </h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-[#DCDAD3] bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCDAD3] bg-[#FAF9F6] text-[#595651]">
                    <th className="px-3.5 py-2.5 font-medium">Ruang</th>
                    <th className="px-3.5 py-2.5 font-medium">Rentang X</th>
                    <th className="px-3.5 py-2.5 font-medium">Rentang Y</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Luas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEBE6]">
                  {ROOM_SPECS.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3.5 py-2.5 font-medium text-[#1B1C1E]">{r.name}</td>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#45423D]">
                        {r.x0.toFixed(1)}–{r.x1.toFixed(1)} m
                      </td>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#45423D]">
                        {r.y0.toFixed(1)}–{r.y1.toFixed(1)} m
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#1B1C1E]">
                        {roomAreaM2(r).toFixed(2)} m²
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="font-display text-lg font-semibold text-[#1B1C1E]">
              04. Konfigurasi 8 Kamera
            </h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-[#DCDAD3] bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCDAD3] bg-[#FAF9F6] text-[#595651]">
                    <th className="px-3.5 py-2.5 font-medium">Nama</th>
                    <th className="px-3.5 py-2.5 font-medium">Tipe</th>
                    <th className="px-3.5 py-2.5 font-medium">Posisi (X, Y, Z)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEBE6]">
                  {CAMERA_SPECS.map((c) => (
                    <tr key={c.id}>
                      <td className="px-3.5 py-2.5 font-mono font-medium text-[#1B1C1E]">{c.id}</td>
                      <td className="px-3.5 py-2.5 tabular-nums text-[#45423D]">
                        {c.type === 'orthographic' ? `Ortho ${c.orthoScale} m` : `${c.lensMm} mm`}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#45423D]">
                        ({c.blenderPos.map((v) => v.toFixed(1)).join(', ')})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
