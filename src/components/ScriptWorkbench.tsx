import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import {
  DEFAULT_HOUSE_PARAMS,
  type HouseParams,
  computeRoofPitchDeg,
} from '../utils/houseConfig';
import { SCRIPT_SECTIONS, generateBlenderScript } from '../utils/blenderScriptGenerator';

interface ScriptWorkbenchProps {
  params: HouseParams;
  onChange: (next: HouseParams) => void;
  onDownload: () => void;
}

/**
 * Lightweight, safe Python syntax coloring using plain React spans (no dangerouslySetInnerHTML).
 */
function renderPythonLine(line: string, idx: number) {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) {
    return (
      <span className="text-[#8B949E] italic">{line}</span>
    );
  }
  if (trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
    return <span className="text-[#A5D6A7]">{line}</span>;
  }
  if (trimmed.startsWith('def ') || trimmed.startsWith('import ') || trimmed.startsWith('from ') || trimmed.startsWith('class ')) {
    const firstSpace = line.indexOf(' ', trimmed.length < line.length ? line.indexOf(trimmed[0]) : 0);
    return (
      <>
        <span className="text-[#E6B87A]">{line.slice(0, firstSpace)}</span>
        <span className="text-[#E6EDF3]">{line.slice(firstSpace)}</span>
      </>
    );
  }
  if (/^[A-Z0-9_]+\s*=/.test(trimmed)) {
    const eqIdx = line.indexOf('=');
    return (
      <>
        <span className="text-[#9ECBFF]">{line.slice(0, eqIdx)}</span>
        <span className="text-[#E6EDF3]">{line.slice(eqIdx)}</span>
      </>
    );
  }
  return <span className="text-[#D4D8DD]" data-line={idx + 1}>{line}</span>;
}

