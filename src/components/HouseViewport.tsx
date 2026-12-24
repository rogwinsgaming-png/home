import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Layers,
  Moon,
  RotateCcw,
  Sun,
  Image as ImageIcon,
} from 'lucide-react';
import {
  CAMERA_SPECS,
  type CameraId,
  type HouseParams,
  type LightingPreset,
  REFERENCE_ASSETS,
  ROOM_SPECS,
  blenderToThree,
  focalLengthToVerticalFov,
  roomAreaM2,
} from '../utils/houseConfig';
import { createProceduralTextures } from '../scene/textures';
import {
  buildHouseScene,
  type HouseSceneHandles,
  type HouseViewMode,
} from '../scene/buildHouseScene';

interface HouseViewportProps {
  params: HouseParams;
  activeCamera: CameraId;
  onCameraChange: (id: CameraId) => void;
  onLightingChange: (preset: LightingPreset) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function HouseViewport({
  params,
  activeCamera,
  onCameraChange,
  onLightingChange,
}: HouseViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [legendOpen, setLegendOpen] = useState(false);
  const [photoOverlay, setPhotoOverlay] = useState(false);
  const [overlayOpacity, setOverlayOpacity] = useState(0.45);
  const [manualNoRoof, setManualNoRoof] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const paramsRef = useRef(params);
  paramsRef.current = params;

  const sceneRef = useRef<THREE.Scene | null>(null);
  const handlesRef = useRef<HouseSceneHandles | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const setCameraTargetRef = useRef<((id: CameraId, instant?: boolean) => void) | null>(null);

  const currentCamSpec = CAMERA_SPECS.find((c) => c.id === activeCamera) ?? CAMERA_SPECS[0];
  const isNoRoofActive = activeCamera === 'CAM_TanpaAtap' || manualNoRoof;
  const resolveViewMode = (camId: CameraId, noRoofOverride: boolean): HouseViewMode => {
    const spec = CAMERA_SPECS.find((c) => c.id === camId);
    if (spec?.isCutaway || camId === 'CAM_Denah') return 'cutaway';
    if (spec?.hideRoof || camId === 'CAM_TanpaAtap' || noRoofOverride) return 'no_roof';
    return 'full';
  };
  const photoRef = REFERENCE_ASSETS[0];

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL tidak tersedia di browser ini. Gunakan tab Referensi atau Script .py.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Konteks 3D terputus sementara.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Studio PMREM reflection environment for metals & glass
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    const handles = buildHouseScene(scene, paramsRef.current, textures, isSoftwareGl);
    handlesRef.current = handles;

    // Perspective & Orthographic cameras matching Blender 4.x presets
    const perspCam = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    const orthoCam = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 120);
    let activeCamObj: THREE.Camera = perspCam;

    const controls = new OrbitControls(perspCam, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 2.0;
    controls.maxDistance = 38.0;

    // Reusable scratch vectors for zero-GC transitions
    const desiredPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    const currentPos = new THREE.Vector3();
    const currentTarget = new THREE.Vector3();
    let transitioning = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function applyOrthoFrustum(orthoScale: number, viewW: number, viewH: number) {
      const aspect = viewW / Math.max(viewH, 1);
      const halfH = orthoScale * 0.5 / Math.min(aspect / (4 / 3), 1.0);
      const halfW = halfH * aspect;
      orthoCam.left = -halfW;
      orthoCam.right = halfW;
      orthoCam.top = halfH;
      orthoCam.bottom = -halfH;
      orthoCam.updateProjectionMatrix();
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 60);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 50);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        if (transitioning && activeCamObj === perspCam) {
          const factor = isSoftwareGl ? 1.0 : 1 - Math.exp(-7.5 * dt);
          perspCam.position.lerp(desiredPos, factor);
          controls.target.lerp(desiredTarget, factor);
          if (
            perspCam.position.distanceTo(desiredPos) < 0.025 &&
            controls.target.distanceTo(desiredTarget) < 0.025
          ) {
            perspCam.position.copy(desiredPos);
            controls.target.copy(desiredTarget);
            transitioning = false;
          } else {
            renderDirty = true;
          }
        }

