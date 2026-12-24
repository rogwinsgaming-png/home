import * as THREE from 'three';

export interface ProceduralTextureSet {
  plasterBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  pavingMap: THREE.CanvasTexture;
  mahoganyMap: THREE.CanvasTexture;
  mahoganyBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyDay: THREE.CanvasTexture;
  skyGolden: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(Math.max(maxAnisotropy, 1), 8);

  // 1. Plaster micro bump (grayscale linear)
  const [pCanvas, pCtx] = makeCanvas(256, 256);
  const pImg = pCtx.createImageData(256, 256);
  const pr = seededRand(101);
  for (let i = 0; i < pImg.data.length; i += 4) {
    const v = 112 + Math.floor(pr() * 34);
    pImg.data[i] = v;
    pImg.data[i + 1] = v;
    pImg.data[i + 2] = v;
    pImg.data[i + 3] = 255;
  }
  pCtx.putImageData(pImg, 0, 0);
  // Soft blotches
  for (let i = 0; i < 65; i++) {
    const x = pr() * 256;
    const y = pr() * 256;
    const r = 12 + pr() * 32;
    const g = pCtx.createRadialGradient(x, y, 0, x, y, r);
    const val = pr() > 0.5 ? 'rgba(200,200,200,0.08)' : 'rgba(60,60,60,0.08)';
    g.addColorStop(0, val);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    pCtx.fillStyle = g;
    pCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const plasterBump = configureRepeat(new THREE.CanvasTexture(pCanvas), 2, 2, false, aniso);

  // 2. Exposed concrete albedo + bump
  const [cCanvas, cCtx] = makeCanvas(256, 256);
  const cr = seededRand(202);
  cCtx.fillStyle = '#8F8B83';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = cr() * 256;
    const y = cr() * 256;
    const r = 8 + cr() * 44;
    const g = cCtx.createRadialGradient(x, y, 0, x, y, r);
    const shade = Math.floor(96 + cr() * 72);
    g.addColorStop(0, `rgba(${shade}, ${shade - 3}, ${shade - 8}, 0.16)`);
    g.addColorStop(1, 'rgba(130, 125, 118, 0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Subtle drip stains near bottom/top
  for (let i = 0; i < 24; i++) {
    const x = cr() * 256;
    const h = 40 + cr() * 140;
    const g = cCtx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(68, 64, 58, 0.20)');
    g.addColorStop(1, 'rgba(68, 64, 58, 0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x, 0, 4 + cr() * 10, h);
  }
  const concreteMap = configureRepeat(new THREE.CanvasTexture(cCanvas), 2, 1, true, aniso);

  const [cbCanvas, cbCtx] = makeCanvas(256, 256);
  const cbImg = cbCtx.createImageData(256, 256);
  const cbr = seededRand(203);
  for (let i = 0; i < cbImg.data.length; i += 4) {
    const v = 90 + Math.floor(cbr() * 75);
    cbImg.data[i] = v;
    cbImg.data[i + 1] = v;
    cbImg.data[i + 2] = v;
    cbImg.data[i + 3] = 255;
  }
  cbCtx.putImageData(cbImg, 0, 0);
  const concreteBump = configureRepeat(new THREE.CanvasTexture(cbCanvas), 3, 2, false, aniso);

  // 3. Warm broom-textured concrete paving (carport + road)
  const [pvCanvas, pvCtx] = makeCanvas(256, 256);
  const pvr = seededRand(303);
  pvCtx.fillStyle = '#C8BA9F';
  pvCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const a = 0.03 + pvr() * 0.04;
    pvCtx.fillStyle = pvr() > 0.5 ? `rgba(255,248,232,${a})` : `rgba(110,96,76,${a})`;
    pvCtx.fillRect(0, y, 256, 1.5);
  }
  for (let i = 0; i < 90; i++) {
    const x = pvr() * 256;
    const y = pvr() * 256;
    const r = 10 + pvr() * 35;
    const g = pvCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, pvr() > 0.45 ? 'rgba(138,120,96,0.12)' : 'rgba(224,210,185,0.14)');
    g.addColorStop(1, 'rgba(200,186,159,0)');
    pvCtx.fillStyle = g;
    pvCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const pavingMap = configureRepeat(new THREE.CanvasTexture(pvCanvas), 2, 2, true, aniso);

  // 4. Mahogany directional wood grain
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  const wr = seededRand(404);
  wCtx.fillStyle = '#4A1F14';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 110; i++) {
    const x = wr() * 256;
    const w = 1 + wr() * 3.5;
    const dark = wr() > 0.4;
    wCtx.fillStyle = dark ? 'rgba(32, 11, 6, 0.28)' : 'rgba(116, 52, 30, 0.22)';
    wCtx.fillRect(x, 0, w, 256);
  }
  const mahoganyMap = configureRepeat(new THREE.CanvasTexture(wCanvas), 1, 1, true, aniso);

  const [wbCanvas, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const x = wr() * 256;
    wbCtx.fillStyle = wr() > 0.5 ? 'rgba(165,165,165,0.22)' : 'rgba(80,80,80,0.22)';
    wbCtx.fillRect(x, 0, 1 + wr() * 2, 256);
  }
  const mahoganyBump = configureRepeat(new THREE.CanvasTexture(wbCanvas), 1, 1, false, aniso);

  // 5. Soft radial contact shadow disc
  const [sCanvas, sCtx] = makeCanvas(128, 128);
  const sg = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sg.addColorStop(0, 'rgba(12, 14, 16, 0.55)');
  sg.addColorStop(0.55, 'rgba(12, 14, 16, 0.22)');
  sg.addColorStop(1, 'rgba(12, 14, 16, 0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 6. Daylight partly-cloudy sky equirect backdrop (matches photo atmosphere!)
  const [sdCanvas, sdCtx] = makeCanvas(1024, 512);
  const sdg = sdCtx.createLinearGradient(0, 0, 0, 512);
  sdg.addColorStop(0.0, '#BFD4E6');
  sdg.addColorStop(0.28, '#D7E2EB');
  sdg.addColorStop(0.48, '#ECEEF0');
  sdg.addColorStop(0.53, '#DCE0E2');
  sdg.addColorStop(1.0, '#CFCBC3');
  sdCtx.fillStyle = sdg;
  sdCtx.fillRect(0, 0, 1024, 512);
  const sdr = seededRand(505);
  for (let i = 0; i < 48; i++) {
    const x = sdr() * 1024;
    const y = 30 + sdr() * 210;
    const rx = 60 + sdr() * 160;
    const ry = 22 + sdr() * 48;
    const cg = sdCtx.createRadialGradient(x, y, 4, x, y, rx);
    cg.addColorStop(0, 'rgba(255,255,255,0.52)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    sdCtx.save();
    sdCtx.translate(x, y);
    sdCtx.scale(1, ry / rx);
    sdCtx.fillStyle = cg;
    sdCtx.beginPath();
    sdCtx.arc(0, 0, rx, 0, Math.PI * 2);
    sdCtx.fill();
    sdCtx.restore();
  }
  const skyDay = new THREE.CanvasTexture(sdCanvas);
  skyDay.colorSpace = THREE.SRGBColorSpace;
  skyDay.mapping = THREE.EquirectangularReflectionMapping;
  skyDay.needsUpdate = true;

  // 7. Golden hour warm sky backdrop
  const [sgCanvas, sgCtx] = makeCanvas(1024, 512);
  const sgg = sgCtx.createLinearGradient(0, 0, 0, 512);
  sgg.addColorStop(0.0, '#3C5473');
  sgg.addColorStop(0.24, '#7E8195');
  sgg.addColorStop(0.42, '#D99E6F');
  sgg.addColorStop(0.50, '#F1BD7D');
  sgg.addColorStop(0.56, '#C48A5E');
  sgg.addColorStop(1.0, '#5B493E');
  sgCtx.fillStyle = sgg;
  sgCtx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 36; i++) {
    const x = sdr() * 1024;
    const y = 70 + sdr() * 180;
    const rx = 70 + sdr() * 170;
    const cg = sgCtx.createRadialGradient(x, y, 4, x, y, rx);
    cg.addColorStop(0, 'rgba(255,214,158,0.28)');
    cg.addColorStop(1, 'rgba(255,190,120,0)');
    sgCtx.save();
    sgCtx.translate(x, y);
    sgCtx.scale(1, 0.28);
    sgCtx.fillStyle = cg;
    sgCtx.beginPath();
    sgCtx.arc(0, 0, rx, 0, Math.PI * 2);
    sgCtx.fill();
    sgCtx.restore();
  }
  const skyGolden = new THREE.CanvasTexture(sgCanvas);
  skyGolden.colorSpace = THREE.SRGBColorSpace;
  skyGolden.mapping = THREE.EquirectangularReflectionMapping;
  skyGolden.needsUpdate = true;

  return {
    plasterBump,
    concreteMap,
    concreteBump,
    pavingMap,
    mahoganyMap,
    mahoganyBump,
    contactShadow,
    skyDay,
    skyGolden,
    dispose: () => {
      plasterBump.dispose();
      concreteMap.dispose();
      concreteBump.dispose();
      pavingMap.dispose();
      mahoganyMap.dispose();
      mahoganyBump.dispose();
      contactShadow.dispose();
      skyDay.dispose();
      skyGolden.dispose();
    },
  };
}