export default function ScriptWorkbench({ params, onChange, onDownload }: ScriptWorkbenchProps) {
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('vars');
  const [mobilePane, setMobilePane] = useState<'code' | 'params'>('code');
  const codeContainerRef = useRef<HTMLDivElement | null>(null);

  const scriptText = useMemo(() => generateBlenderScript(params), [params]);
  const lines = useMemo(() => scriptText.split('\n'), [scriptText]);
  const pitchDeg = computeRoofPitchDeg(params);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scriptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via temporary textarea
      const ta = document.createElement('textarea');
      ta.value = scriptText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const scrollToSection = (sectionId: string, marker: string) => {
    setActiveSection(sectionId);
    setMobilePane('code');
    window.setTimeout(() => {
      const targetIdx = lines.findIndex((l) => l.includes(marker));
      if (targetIdx >= 0 && codeContainerRef.current) {
        const el = codeContainerRef.current.querySelector(`[data-line-row="${targetIdx}"]`);
        if (el instanceof HTMLElement) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }, 30);
  };

  const update = <K extends keyof HouseParams>(key: K, value: HouseParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  return (
    <div className="flex h-full min-h-0 flex-col lg:grid lg:grid-cols-[340px_1fr]">
      {/* Mobile pane switch */}
      <div className="flex shrink-0 border-b border-[#DCDAD3] bg-white px-3 py-2 lg:hidden">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-[#F2F1EC] p-1">
          <button
            type="button"
            onClick={() => setMobilePane('code')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              mobilePane === 'code' ? 'bg-white text-[#1B1C1E] shadow-xs' : 'text-[#595651]'
            }`}
          >
            Kode .py
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('params')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              mobilePane === 'params' ? 'bg-white text-[#1B1C1E] shadow-xs' : 'text-[#595651]'
            }`}
          >
            Parameter
          </button>
        </div>
      </div>

      {/* Left Parametric Sidebar */}
      <aside
        className={`studio-scroll min-h-0 flex-1 overflow-y-auto border-b border-[#DCDAD3] bg-white p-4 sm:p-5 lg:block lg:flex-none lg:border-r lg:border-b-0 ${
          mobilePane === 'params' ? 'block' : 'hidden'
        }`}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1B1C1E]">
              Parameter Script
            </h2>
            <p className="mt-0.5 text-xs text-[#595651] tabular-nums">
              {lines.length} baris · Kemiringan {pitchDeg.toFixed(1)}°
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_HOUSE_PARAMS)}
            className="inline-flex items-center gap-1 rounded-md border border-[#DCDAD3] px-2.5 py-1 text-xs font-medium text-[#3C3A36] transition-colors hover:bg-[#F2F1EC]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        {/* Lighting Preset */}
        <div className="mt-5 border-t border-[#EAE8E2] pt-4">
          <p className="text-xs font-medium text-[#3C3A36]">Varian Pencahayaan</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-[#F2F1EC] p-1">
            <button
              type="button"
              onClick={() => update('lightingPreset', 'daylight')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                params.lightingPreset === 'daylight'
                  ? 'bg-white text-[#1B1C1E] shadow-xs'
                  : 'text-[#595651] hover:text-[#1B1C1E]'
              }`}
            >
              Siang (50°)
            </button>
            <button
              type="button"
              onClick={() => update('lightingPreset', 'golden_hour')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                params.lightingPreset === 'golden_hour'
                  ? 'bg-[#1B1C1E] text-[#FFD7A3]'
                  : 'text-[#595651] hover:text-[#1B1C1E]'
              }`}
            >
              Golden Hour (12°)
            </button>
          </div>
        </div>

        {/* HDRI Path */}
        <div className="mt-4">
          <label htmlFor="hdri-path" className="block text-xs font-medium text-[#3C3A36]">
            Path File HDRI (fallback Sky Texture)
          </label>
          <input
            id="hdri-path"
            type="text"
            value={params.hdriPath}
            onChange={(e) => update('hdriPath', e.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#D4D2C9] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-xs text-[#1B1C1E] focus:border-[#8A6D32] focus:outline-none"
          />
        </div>

        {/* Render Settings */}
        <div className="mt-4 border-t border-[#EAE8E2] pt-4">
          <p className="text-xs font-medium text-[#3C3A36]">Pengaturan Cycles</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="param-samples" className="block text-[11px] text-[#595651]">
                Samples
              </label>
              <input
                id="param-samples"
                type="number"
                min={32}
                max={2048}
                step={64}
                value={params.samples}
                onChange={(e) => update('samples', Math.max(32, Number(e.target.value) || 512))}
                className="mt-1 w-full rounded-md border border-[#D4D2C9] bg-[#FAF9F6] px-2 py-1 font-mono text-xs tabular-nums focus:border-[#8A6D32] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="param-resx" className="block text-[11px] text-[#595651]">
                Lebar px
              </label>
              <input
                id="param-resx"
                type="number"
                min={800}
                max={6400}
                step={160}
                value={params.resX}
                onChange={(e) => update('resX', Math.max(800, Number(e.target.value) || 3200))}
                className="mt-1 w-full rounded-md border border-[#D4D2C9] bg-[#FAF9F6] px-2 py-1 font-mono text-xs tabular-nums focus:border-[#8A6D32] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="param-resy" className="block text-[11px] text-[#595651]">
                Tinggi px
              </label>
              <input
                id="param-resy"
                type="number"
                min={600}
                max={4800}
                step={120}
                value={params.resY}
                onChange={(e) => update('resY', Math.max(600, Number(e.target.value) || 2400))}
                className="mt-1 w-full rounded-md border border-[#D4D2C9] bg-[#FAF9F6] px-2 py-1 font-mono text-xs tabular-nums focus:border-[#8A6D32] focus:outline-none"
              />
            </div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-[#3C3A36]">
            <input
              type="checkbox"
              checked={params.useGeoNodesGrass}
              onChange={(e) => update('useGeoNodesGrass', e.target.checked)}
              className="accent-[#8A6D32]"
            />
            Aktifkan rumput Geometry Nodes (3–8 cm)
          </label>
        </div>

        {/* Material Swatches */}
        <div className="mt-4 border-t border-[#EAE8E2] pt-4">
          <p className="text-xs font-medium text-[#3C3A36]">Warna Material Fasad</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {(
              [
                ['colorPortal', 'Portal Zaitun'],
                ['colorWhite', 'Dinding Putih'],
                ['colorTerracotta', 'Terakota Bawah'],
                ['colorRoofTile', 'Genteng Flat'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 rounded-md border border-[#EAE8E2] bg-[#FAF9F6] p-1.5 text-xs">
                <input
                  type="color"
                  value={params[key]}
                  onChange={(e) => update(key, e.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="min-w-0 truncate text-[#3C3A36]">{label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Section Navigator */}
        <div className="mt-5 border-t border-[#EAE8E2] pt-4">
          <p className="text-xs font-medium text-[#3C3A36]">Lompat ke Bagian Script</p>
          <div className="mt-2 flex flex-col gap-0.5">
            {SCRIPT_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => scrollToSection(sec.id, sec.marker)}
                className={`rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                  activeSection === sec.id
                    ? 'bg-[#8A6D32]/12 font-medium text-[#5E471B]'
                    : 'text-[#4E4B46] hover:bg-[#F2F1EC]'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Right Code Viewer */}
      <div
        className={`min-h-0 flex-1 flex-col bg-[#141517] lg:flex ${
          mobilePane === 'code' ? 'flex' : 'hidden'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1B1D20] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-[#A3ABB5]">
            <span className="font-mono font-medium text-[#ECEBE6]">rumah_6x10_blender4.py</span>
            <span aria-hidden="true">·</span>
            <span>Blender 4.x (bpy)</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{lines.length} baris</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-[#ECEBE6] transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#9EE2A8]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Disalin' : 'Salin Script'}
            </button>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#8A6D32] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#7A602B] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download .py
            </button>
          </div>
        </div>

        <div
          ref={codeContainerRef}
          className="code-scroll min-h-0 flex-1 overflow-auto p-4 font-mono text-[12.5px] leading-[1.6]"
          data-testid="blender-script-viewer"
        >
          <pre className="m-0">
            <code>
              {lines.map((line, i) => (
                <div
                  key={i}
                  data-line-row={i}
                  className="flex hover:bg-white/[0.04]"
                >
                  <span className="mr-4 w-10 shrink-0 select-none text-right tabular-nums text-[#545C66]">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre">{renderPythonLine(line, i)}</span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}