        if (activeCamObj === perspCam) {
          controls.update();
        }
        renderer.render(scene, activeCamObj);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function setCameraToSpec(id: CameraId, instant = false) {
      const spec = CAMERA_SPECS.find((c) => c.id === id) ?? CAMERA_SPECS[0];
      const viewW = Math.max(container!.clientWidth, 320);
      const viewH = Math.max(container!.clientHeight, 240);
      const [px, py, pz] = blenderToThree(...spec.blenderPos);
      const [tx, ty, tz] = blenderToThree(...spec.blenderTarget);

      if (spec.type === 'orthographic') {
        activeCamObj = orthoCam;
        controls.enabled = false;
        applyOrthoFrustum(spec.orthoScale ?? 10.0, viewW, viewH);
        orthoCam.position.set(px, py, pz);
        if (spec.id === 'CAM_Denah') {
          orthoCam.up.set(0, 0, -1); // Blender +Y (rear/north) points UP in floor plan!
        } else {
          orthoCam.up.set(0, 1, 0);
        }
        orthoCam.lookAt(tx, ty, tz);
        orthoCam.updateMatrixWorld();
        transitioning = false;
      } else {
        activeCamObj = perspCam;
        controls.enabled = true;
        perspCam.up.set(0, 1, 0);
        perspCam.aspect = viewW / viewH;
        const fitAspect = perspCam.aspect < 1.0 ? perspCam.aspect : 4 / 3;
        perspCam.fov = focalLengthToVerticalFov(spec.lensMm, 36, fitAspect) * (perspCam.aspect < 1.0 ? 1.12 : 1.0);
        // Apply Blender shift_y equivalent on CAM_Foto with extra headroom for ridge cap
        if (spec.shiftY) {
          perspCam.setViewOffset(viewW, viewH, 0, -spec.shiftY * viewH * 1.15, viewW, viewH);
        } else {
          perspCam.clearViewOffset();
        }
        perspCam.updateProjectionMatrix();

        desiredPos.set(px, py, pz);
        desiredTarget.set(tx, ty, tz);
        if (instant || isSoftwareGl) {
          perspCam.position.copy(desiredPos);
          controls.target.copy(desiredTarget);
          transitioning = false;
        } else {
          currentPos.copy(perspCam.position);
          currentTarget.copy(controls.target);
          transitioning = true;
        }
      }

      handles.setViewMode(resolveViewMode(spec.id, manualNoRoof));
      requestRender();
    }

