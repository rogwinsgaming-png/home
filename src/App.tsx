/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Download } from 'lucide-react';
import {
  type CameraId,
  DEFAULT_HOUSE_PARAMS,
  type HouseParams,
} from './utils/houseConfig';
import { generateBlenderScript } from './utils/blenderScriptGenerator';
import HouseViewport from './components/HouseViewport';
import ScriptWorkbench from './components/ScriptWorkbench';
import ReferenceGallery from './components/ReferenceGallery';
import AssumptionsView from './components/AssumptionsView';
import PWAInstallButton from './components/PWAInstallButton';
import OfflineIndicator from './components/OfflineIndicator';

type AppTab = 'preview' | 'script' | 'references' | 'assumptions';

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'preview', label: '3D Preview' },
  { id: 'script', label: 'Script .py' },
  { id: 'references', label: 'Referensi' },
  { id: 'assumptions', label: 'Asumsi & Cek' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('preview');
  const [params, setParams] = useState<HouseParams>(DEFAULT_HOUSE_PARAMS);
  const [activeCamera, setActiveCamera] = useState<CameraId>('CAM_Foto');

  const handleDownloadScript = () => {
    const code = generateBlenderScript(params);
    const blob = new Blob([code], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rumah_6x10_blender5_${params.lightingPreset}.py`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#F6F6F3] text-[#1B1C1E]">
      {/* Strict 3-zone Top Bar Contract (compact on mobile, full nav on md+) */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[#DCDAD3] bg-white px-3.5 sm:h-14 sm:px-4 lg:gap-8 lg:px-6">
        <button
          type="button"
          onClick={() => setActiveTab('preview')}
          className="font-display text-sm font-bold tracking-tight text-[#1B1C1E] whitespace-nowrap shrink-0 sm:text-base"
        >
          ArsiScript 6×10
        </button>

        <nav className="hidden items-center gap-5 md:flex lg:gap-7" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#1B1C1E] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:bg-[#8A6D32]'
                    : 'text-[#595651] hover:text-[#1B1C1E]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleDownloadScript}
            aria-label="Download script Python"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#8A6D32] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#7A602B] whitespace-nowrap shrink-0 sm:px-3.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Download .py</span>
            <span className="sm:hidden">.py</span>
          </button>
        </div>
      </header>

      {/* Main Content Surface */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'preview' && (
          <HouseViewport
            params={params}
            activeCamera={activeCamera}
            onCameraChange={setActiveCamera}
            onLightingChange={(preset) => setParams((p) => ({ ...p, lightingPreset: preset }))}
          />
        )}
        {activeTab === 'script' && (
          <ScriptWorkbench
            params={params}
            onChange={setParams}
            onDownload={handleDownloadScript}
          />
        )}
        {activeTab === 'references' && <ReferenceGallery />}
        {activeTab === 'assumptions' && <AssumptionsView />}
      </main>

      {/* Mobile bottom tab navigation (hidden on md+) */}
      <nav
        className="flex shrink-0 items-center justify-around border-t border-[#DCDAD3] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Navigasi seluler"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex-1 py-3 text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'text-[#8A6D32] after:absolute after:top-0 after:right-3 after:left-3 after:h-[2px] after:bg-[#8A6D32]'
                  : 'text-[#595651]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
      <OfflineIndicator />
    </div>
  );
}