    controls.addEventListener('start', () => {
      transitioning = false;
    });
    controls.addEventListener('change', () => {
      if (activeCamObj === perspCam) requestRender();
    });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 240);
      renderer.setSize(w, h, false);
      perspCam.aspect = w / h;
      const spec = CAMERA_SPECS.find((c) => c.id === activeCamera) ?? CAMERA_SPECS[0];
      if (spec.type === 'perspective') {
        const fitAspect = perspCam.aspect < 1.0 ? perspCam.aspect : 4 / 3;
        perspCam.fov = focalLengthToVerticalFov(spec.lensMm, 36, fitAspect) * (perspCam.aspect < 1.0 ? 1.12 : 1.0);
      }
      if (spec.shiftY && activeCamObj === perspCam) {
        perspCam.setViewOffset(w, h, 0, -spec.shiftY * h * 1.15, w, h);
      } else {
        perspCam.clearViewOffset();
      }
      perspCam.updateProjectionMatrix();
      if (activeCamObj === orthoCam) {
        applyOrthoFrustum(spec.orthoScale ?? 10.0, w, h);
      }
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    requestRenderRef.current = requestRender;
    setCameraTargetRef.current = setCameraToSpec;

    if (!isSoftwareGl) {
      renderer.compile(scene, perspCam);
    }
    setCameraToSpec(activeCamera, true);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      handles.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount once for stable WebGL lifecycle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update camera preset cleanly
  useEffect(() => {
    setCameraTargetRef.current?.(activeCamera, false);
    if (activeCamera !== 'CAM_Foto') {
      setPhotoOverlay(false);
    }
  }, [activeCamera]);

  // Update lighting preset cleanly
  useEffect(() => {
    if (sceneRef.current && handlesRef.current) {
      handlesRef.current.applyLighting(params.lightingPreset, sceneRef.current);
      requestRenderRef.current?.();
    }
  }, [params.lightingPreset]);

  // Update material hex colors live
  useEffect(() => {
    if (handlesRef.current) {
      handlesRef.current.updatePalette(params);
      requestRenderRef.current?.();
    }
  }, [params.colorPortal, params.colorWhite, params.colorTerracotta, params.colorRoofTile]);

  // View mode override (full / no_roof / cutaway)
  useEffect(() => {
    if (handlesRef.current) {
      handlesRef.current.setViewMode(resolveViewMode(activeCamera, manualNoRoof));
      requestRenderRef.current?.();
    }
  }, [manualNoRoof, activeCamera]);

  // Keyboard shortcut 'H' to toggle HUD dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#DDE3E8]" data-testid="viewport-container">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full touch-none"
        data-testid="three-canvas-mount"
      />

      {/* Fallback if WebGL unavailable */}
      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F6F6F3] p-6 text-center">
          <p className="font-display text-lg font-semibold text-[#1B1C1E]">{webglError}</p>
        </div>
      )}

      {/* Photo Match Overlay inside CAM_Foto */}
      {photoOverlay && activeCamera === 'CAM_Foto' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <img
            src={photoRef.src}
            alt="Overlay Foto Eksisting untuk pencocokan proporsi CAM_Foto"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ opacity: overlayOpacity }}
          />
        </div>
      )}

      {/* Top-Left Minimal Spec Readout (no backdrop-filter over WebGL!) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-[calc(100%-1.5rem)] rounded-lg border border-black/10 bg-white/92 px-3 py-2 shadow-sm sm:top-4 sm:left-4 sm:max-w-sm sm:px-3.5 sm:py-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#595651] sm:text-xs">
          <span className="font-mono font-medium text-[#1B1C1E]">{currentCamSpec.id}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {currentCamSpec.type === 'orthographic'
              ? `Ortografik (${currentCamSpec.orthoScale?.toFixed(1)} m)`
              : `${currentCamSpec.lensMm} mm`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{params.lightingPreset === 'golden_hour' ? 'Golden Hour' : 'Siang 50°'}</span>
        </div>
        <p className="mt-1 hidden text-xs leading-relaxed text-[#45423D] sm:block">{currentCamSpec.description}</p>
      </div>

      {/* AR-01 Room Legend when viewing CAM_Denah (collapsible pill on mobile so floor plan stays unobstructed) */}
      {activeCamera === 'CAM_Denah' && (
        <div className="pointer-events-auto absolute top-3 right-3 z-10 sm:top-4 sm:right-4">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white/94 px-2.5 py-2 text-[11px] font-medium text-[#1B1C1E] shadow-sm sm:hidden"
          >
            <span>Luas</span>
            {legendOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
          <div
            className={`mt-1.5 w-48 rounded-lg border border-black/10 bg-white/94 p-2.5 shadow-sm sm:mt-0 sm:block sm:w-56 sm:p-3 ${
              legendOpen ? 'block' : 'hidden'
            }`}
          >
            <h3 className="font-display text-[11px] font-semibold text-[#1B1C1E] sm:text-xs">
              Potongan Denah +{params.cutawayZ.toFixed(2)} m
            </h3>
            <div className="mt-1.5 space-y-1 border-t border-black/8 pt-1.5 sm:mt-2 sm:space-y-1.5 sm:pt-2">
              {ROOM_SPECS.map((room) => (
                <div key={room.id} className="flex items-center justify-between text-[11px] sm:text-xs">
                  <span className="text-[#3C3A36]">{room.name}</span>
                  <span className="font-mono tabular-nums text-[#595651]">
                    {roomAreaM2(room).toFixed(1)} m²
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex items-center justify-between border-t border-black/8 pt-1.5 text-[11px] font-medium text-[#1B1C1E] sm:mt-2 sm:pt-2 sm:text-xs">
              <span>Luas Lahan</span>
              <span className="font-mono tabular-nums">60,0 m²</span>
            </div>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (solid RGBA, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute right-0 bottom-2.5 left-0 z-20 flex flex-col items-center px-2.5 sm:bottom-4 sm:px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-black/12 bg-white/95 px-3 py-1 text-[11px] font-medium text-[#1B1C1E] shadow-sm transition-colors hover:bg-[#ECEBE6] whitespace-nowrap shrink-0 sm:text-xs"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {dockOpen ? 'Sembunyikan Kontrol' : 'Tampilkan Kontrol'}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex w-full max-w-[980px] flex-col gap-2 rounded-xl border border-black/12 bg-white/96 p-2 shadow-md sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5 sm:p-2.5">
            {/* Camera selector strip: horizontal swipe on mobile */}
            <div className="no-scrollbar flex flex-nowrap items-center gap-1 overflow-x-auto sm:flex-wrap sm:overflow-visible" role="tablist" aria-label="Pilih kamera">
              <span className="mr-1 hidden items-center text-[#595651] sm:inline-flex" aria-hidden="true">
                <Camera className="h-3.5 w-3.5" />
              </span>
              {CAMERA_SPECS.map((cam) => {
                const active = cam.id === activeCamera;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onCameraChange(cam.id)}
                    className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:py-1.5 ${
                      active
                        ? 'bg-[#8A6D32] text-white'
                        : 'bg-[#F2F1EC] text-[#32302C] hover:bg-[#E5E3DB]'
                    }`}
                  >
                    {cam.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden h-5 w-px bg-black/10 md:block" aria-hidden="true" />

            {/* Right controls: Lighting, No-roof, Photo Overlay, Reset */}
            <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
              {/* Lighting toggle */}
              <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-[#F2F1EC] p-0.5">
                <button
                  type="button"
                  onClick={() => onLightingChange('daylight')}
                  aria-pressed={params.lightingPreset === 'daylight'}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:py-1 ${
                    params.lightingPreset === 'daylight'
                      ? 'bg-white text-[#1B1C1E] shadow-xs'
                      : 'text-[#595651] hover:text-[#1B1C1E]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  Siang
                </button>
                <button
                  type="button"
                  onClick={() => onLightingChange('golden_hour')}
                  aria-pressed={params.lightingPreset === 'golden_hour'}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:py-1 ${
                    params.lightingPreset === 'golden_hour'
                      ? 'bg-[#1B1C1E] text-[#FFD7A3]'
                      : 'text-[#595651] hover:text-[#1B1C1E]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Golden Hour
                </button>
              </div>

              {/* No-roof toggle */}
              <button
                type="button"
                onClick={() => setManualNoRoof((v) => !v)}
                aria-pressed={isNoRoofActive}
                disabled={activeCamera === 'CAM_Denah' || activeCamera === 'CAM_TanpaAtap'}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                  isNoRoofActive
                    ? 'border-[#8A6D32] bg-[#8A6D32]/12 text-[#5E471B]'
                    : 'border-black/10 bg-[#F2F1EC] text-[#32302C] hover:bg-[#E5E3DB]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Tanpa Atap
              </button>

              {/* Photo overlay compare button (only useful on CAM_Foto) */}
              {activeCamera === 'CAM_Foto' && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPhotoOverlay((v) => !v)}
                    aria-pressed={photoOverlay}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      photoOverlay
                        ? 'border-[#8A6D32] bg-[#8A6D32]/12 text-[#5E471B]'
                        : 'border-black/10 bg-[#F2F1EC] text-[#32302C] hover:bg-[#E5E3DB]'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Overlay
                  </button>
                  {photoOverlay && (
                    <label className="flex items-center gap-1.5 text-xs text-[#45423D]">
                      <span className="sr-only">Opasitas foto overlay</span>
                      <input
                        type="range"
                        min={0.15}
                        max={0.85}
                        step={0.05}
                        value={overlayOpacity}
                        onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                        className="w-16 accent-[#8A6D32]"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Reset camera */}
              <button
                type="button"
                onClick={() => setCameraTargetRef.current?.(activeCamera, false)}
                title="Reset posisi kamera"
                aria-label="Reset posisi kamera"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-black/10 bg-[#F2F1EC] text-[#32302C] transition-colors hover:bg-[#E5E3DB]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
