import * as THREE from 'three';
import { type HouseParams, type LightingPreset, blenderToThree } from '../utils/houseConfig';
import { type ProceduralTextureSet } from './textures';

export type HouseViewMode = 'full' | 'no_roof' | 'cutaway';

export interface HouseSceneHandles {
  root: THREE.Group;
  roofGroup: THREE.Group;
  upperWallsGroup: THREE.Group;
  gablePeaksGroup: THREE.Group;
  portalGroup: THREE.Group;
  interiorGroup: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fillLight: THREE.DirectionalLight;
  porchLight: THREE.PointLight;
  livingLight: THREE.PointLight;
  bed1Light: THREE.PointLight;
  bed2Light: THREE.PointLight;
  bulbMat: THREE.MeshStandardMaterial;
  applyLighting: (preset: LightingPreset, scene: THREE.Scene) => void;
  setViewMode: (mode: HouseViewMode) => void;
  updatePalette: (params: HouseParams) => void;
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

/**
 * Helper to create a box using Blender Z-up coordinates:
 * x: [x0, x1] right, y: [y0, y1] back/north, z: [z0, z1] up.
 */
function addBlenderBox(
  parent: THREE.Object3D,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
  geometries?: THREE.BufferGeometry[]
): THREE.Mesh {
  const w = Math.abs(x1 - x0);
  const d = Math.abs(y1 - y0);
  const h = Math.abs(z1 - z0);
  const geom = new THREE.BoxGeometry(w, h, d);
  if (geometries) geometries.push(geom);
  const mesh = new THREE.Mesh(geom, mat);
  const [tx, ty, tz] = blenderToThree((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  mesh.position.set(tx, ty, tz);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/**
 * Extrude a 2D polygon defined in Blender (X, Z) from Blender Y=y0 to Y=y1.
 */
function addBlenderPrismY(
  parent: THREE.Object3D,
  ptsXZ: Array<[number, number]>,
  y0: number,
  y1: number,
  mat: THREE.Material,
  bevelSize = 0.004,
  geometries?: THREE.BufferGeometry[]
): THREE.Mesh {
  const shape = new THREE.Shape();
  ptsXZ.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();

  const depth = Math.abs(y1 - y0);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  // ExtrudeGeometry extrudes along +Z from 0..depth.
  // In Three.js our Blender y0 -> z = -y0, y1 -> z = -y1 (so smaller z is further back).
  const minThreeZ = -Math.max(y0, y1);
  geom.translate(0, 0, minThreeZ);
  if (geometries) geometries.push(geom);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildHouseScene(
  scene: THREE.Scene,
  params: HouseParams,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): HouseSceneHandles {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Core architectural PBR materials
  const matPortal = trackMat(
    new THREE.MeshStandardMaterial({
      color: params.colorPortal,
      roughness: 0.75,
      metalness: 0.02,
      bumpMap: textures.plasterBump,
      bumpScale: 0.006,
    })
  );
  const matWhite = trackMat(
    new THREE.MeshStandardMaterial({
      color: params.colorWhite,
      roughness: 0.80,
      metalness: 0.0,
      bumpMap: textures.plasterBump,
      bumpScale: 0.005,
    })
  );
  const matTerracotta = trackMat(
    new THREE.MeshStandardMaterial({
      color: params.colorTerracotta,
      roughness: 0.75,
      metalness: 0.0,
      bumpMap: textures.plasterBump,
      bumpScale: 0.006,
    })
  );
  const matRoofTile = trackMat(
    new THREE.MeshStandardMaterial({
      color: params.colorRoofTile,
      roughness: 0.55,
      metalness: 0.08,
      bumpMap: textures.concreteBump,
      bumpScale: 0.008,
    })
  );
  const matMahogany = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.mahoganyMap,
      bumpMap: textures.mahoganyBump,
      bumpScale: 0.006,
      roughness: 0.35,
      metalness: 0.04,
    })
  );
  const matGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#1A2328',
      roughness: 0.06,
      metalness: 0.15,
      ior: 1.45,
      transparent: true,
      opacity: isSoftwareGl ? 0.62 : 0.58,
      reflectivity: 0.9,
      clearcoat: 0.8,
      clearcoatRoughness: 0.05,
    })
  );
  const matConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.concreteMap,
      bumpMap: textures.concreteBump,
      bumpScale: 0.015,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const matPaving = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.pavingMap,
      bumpMap: textures.concreteBump,
      bumpScale: 0.008,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const matCeramicWhite = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#DFDDD8',
      roughness: 0.22,
      metalness: 0.02,
    })
  );
  const matBathTile = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C5C9C4',
      roughness: 0.30,
      metalness: 0.02,
    })
  );
  const matStainless = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#CFD3D6',
      roughness: 0.25,
      metalness: 1.0,
    })
  );
  const matSoil = trackMat(new THREE.MeshStandardMaterial({ color: '#3E2E22', roughness: 0.95 }));
  const matGrass = trackMat(new THREE.MeshStandardMaterial({ color: '#4A6E29', roughness: 0.85 }));
  const matLeafGreen = trackMat(new THREE.MeshStandardMaterial({ color: '#335321', roughness: 0.90 }));
  const matLeafRed = trackMat(new THREE.MeshStandardMaterial({ color: '#6E2520', roughness: 0.86 }));
  const matLeafVariegata = trackMat(new THREE.MeshStandardMaterial({ color: '#8F9C5E', roughness: 0.86 }));
  const matBark = trackMat(new THREE.MeshStandardMaterial({ color: '#463425', roughness: 0.94 }));
  const matPoche = trackMat(new THREE.MeshStandardMaterial({ color: '#242629', roughness: 0.95 }));
  const matFloorGrid = trackMat(new THREE.MeshStandardMaterial({ color: '#E4E2DC', roughness: 0.42 }));
  const matPotBlack = trackMat(new THREE.MeshStandardMaterial({ color: '#1F2225', roughness: 0.45 }));
  const matPotMint = trackMat(new THREE.MeshStandardMaterial({ color: '#9AB8AC', roughness: 0.38 }));
  const matDoormat = trackMat(new THREE.MeshStandardMaterial({ color: '#242528', roughness: 0.95 }));
  const matCable = trackMat(new THREE.MeshStandardMaterial({ color: '#1C1D20', roughness: 0.55 }));
  const matMeterBox = trackMat(new THREE.MeshStandardMaterial({ color: '#A6A49E', roughness: 0.44, metalness: 0.2 }));

  const matScooterBlack = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#111316',
      roughness: 0.20,
      metalness: 0.25,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    })
  );
  const matScooterTrim = trackMat(new THREE.MeshStandardMaterial({ color: '#D6D8DC', roughness: 0.28, metalness: 0.15 }));
  const matRubber = trackMat(new THREE.MeshStandardMaterial({ color: '#1A1B1D', roughness: 0.88 }));
  const matTailLight = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#A11A1A',
      emissive: '#7E1212',
      emissiveIntensity: 0.6,
      roughness: 0.2,
    })
  );

  const matSofa = trackMat(new THREE.MeshStandardMaterial({ color: '#78746C', roughness: 0.88 }));
  const matWoodLight = trackMat(new THREE.MeshStandardMaterial({ color: '#A57C52', roughness: 0.58 }));
  const matBedLinen = trackMat(new THREE.MeshStandardMaterial({ color: '#EAE8E2', roughness: 0.86 }));
  const matDistantGround = trackMat(new THREE.MeshStandardMaterial({ color: '#4E5D38', roughness: 0.94 }));
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFF6E2',
      emissive: '#FFBD73',
      emissiveIntensity: 0.6,
      roughness: 0.2,
    })
  );

  const root = new THREE.Group();
  const siteGroup = new THREE.Group();
  const lowerWallsGroup = new THREE.Group();
  const pocheGroup = new THREE.Group();
  const upperWallsGroup = new THREE.Group();
  const gablePeaksGroup = new THREE.Group();
  const portalGroup = new THREE.Group();
  const roofGroup = new THREE.Group();
  const doorsGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  const landscapeGroup = new THREE.Group();
  const propsGroup = new THREE.Group();
  const roofExtrasGroup = new THREE.Group(); // Canopy + porch bulb + overhead wire
  pocheGroup.visible = false;
  root.add(
    siteGroup,
    lowerWallsGroup,
    pocheGroup,
    upperWallsGroup,
    gablePeaksGroup,
    portalGroup,
    roofGroup,
    roofExtrasGroup,
    doorsGroup,
    interiorGroup,
    landscapeGroup,
    propsGroup
  );
  scene.add(root);

  const W = params.lotWidth;
  const D = params.lotDepth;
  const zFloor = params.floorZ;
  const zRing = params.ringBalkZ;
  const zCol = params.colTopZ;
  const zRidge = params.ridgeZ;
  const wallT = params.wallThick;
  const portalW = params.portalWidth;
  const portalY = params.portalFrontY;
  const dadoH = params.dadoHeight;
  const yLiv = params.livingFrontY;
  const yBed1 = params.bed1FrontY;
  const xMid = W * 0.5;
  const xBath = 4.2;
  const yBedSplit = 5.6;
  const yRearSplit = 8.0;
  const slopeRad = Math.atan2(zRidge - zCol, xMid);
  const roofZAtX = (x: number) => zRidge - Math.abs(x - xMid) * Math.tan(slopeRad);

  // =========================================================================
  // 1. SITE, CARPORT SLAB, RAMP, DRAINAGE, ROAD & BOUNDARY WALLS
  // =========================================================================
  addBlenderBox(siteGroup, -28, 34, -18, 28, -0.36, -0.05, matDistantGround, false, true, geometries);

  // Concrete road in front
  addBlenderBox(siteGroup, -24, 30, -4.8, -0.60, -0.18, -0.04, matPaving, false, true, geometries);
  for (const gx of [-6, -3, 0, 3, 6, 9, 12]) {
    addBlenderBox(siteGroup, gx - 0.016, gx + 0.016, -4.8, -0.60, -0.044, -0.034, matConcrete, false, true, geometries);
  }

  // Drainage ditch (saluran air) in front of garden
  addBlenderBox(siteGroup, 3.0, 6.06, -0.60, 0.0, -0.34, -0.22, matConcrete, false, true, geometries);
  addBlenderBox(siteGroup, 3.0, 6.06, -0.62, -0.50, -0.22, -0.015, matConcrete, true, true, geometries);
  addBlenderBox(siteGroup, 3.0, 6.06, -0.10, 0.02, -0.22, 0.0, matConcrete, true, true, geometries);

  // Carport concrete slab with 3 x 4 expansion joint grid
  addBlenderBox(siteGroup, 0.0, 3.0, 0.0, 4.0, -0.12, -0.014, matConcrete, false, true, geometries);
  const cxCuts = [0, 1.0, 2.0, 3.0];
  const cyCuts = [0, 0.98, 1.98, 2.98, 4.0];
  const jointGap = 0.018;
  for (let i = 0; i < cxCuts.length - 1; i++) {
    for (let j = 0; j < cyCuts.length - 1; j++) {
      addBlenderBox(
        siteGroup,
        cxCuts[i] + jointGap * 0.5,
        cxCuts[i + 1] - jointGap * 0.5,
        cyCuts[j] + jointGap * 0.5,
        cyCuts[j + 1] - jointGap * 0.5,
        -0.014,
        0.005,
        matPaving,
        false,
        true,
        geometries
      );
    }
  }

  // Concrete ramp bridging carport to road
  const rampShape = new THREE.Shape();
  rampShape.moveTo(-1.12, -0.04);
  rampShape.lineTo(0.0, 0.005);
  rampShape.lineTo(0.0, -0.16);
  rampShape.lineTo(-1.12, -0.16);
  rampShape.closePath();
  const rampGeom = new THREE.ExtrudeGeometry(rampShape, { depth: 3.18, bevelEnabled: false });
  // Rotate so shape X (Blender Y) maps to Three.js -Z
  rampGeom.rotateY(Math.PI * 0.5);
  rampGeom.translate(-0.18, 0, 0);
  geometries.push(rampGeom);
  const rampMesh = new THREE.Mesh(rampGeom, matPaving);
  rampMesh.receiveShadow = true;
  siteGroup.add(rampMesh);

  // Exposed concrete left & right boundary walls
  addBlenderBox(siteGroup, 0.0, wallT, 0.0, portalY, -0.08, 0.72, matConcrete, true, true, geometries);
  addBlenderBox(siteGroup, W - wallT, W, 0.0, portalY, -0.08, 0.68, matConcrete, true, true, geometries);

  // Front garden planter box (bak taman)
  addBlenderBox(siteGroup, 3.0, W, 0.0, 0.16, -0.08, 0.36, matConcrete, true, true, geometries);
  addBlenderBox(siteGroup, 3.0, 3.16, 0.0, yBed1, -0.08, 0.36, matConcrete, true, true, geometries);
  addBlenderBox(siteGroup, 3.16, W - wallT, 0.16, yBed1, -0.04, 0.27, matSoil, false, true, geometries);

  // =========================================================================
  // 2. FLOORS & SPLIT LOWER / UPPER WALLS (supports CAM_Denah cutaway at 1.50m!)
  // =========================================================================
  addBlenderBox(lowerWallsGroup, 0.0, W, yBed1, yRearSplit, 0.0, zFloor, matFloorGrid, false, true, geometries);
  addBlenderBox(lowerWallsGroup, 0.0, xBath, yRearSplit, D, 0.0, zFloor, matFloorGrid, false, true, geometries);
  // Subtle ceramic floor grout grid for crisp CAM_Denah readability
  for (let gx = 0.6; gx < W; gx += 0.6) {
    addBlenderBox(pocheGroup, gx - 0.008, gx + 0.008, yBed1, yRearSplit, zFloor + 0.002, zFloor + 0.006, matConcrete, false, false, geometries);
  }
  for (let gy = yBed1 + 0.6; gy < yRearSplit; gy += 0.6) {
    addBlenderBox(pocheGroup, 0.0, W, gy - 0.008, gy + 0.008, zFloor + 0.002, zFloor + 0.006, matConcrete, false, false, geometries);
  }
  addBlenderBox(
    lowerWallsGroup,
    xBath,
    W,
    yRearSplit,
    D,
    0.0,
    zFloor + params.bathroomStep,
    matBathTile,
    false,
    true,
    geometries
  );

  // White ceramic entrance step
  addBlenderBox(lowerWallsGroup, 1.92, xMid, 3.45, yLiv, 0.0, zFloor, matCeramicWhite, true, true, geometries);
  addBlenderBox(lowerWallsGroup, 1.92, xMid, 3.43, 3.47, zFloor - 0.038, zFloor + 0.002, matCeramicWhite, true, true, geometries);

  const cutZ = params.cutawayZ;

  // Front Left recessed wall (Y=4.00, opening X=1.00..2.86, Z=0.25..2.45)
  const openX0 = 1.0;
  const openX1 = 2.86;
  const openZ1 = zFloor + 2.2;
  // Lower (< cutZ) — inset past side wall thickness (wallT) so no dado patch peeks out
  addBlenderBox(lowerWallsGroup, wallT, openX0, yLiv, yLiv + wallT, 0.0, dadoH, matTerracotta, true, true, geometries);
  addBlenderBox(lowerWallsGroup, openX1, xMid, yLiv, yLiv + wallT, 0.0, dadoH, matTerracotta, true, true, geometries);
  addBlenderBox(lowerWallsGroup, wallT, openX0, yLiv, yLiv + wallT, dadoH, cutZ, matWhite, true, true, geometries);
  addBlenderBox(lowerWallsGroup, openX1, xMid, yLiv, yLiv + wallT, dadoH, cutZ, matWhite, true, true, geometries);
  // Upper (>= cutZ)
  addBlenderBox(upperWallsGroup, wallT, openX0, yLiv, yLiv + wallT, cutZ, zRing, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, openX1, xMid, yLiv, yLiv + wallT, cutZ, zRing, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, openX0, openX1, yLiv, yLiv + wallT, openZ1, zRing, matWhite, true, true, geometries);

  // Recessed left gable white triangle above canopy (placed in gablePeaksGroup)
  addBlenderPrismY(
    gablePeaksGroup,
    [
      [portalW * 0.9, zRing],
      [xMid, zRing],
      [xMid, roofZAtX(xMid) - 0.14],
      [portalW * 0.9, roofZAtX(portalW * 0.9) - 0.14],
    ],
    yLiv,
    yLiv + wallT,
    matWhite,
    0.003,
    geometries
  );

  // Porch inner left wall thickening (inside X = wallT..portalW so outer left face X=0 is clean solid white)
  addBlenderBox(lowerWallsGroup, wallT, portalW, portalY, yLiv + wallT, 0.0, dadoH, matTerracotta, true, true, geometries);
  addBlenderBox(lowerWallsGroup, wallT, portalW, portalY, yLiv + wallT, dadoH, cutZ, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, wallT, portalW, portalY, yLiv + wallT, cutZ, zRing, matWhite, true, true, geometries);

  // White flat concrete canopy left (+3.20, thick 0.15m) — hidden in no_roof view so porch stays open
  addBlenderBox(
    roofExtrasGroup,
    portalW - 0.04,
    xMid + 0.02,
    portalY + 0.10,
    yLiv + wallT,
    zRing - params.canopyThick,
    zRing,
    matWhite,
    true,
    true,
    geometries
  );

  // Front Right forward wall (Y=3.20, narrow tall window X=4.65..5.25, Z=0.65..2.65)
  const winRX0 = 4.65;
  const winRX1 = 5.25;
  const winRZ0 = 0.65;
  const winRZ1 = 2.65;
  addBlenderBox(lowerWallsGroup, xMid, winRX0, yBed1, yBed1 + wallT, 0.0, dadoH, matTerracotta, true, true, geometries);
  addBlenderBox(lowerWallsGroup, winRX0, winRX1, yBed1, yBed1 + wallT, 0.0, winRZ0, matTerracotta, true, true, geometries);
  addBlenderBox(lowerWallsGroup, winRX1, W - wallT, yBed1, yBed1 + wallT, 0.0, dadoH, matTerracotta, true, true, geometries);
  addBlenderBox(lowerWallsGroup, xMid, winRX0, yBed1, yBed1 + wallT, dadoH, cutZ, matWhite, true, true, geometries);
  addBlenderBox(lowerWallsGroup, winRX1, W - wallT, yBed1, yBed1 + wallT, dadoH, cutZ, matWhite, true, true, geometries);

  addBlenderBox(upperWallsGroup, xMid, winRX0, yBed1, yBed1 + wallT, cutZ, zRing, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, winRX1, W - wallT, yBed1, yBed1 + wallT, cutZ, zRing, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, winRX0, winRX1, yBed1, yBed1 + wallT, winRZ1, zRing, matWhite, true, true, geometries);

  // Center wall return closing X=3.00 from Y=3.20+wallT to Y=4.00+wallT (zero Z-fighting!)
  addBlenderBox(lowerWallsGroup, xMid - wallT, xMid, yBed1 + wallT, yLiv + wallT, 0.0, dadoH, matTerracotta, true, true, geometries);
  addBlenderBox(lowerWallsGroup, xMid - wallT, xMid, yBed1 + wallT, yLiv + wallT, dadoH, cutZ, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, xMid - wallT, xMid, yBed1 + wallT, yLiv + wallT, cutZ, zRing, matWhite, true, true, geometries);
  addBlenderBox(gablePeaksGroup, xMid - wallT, xMid, yBed1 + wallT, yLiv + wallT, zRing, zRidge - 0.24, matWhite, true, true, geometries);

  // Right white gable wall panel above ring balk (placed in gablePeaksGroup)
  const xRightIn = W - portalW + 0.04;
  addBlenderPrismY(
    gablePeaksGroup,
    [
      [xMid, zRing],
      [xRightIn, zRing],
      [xRightIn, roofZAtX(xRightIn) - 0.14],
      [xMid, roofZAtX(xMid) - 0.14],
    ],
    yBed1,
    yBed1 + wallT,
    matWhite,
    0.003,
    geometries
  );

  // Tali Air (Olive-gold grooves): 1 horizontal at Z=3.20 + 6 vertical following slope
  const grooveW = 0.032;
  const grooveD = 0.02;
  addBlenderBox(
    gablePeaksGroup,
    xMid - 0.008,
    xRightIn,
    yBed1 - grooveD,
    yBed1 + 0.006,
    zRing - grooveW * 0.5,
    zRing + grooveW * 0.5,
    matPortal,
    false,
    true,
    geometries
  );
  const numVert = 6;
  for (let i = 0; i < numVert; i++) {
    const t = i / (numVert - 1);
    const gx = xMid + t * (xRightIn - xMid - 0.06);
    const gzTop = roofZAtX(gx) - 0.16;
    if (gzTop > zRing + 0.06) {
      addBlenderBox(
        gablePeaksGroup,
        gx - grooveW * 0.5,
        gx + grooveW * 0.5,
        yBed1 - grooveD,
        yBed1 + 0.006,
        zRing,
        gzTop,
        matPortal,
        false,
        true,
        geometries
      );
    }
  }

  // Blank metallic house number plate (no real text)
  addBlenderBox(upperWallsGroup, 3.06, 3.26, yBed1 - 0.02, yBed1 + 0.002, 2.38, 2.50, matStainless, true, true, geometries);
  addBlenderBox(upperWallsGroup, 3.055, 3.265, yBed1 - 0.011, yBed1 + 0.002, 2.375, 2.505, matRoofTile, false, true, geometries);

  // Exterior side & rear walls (lower/upper split cleanly at cutZ) + crisp architectural poché caps!
  const addSplitWall = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    mat: THREE.Material,
    topZ = zRing
  ) => {
    addBlenderBox(lowerWallsGroup, x0, x1, y0, y1, z0, cutZ, mat, true, true, geometries);
    addBlenderBox(upperWallsGroup, x0, x1, y0, y1, cutZ, topZ, mat, true, true, geometries);
    addBlenderBox(pocheGroup, x0, x1, y0, y1, cutZ, cutZ + 0.03, matPoche, false, false, geometries);
  };
  // Poché caps for front cut walls too
  addBlenderBox(pocheGroup, wallT, openX0, yLiv, yLiv + wallT, cutZ, cutZ + 0.03, matPoche, false, false, geometries);
  addBlenderBox(pocheGroup, openX1, xMid, yLiv, yLiv + wallT, cutZ, cutZ + 0.03, matPoche, false, false, geometries);
  addBlenderBox(pocheGroup, xMid, winRX0, yBed1, yBed1 + wallT, cutZ, cutZ + 0.03, matPoche, false, false, geometries);
  addBlenderBox(pocheGroup, winRX1, W - wallT, yBed1, yBed1 + wallT, cutZ, cutZ + 0.03, matPoche, false, false, geometries);
  addBlenderBox(pocheGroup, wallT, portalW, portalY, yLiv + wallT, cutZ, cutZ + 0.03, matPoche, false, false, geometries);
  addBlenderBox(pocheGroup, xMid - wallT, xMid, yBed1 + wallT, yLiv + wallT, cutZ, cutZ + 0.03, matPoche, false, false, geometries);

  // Full-height airtight left & right exterior walls from portal back face (Y=portalY+0.62) to rear (Y=D), sealed up to colTopZ (3.70 m)!
  addSplitWall(0.0, wallT, portalY + 0.62, D, 0.0, matWhite, zCol);
  addSplitWall(W - wallT, W, portalY + 0.62, D, 0.0, matWhite, zCol);
  // Keep front-left & front-right corner pieces inside portal depth sealed up to zCol (only visible in no_roof mode)
  addBlenderBox(lowerWallsGroup, 0.0, wallT, portalY, portalY + 0.62, 0.0, cutZ, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, 0.0, wallT, portalY, portalY + 0.62, cutZ, zCol, matWhite, true, true, geometries);
  addBlenderBox(lowerWallsGroup, W - wallT, W, portalY, portalY + 0.62, 0.0, cutZ, matWhite, true, true, geometries);
  addBlenderBox(upperWallsGroup, W - wallT, W, portalY, portalY + 0.62, cutZ, zCol, matWhite, true, true, geometries);

  // Rear exterior wall sealed up to zRing (gablePeaksGroup seals triangle up to ridge)
  addSplitWall(wallT, W - wallT, D - wallT, D, 0.0, matWhite, zRing);
  // Interior partitions per AR-01 (start behind exterior wall thickness to prevent Z-fighting)
  addSplitWall(xMid - wallT * 0.5, xMid + wallT * 0.5, yBed1 + wallT, 4.55, zFloor, matWhite);
  addSplitWall(xMid - wallT * 0.5, xMid + wallT * 0.5, 5.4, yBedSplit, zFloor, matWhite);
  addSplitWall(xMid, W - wallT, yBedSplit - wallT * 0.5, yBedSplit + wallT * 0.5, zFloor, matWhite);
  addSplitWall(xMid - wallT * 0.5, xMid + wallT * 0.5, yBedSplit, 5.95, zFloor, matWhite);
  addSplitWall(xMid - wallT * 0.5, xMid + wallT * 0.5, 6.8, yRearSplit, zFloor, matWhite);
  addSplitWall(wallT, 2.05, yRearSplit - wallT * 0.5, yRearSplit + wallT * 0.5, zFloor, matWhite);
  addSplitWall(3.0, 4.3, yRearSplit - wallT * 0.5, yRearSplit + wallT * 0.5, zFloor, matWhite);
  addSplitWall(5.05, W - wallT, yRearSplit - wallT * 0.5, yRearSplit + wallT * 0.5, zFloor, matWhite);
  addSplitWall(xBath - wallT * 0.5, xBath + wallT * 0.5, yRearSplit, D - wallT, zFloor + params.bathroomStep, matWhite);

  // Rear gable triangle (in gablePeaksGroup so it hides cleanly in no_roof view!)
  addBlenderPrismY(
    gablePeaksGroup,
    [
      [0, zRing],
      [W, zRing],
      [W, zCol],
      [xMid, zRidge - 0.08],
      [0, zCol],
    ],
    D - wallT,
    D,
    matWhite,
    0.003,
    geometries
  );

  // Meter box & curved conduit cable on inner left porch wall
  addBlenderBox(upperWallsGroup, portalW, portalW + 0.1, 3.35, 3.55, 1.74, 2.02, matMeterBox, true, true, geometries);
  addBlenderBox(upperWallsGroup, portalW + 0.095, portalW + 0.106, 3.4, 3.5, 1.89, 1.97, matGlass, false, false, geometries);
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(...blenderToThree(portalW + 0.05, 3.45, 2.02)),
    new THREE.Vector3(...blenderToThree(portalW + 0.04, 3.45, 2.75)),
    new THREE.Vector3(...blenderToThree(portalW + 0.06, 3.2, 3.04)),
    new THREE.Vector3(...blenderToThree(portalW + 0.22, 3.0, 3.05)),
  ]);
  const conduitGeom = new THREE.TubeGeometry(conduitCurve, 16, 0.012, 6, false);
  geometries.push(conduitGeom);
  const conduitMesh = new THREE.Mesh(conduitGeom, matCable);
  upperWallsGroup.add(conduitMesh);

  // =========================================================================
  // 3. OLIVE-GOLD PORTAL FRAME & INSTANCED FLAT ROOF TILES + BUBUNGAN
  // =========================================================================
  const innerDrop = (portalW / Math.cos(slopeRad)) * 0.88;
  addBlenderPrismY(
    portalGroup,
    [
      [0, 0],
      [portalW, 0],
      [portalW, zCol - innerDrop * 0.22],
      [xMid, zRidge - innerDrop * 0.90],
      [W - portalW, zCol - innerDrop * 0.22],
      [W - portalW, 0],
      [W, 0],
      [W, zCol],
      [xMid, zRidge],
      [0, zCol],
    ],
    portalY,
    portalY + 0.62,
    matPortal,
    0.004,
    geometries
  );

  // Roof deck & eaves overhang
  const overhangFront = 0.14;
  const overhangSide = 0.08;
  const overhangBack = 0.35;
  const yRoof0 = portalY - overhangFront;
  const yRoof1 = D + overhangBack;
  const deckT = 0.075;
  for (const side of [-1, 1] as const) {
    const xEave = side === -1 ? -overhangSide : W + overhangSide;
    const zEave = roofZAtX(xEave);
    addBlenderPrismY(
      roofGroup,
      [
        [xMid, zRidge],
        [xEave, zEave],
        [xEave, zEave - deckT],
        [xMid, zRidge - deckT],
      ],
      yRoof0,
      yRoof1,
      matRoofTile,
      0.003,
      geometries
    );
  }

  // Individual overlapping flat concrete roof tiles via InstancedMesh
  const tileW = 0.36;
  const tileL = 0.40;
  const tileStep = 0.32;
  const tileH = 0.036;
  const slopeLen = Math.hypot(xMid + overhangSide, zRidge - roofZAtX(-overhangSide));
  const numCourses = Math.floor(slopeLen / tileStep) + 1;
  const numCols = Math.floor((yRoof1 - yRoof0) / tileW) + 1;
  const totalTiles = numCourses * numCols * 2;
  const tileGeom = new THREE.BoxGeometry(tileL, tileH, tileW - 0.015);
  geometries.push(tileGeom);
  const tileInst = new THREE.InstancedMesh(tileGeom, matRoofTile, totalTiles);
  tileInst.castShadow = true;
  tileInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const tr = seededRand(707);
  let idx = 0;
  for (const side of [-1, 1] as const) {
    // In Three.js +X right, +Y up: right slope tilts -Z, left slope tilts +Z
    const tiltZ = side === -1 ? slopeRad + 0.05 : -(slopeRad + 0.05);
    for (let r = 0; r < numCourses; r++) {
      const dist = 0.08 + r * tileStep;
      const bx = xMid + side * dist * Math.cos(slopeRad);
      const bz = zRidge - dist * Math.sin(slopeRad) + 0.034;
      for (let c = 0; c < numCols; c++) {
        const by = yRoof0 + tileW * 0.5 + c * tileW;
        const [tx, ty, tz] = blenderToThree(bx, by, bz);
        dummy.position.set(tx, ty, tz);
        dummy.rotation.set(0, 0, tiltZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tileInst.setMatrixAt(idx, dummy.matrix);
        const shade = 0.90 + tr() * 0.22;
        cTmp.set(params.colorRoofTile).multiplyScalar(shade);
        tileInst.setColorAt(idx, cTmp);
        idx++;
      }
    }
  }
  tileInst.count = idx;
  tileInst.instanceMatrix.needsUpdate = true;
  if (tileInst.instanceColor) tileInst.instanceColor.needsUpdate = true;
  tileInst.computeBoundingSphere();
  roofGroup.add(tileInst);

  // Ridge cap (bubungan)
  const ridgeSegGeom = new THREE.CylinderGeometry(0.105, 0.105, yRoof1 - yRoof0 + 0.08, 12);
  ridgeSegGeom.rotateX(Math.PI * 0.5);
  geometries.push(ridgeSegGeom);
  const ridgeMesh = new THREE.Mesh(ridgeSegGeom, matRoofTile);
  ridgeMesh.position.set(...blenderToThree(xMid, (yRoof0 + yRoof1) * 0.5, zRidge + 0.075));
  ridgeMesh.castShadow = true;
  ridgeMesh.receiveShadow = true;
  roofGroup.add(ridgeMesh);

  // =========================================================================
  // 4. MAHOGANY DOORS, WINDOWS, STAINLESS HANDLE & DOORMAT
  // =========================================================================
  const addWindowUnit = (
    x0: number,
    x1: number,
    yMid: number,
    z0: number,
    z1: number,
    transomZ: number
  ) => {
    const ft = 0.055;
    const d = 0.11;
    addBlenderBox(doorsGroup, x0, x0 + ft, yMid - d * 0.5, yMid + d * 0.5, z0, z1, matMahogany, true, true, geometries);
    addBlenderBox(doorsGroup, x1 - ft, x1, yMid - d * 0.5, yMid + d * 0.5, z0, z1, matMahogany, true, true, geometries);
    addBlenderBox(doorsGroup, x0, x1, yMid - d * 0.5, yMid + d * 0.5, z0, z0 + ft, matMahogany, true, true, geometries);
    addBlenderBox(doorsGroup, x0, x1, yMid - d * 0.5, yMid + d * 0.5, z1 - ft, z1, matMahogany, true, true, geometries);
    addBlenderBox(doorsGroup, x0 + ft, x1 - ft, yMid - d * 0.45, yMid + d * 0.45, transomZ - 0.028, transomZ + 0.028, matMahogany, true, true, geometries);
    addBlenderBox(doorsGroup, x0 + ft, x1 - ft, yMid - 0.008, yMid + 0.008, z0 + ft, transomZ - 0.028, matGlass, false, false, geometries);
    addBlenderBox(doorsGroup, x0 + ft, x1 - ft, yMid - 0.008, yMid + 0.008, transomZ + 0.028, z1 - ft, matGlass, false, false, geometries);
  };

  const yWinL = yLiv + wallT * 0.5;
  addWindowUnit(1.0, 1.4, yWinL, zFloor, openZ1, dadoH);
  addWindowUnit(1.4, 1.96, yWinL, zFloor, openZ1, dadoH);
  addWindowUnit(winRX0, winRX1, yBed1 + wallT * 0.5, winRZ0, winRZ1, dadoH);

  // Solid mahogany main door (0.90 x 2.20) + inset panels
  const dx0 = 1.96;
  const dx1 = 2.86;
  addBlenderBox(doorsGroup, dx0, dx0 + 0.06, yWinL - 0.065, yWinL + 0.065, zFloor, openZ1, matMahogany, true, true, geometries);
  addBlenderBox(doorsGroup, dx1 - 0.06, dx1, yWinL - 0.065, yWinL + 0.065, zFloor, openZ1, matMahogany, true, true, geometries);
  addBlenderBox(doorsGroup, dx0, dx1, yWinL - 0.065, yWinL + 0.065, openZ1 - 0.06, openZ1, matMahogany, true, true, geometries);
  addBlenderBox(doorsGroup, dx0 + 0.06, dx1 - 0.06, yWinL - 0.024, yWinL + 0.024, zFloor + 0.008, openZ1 - 0.06, matMahogany, true, true, geometries);
  for (const [pz0, pz1] of [[0.42, 0.90], [1.04, 1.56], [1.68, 2.20]]) {
    addBlenderBox(doorsGroup, dx0 + 0.17, dx1 - 0.17, yWinL - 0.032, yWinL - 0.022, pz0, pz1, matMahogany, true, true, geometries);
  }
  // Stainless steel lever handle
  const hx = dx0 + 0.13;
  const hy = yWinL - 0.038;
  addBlenderBox(doorsGroup, hx - 0.018, hx + 0.018, hy - 0.01, hy + 0.01, 1.01, 1.21, matStainless, true, false, geometries);
  addBlenderBox(doorsGroup, hx - 0.006, hx + 0.125, hy - 0.068, hy - 0.052, 1.12, 1.138, matStainless, true, false, geometries);
  addBlenderBox(doorsGroup, hx - 0.008, hx + 0.008, hy - 0.058, hy - 0.008, 1.121, 1.137, matStainless, true, false, geometries);

  // Dark doormat on white ceramic step
  addBlenderBox(doorsGroup, 2.08, 2.74, 3.55, 3.92, zFloor, zFloor + 0.018, matDoormat, false, true, geometries);

  // =========================================================================
  // 5. INTERIOR FURNITURE (per AR-01, visible in CAM_Denah!)
  // =========================================================================
  addBlenderBox(interiorGroup, 0.22, 0.96, 4.95, 6.75, zFloor, zFloor + 0.42, matSofa, true, true, geometries);
  addBlenderBox(interiorGroup, 0.22, 0.4, 4.95, 6.75, zFloor + 0.42, zFloor + 0.85, matSofa, true, true, geometries);
  addBlenderBox(interiorGroup, 0.96, 1.72, 4.95, 5.65, zFloor, zFloor + 0.42, matSofa, true, true, geometries);
  addBlenderBox(interiorGroup, 0.22, 1.72, 4.95, 5.12, zFloor + 0.42, zFloor + 0.85, matSofa, true, true, geometries);
  addBlenderBox(interiorGroup, 1.25, 1.85, 5.95, 6.75, zFloor, zFloor + 0.42, matWoodLight, true, true, geometries);
  addBlenderBox(interiorGroup, 0.55, 1.85, 7.45, 7.88, zFloor, zFloor + 0.48, matWoodLight, true, true, geometries);
  addBlenderBox(interiorGroup, 0.72, 1.68, 7.72, 7.78, zFloor + 0.6, zFloor + 1.18, matPotBlack, true, false, geometries);

  // K. Tidur 1
  addBlenderBox(interiorGroup, 4.15, 5.82, 3.65, 5.15, zFloor, zFloor + 0.30, matWoodLight, true, true, geometries);
  addBlenderBox(interiorGroup, 4.20, 5.80, 3.70, 5.10, zFloor + 0.30, zFloor + 0.52, matBedLinen, true, true, geometries);
  addBlenderBox(interiorGroup, 5.38, 5.72, 3.85, 4.32, zFloor + 0.52, zFloor + 0.66, matWhite, true, true, geometries);
  addBlenderBox(interiorGroup, 5.38, 5.72, 4.48, 4.95, zFloor + 0.52, zFloor + 0.66, matWhite, true, true, geometries);
  addBlenderBox(interiorGroup, 3.12, 3.72, 3.38, 4.28, zFloor, zFloor + 1.4, matWoodLight, true, true, geometries);

  // K. Tidur 2
  addBlenderBox(interiorGroup, 4.15, 5.82, 6.08, 7.58, zFloor, zFloor + 0.30, matWoodLight, true, true, geometries);
  addBlenderBox(interiorGroup, 4.20, 5.80, 6.13, 7.53, zFloor + 0.30, zFloor + 0.52, matBedLinen, true, true, geometries);
  addBlenderBox(interiorGroup, 5.38, 5.72, 6.28, 6.75, zFloor + 0.52, zFloor + 0.66, matWhite, true, true, geometries);
  addBlenderBox(interiorGroup, 5.38, 5.72, 6.91, 7.38, zFloor + 0.52, zFloor + 0.66, matWhite, true, true, geometries);
  addBlenderBox(interiorGroup, 3.12, 3.72, 6.95, 7.85, zFloor, zFloor + 1.4, matWoodLight, true, true, geometries);

  // Dapur
  addBlenderBox(interiorGroup, 0.16, 3.1, 9.2, 9.84, zFloor, zFloor + 0.85, matConcrete, true, true, geometries);
  addBlenderBox(interiorGroup, 0.16, 0.78, 8.2, 9.2, zFloor, zFloor + 0.85, matConcrete, true, true, geometries);
  addBlenderBox(interiorGroup, 0.95, 1.85, 9.32, 9.74, zFloor + 0.85, zFloor + 0.88, matStainless, true, true, geometries);
  addBlenderBox(interiorGroup, 0.24, 0.72, 8.4, 8.95, zFloor + 0.85, zFloor + 0.9, matStainless, true, true, geometries);
  addBlenderBox(interiorGroup, 3.25, 3.98, 9.12, 9.82, zFloor, zFloor + 1.42, matStainless, true, true, geometries);

  // K. Mandi (-0.05 step down)
  const zb = zFloor + params.bathroomStep;
  addBlenderBox(interiorGroup, 4.55, 5.15, 9.38, 9.82, zb, zb + 0.78, matCeramicWhite, true, true, geometries);
  addBlenderBox(interiorGroup, 5.38, 5.8, 9.52, 9.8, zb + 0.36, zb + 0.78, matCeramicWhite, true, true, geometries);
  addBlenderBox(interiorGroup, 5.36, 5.8, 9.02, 9.52, zb, zb + 0.4, matCeramicWhite, true, true, geometries);

  // =========================================================================
  // 6. LANDSCAPE: INSTANCED GRASS (3-8 cm), SHRUBS, POTS, PALM & TREES
  // =========================================================================
  addBlenderBox(landscapeGroup, 3.16, W - wallT, 0.16, yBed1, 0.26, 0.285, matGrass, false, true, geometries);

  const grassCount = 900;
  const bladeGeom = new THREE.ConeGeometry(0.022, 0.08, 3);
  bladeGeom.translate(0, 0.04, 0);
  geometries.push(bladeGeom);
  const grassInst = new THREE.InstancedMesh(bladeGeom, matGrass, grassCount);
  grassInst.receiveShadow = true;
  const gr = seededRand(808);
  for (let i = 0; i < grassCount; i++) {
    const bx = 3.20 + gr() * 2.60;
    const by = 0.20 + gr() * 2.90;
    const hScale = 0.45 + gr() * 0.95; // ~3.5–11cm lush tufts
    dummy.position.set(...blenderToThree(bx, by, 0.275));
    dummy.rotation.set((gr() - 0.5) * 0.45, gr() * Math.PI * 2, (gr() - 0.5) * 0.45);
    dummy.scale.set(0.8 + gr() * 0.6, hScale, 0.8 + gr() * 0.6);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.24 + (gr() - 0.5) * 0.05, 0.42 + gr() * 0.16, 0.25 + gr() * 0.14);
    grassInst.setColorAt(i, cTmp);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  landscapeGroup.add(grassInst);

  const foliageGeom = new THREE.IcosahedronGeometry(1.0, 1);
  geometries.push(foliageGeom);
  const addShrub = (bx: number, by: number, bz: number, rad: number, h: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    const sr = seededRand(Math.floor(bx * 100 + by * 37));
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + sr() * 0.5;
      const m = new THREE.Mesh(foliageGeom, mat);
      const r = rad * (0.45 + sr() * 0.28);
      m.position.set(...blenderToThree(bx + Math.cos(ang) * rad * 0.36, by + Math.sin(ang) * rad * 0.36, bz + h * (0.42 + sr() * 0.3)));
      m.scale.set(r, r * 0.72, r);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    landscapeGroup.add(g);
  };

  const addPotPlant = (
    bx: number,
    by: number,
    bz: number,
    potR: number,
    potH: number,
    potMat: THREE.Material,
    leafMat: THREE.Material,
    isPalm = false
  ) => {
    const potGeom = new THREE.CylinderGeometry(potR, potR * 0.76, potH, 16);
    geometries.push(potGeom);
    const pot = new THREE.Mesh(potGeom, potMat);
    pot.position.set(...blenderToThree(bx, by, bz + potH * 0.5));
    pot.castShadow = true;
    pot.receiveShadow = true;
    landscapeGroup.add(pot);

    if (isPalm) {
      const pr = seededRand(909);
      const frondGeom = new THREE.BoxGeometry(0.06, 0.52, 0.014);
      frondGeom.translate(0, 0.26, 0);
      geometries.push(frondGeom);
      for (let j = 0; j < 11; j++) {
        const f = new THREE.Mesh(frondGeom, leafMat);
        f.position.set(...blenderToThree(bx, by, bz + potH - 0.02));
        const yaw = (j / 11) * Math.PI * 2 + pr() * 0.3;
        const tilt = 0.35 + pr() * 0.48;
        f.rotation.set(tilt, yaw, 0, 'YXZ');
        f.scale.set(0.8 + pr() * 0.5, 0.75 + pr() * 0.48, 1);
        f.castShadow = true;
        landscapeGroup.add(f);
      }
    } else {
      addShrub(bx, by, bz + potH, potR * 1.15, 0.32, leafMat);
    }
  };

  // Black palm pot near door + garden pots matching photo
  addPotPlant(1.76, 3.62, 0.005, 0.16, 0.28, matPotBlack, matLeafGreen, true);
  addPotPlant(3.18, 0.22, 0.36, 0.14, 0.24, matPotBlack, matLeafGreen, false);
  addPotPlant(5.38, 2.95, 0.28, 0.13, 0.22, matPotMint, matLeafGreen, false);
  addPotPlant(3.32, 2.95, 0.28, 0.12, 0.20, matPotMint, matLeafRed, false);

  // Red leaf, variegated, and manicured garden shrubs
  addShrub(3.68, 2.92, 0.27, 0.25, 0.30, matLeafRed);
  addShrub(4.06, 2.86, 0.27, 0.22, 0.26, matLeafRed);
  addShrub(4.44, 2.75, 0.27, 0.28, 0.42, matLeafGreen);
  addShrub(4.86, 2.65, 0.27, 0.23, 0.34, matLeafGreen);
  addShrub(5.26, 1.32, 0.27, 0.30, 0.40, matLeafVariegata);
  addShrub(5.16, 1.12, 0.27, 0.20, 0.65, matLeafRed);
  addShrub(5.68, 0.42, 0.27, 0.24, 0.52, matLeafGreen);

  // Simple background trees (left & right matching photo framing!)
  const trunkGeom = new THREE.CylinderGeometry(0.08, 0.12, 1.0, 8);
  geometries.push(trunkGeom);
  const trees: Array<[number, number, number, number]> = [
    [-2.5, 5.4, 4.4, 1.4],
    [-4.4, 8.8, 5.4, 1.8],
    [7.2, 4.2, 4.0, 1.3],
    [7.9, 7.6, 4.9, 1.6],
    [9.4, 2.8, 3.8, 1.2],
  ];
  for (const [tx, ty, th, cr] of trees) {
    const tMesh = new THREE.Mesh(trunkGeom, matBark);
    tMesh.scale.set(1, th * 0.72, 1);
    tMesh.position.set(...blenderToThree(tx, ty, th * 0.36));
    tMesh.castShadow = true;
    landscapeGroup.add(tMesh);
    addShrub(tx, ty, th * 0.52, cr, cr * 1.1, matLeafGreen);
  }

  // =========================================================================
  // 7. COMPOSITE BLACK MATIC SCOOTER, PORCH BULB & OVERHEAD UTILITY CABLE
  // =========================================================================
  const scooter = new THREE.Group();
  const tireGeom = new THREE.CylinderGeometry(0.235, 0.235, 0.095, 20);
  tireGeom.rotateZ(Math.PI * 0.5);
  const rimGeom = new THREE.CylinderGeometry(0.14, 0.14, 0.105, 14);
  rimGeom.rotateZ(Math.PI * 0.5);
  geometries.push(tireGeom, rimGeom);

  for (const wy of [-0.58, 0.58]) {
    const tire = new THREE.Mesh(tireGeom, matRubber);
    tire.position.set(0, 0.235, -wy);
    tire.castShadow = true;
    scooter.add(tire);
    const rim = new THREE.Mesh(rimGeom, matStainless);
    rim.position.set(0, 0.235, -wy);
    scooter.add(rim);
  }
  addBlenderBox(scooter, -0.17, 0.17, -0.25, 0.32, 0.22, 0.30, matRubber, true, true, geometries);
  addBlenderBox(scooter, -0.20, 0.20, -0.78, -0.05, 0.36, 0.72, matScooterBlack, true, true, geometries);
  addBlenderBox(scooter, -0.21, 0.21, -0.68, -0.16, 0.50, 0.59, matScooterTrim, true, true, geometries);
  addBlenderBox(scooter, -0.16, 0.16, -0.74, -0.02, 0.70, 0.82, matRubber, true, true, geometries);
  addBlenderBox(scooter, -0.19, 0.19, 0.25, 0.52, 0.30, 0.94, matScooterBlack, true, true, geometries);
  addBlenderBox(scooter, -0.10, 0.10, -0.90, -0.68, 0.24, 0.52, matRubber, true, true, geometries);
  addBlenderBox(scooter, -0.11, 0.11, -0.82, -0.77, 0.62, 0.70, matTailLight, false, false, geometries);
  addBlenderBox(scooter, -0.10, 0.10, -0.89, -0.875, 0.44, 0.56, matScooterBlack, false, false, geometries);
  addBlenderBox(scooter, -0.14, 0.14, 0.28, 0.46, 0.90, 1.04, matScooterBlack, true, true, geometries);
  // Handlebar & mirrors
  const barGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.66, 10);
  barGeom.rotateZ(Math.PI * 0.5);
  geometries.push(barGeom);
  const bar = new THREE.Mesh(barGeom, matScooterBlack);
  bar.position.set(0, 0.98, -0.34);
  scooter.add(bar);
  for (const s of [-1, 1]) {
    addBlenderBox(scooter, s * 0.28 - 0.006, s * 0.28 + 0.006, 0.33, 0.34, 1.0, 1.15, matStainless, false, false, geometries);
    addBlenderBox(scooter, s * 0.30 - 0.045, s * 0.30 + 0.045, 0.32, 0.35, 1.13, 1.21, matScooterBlack, false, false, geometries);
  }
  // Exhaust
  const exhGeom = new THREE.CylinderGeometry(0.038, 0.042, 0.52, 12);
  exhGeom.rotateX(Math.PI * 0.44);
  geometries.push(exhGeom);
  const exh = new THREE.Mesh(exhGeom, matStainless);
  exh.position.set(0.20, 0.28, 0.52);
  scooter.add(exh);

  // Soft contact shadow under scooter
  const scShadowGeom = new THREE.PlaneGeometry(0.95, 1.85);
  scShadowGeom.rotateX(-Math.PI * 0.5);
  geometries.push(scShadowGeom);
  const scShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const scShadow = new THREE.Mesh(scShadowGeom, scShadowMat);
  scShadow.position.set(0, 0.015, 0);
  scooter.add(scShadow);

  scooter.position.set(...blenderToThree(0.96, 2.95, 0.006));
  scooter.rotation.y = THREE.MathUtils.degToRad(-16);
  propsGroup.add(scooter);

  // Porch ceiling lamp socket + bulb under white canopy
  const bx = 1.82;
  const by = 3.25;
  const bz = zRing - params.canopyThick;
  const sockGeom = new THREE.CylinderGeometry(0.04, 0.038, 0.09, 12);
  const bulbGeom = new THREE.SphereGeometry(0.045, 14, 10);
  geometries.push(sockGeom, bulbGeom);
  const sock = new THREE.Mesh(sockGeom, matWhite);
  sock.position.set(...blenderToThree(bx, by, bz - 0.045));
  roofExtrasGroup.add(sock);
  const bulb = new THREE.Mesh(bulbGeom, bulbMat);
  bulb.position.set(...blenderToThree(bx, by, bz - 0.11));
  roofExtrasGroup.add(bulb);

  // Overhead utility cable matching upper-right curve of the photo
  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(...blenderToThree(W - 0.08, portalY + 0.3, zCol + 0.08)),
    new THREE.Vector3(...blenderToThree(7.8, -0.4, 4.95)),
    new THREE.Vector3(...blenderToThree(11.2, -3.2, 6.95)),
  ]);
  const wireGeom = new THREE.TubeGeometry(wireCurve, 20, 0.011, 5, false);
  geometries.push(wireGeom);
  roofExtrasGroup.add(new THREE.Mesh(wireGeom, matCable));

  // =========================================================================
  // 8. LIGHTING RIG (Daylight 50° vs Golden Hour 12° + 3000K bulbs)
  // =========================================================================
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.3);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1.0;
  sunLight.shadow.camera.far = 38.0;
  sunLight.shadow.camera.left = -12;
  sunLight.shadow.camera.right = 12;
  sunLight.shadow.camera.top = 12;
  sunLight.shadow.camera.bottom = -12;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.03;
  sunLight.target.position.set(3.0, 1.5, -3.5);
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0xd9e8f6, 0x807462, 0.92);
  scene.add(hemiLight);

  const fillLight = new THREE.DirectionalLight(0xc8dcf0, 0.45);
  fillLight.position.set(14, 7, 10);
  scene.add(fillLight);

  const porchLight = new THREE.PointLight(0xffb56b, 0.2, 8.5, 1.6);
  porchLight.position.set(...blenderToThree(bx, by, bz - 0.18));
  scene.add(porchLight);

  const livingLight = new THREE.PointLight(0xffbe76, 0.0, 8.0, 1.6);
  livingLight.position.set(...blenderToThree(1.65, 5.8, 2.5));
  scene.add(livingLight);

  const bed1Light = new THREE.PointLight(0xffbe76, 0.0, 7.0, 1.6);
  bed1Light.position.set(...blenderToThree(4.55, 4.4, 2.5));
  scene.add(bed1Light);

  const bed2Light = new THREE.PointLight(0xffbe76, 0.0, 7.0, 1.6);
  bed2Light.position.set(...blenderToThree(4.55, 6.8, 2.5));
  scene.add(bed2Light);

  const applyLighting = (preset: LightingPreset, targetScene: THREE.Scene) => {
    const isGH = preset === 'golden_hour';
    const elevRad = THREE.MathUtils.degToRad(isGH ? 12 : 50);
    const dist = 20;
    // Front-left azimuth
    sunLight.position.set(
      3.0 - Math.cos(elevRad) * dist * 0.78,
      1.5 + Math.sin(elevRad) * dist,
      -3.5 + Math.cos(elevRad) * dist * 0.62
    );
    if (isGH) {
      sunLight.color.setHex(0xffa459);
      sunLight.intensity = 1.65;
      hemiLight.color.setHex(0x6e789c);
      hemiLight.groundColor.setHex(0x3a2a1d);
      hemiLight.intensity = 0.34;
      fillLight.intensity = 0.14;
      porchLight.intensity = 6.5;
      livingLight.intensity = 5.5;
      bed1Light.intensity = 4.2;
      bed2Light.intensity = 3.5;
      bulbMat.emissiveIntensity = 4.2;
      targetScene.environmentIntensity = 0.28;
      targetScene.background = textures.skyGolden;
      targetScene.fog = new THREE.Fog('#BA8660', 26, 68);
    } else {
      sunLight.color.setHex(0xfff1dc);
      sunLight.intensity = 1.55;
      hemiLight.color.setHex(0xd2e0ef);
      hemiLight.groundColor.setHex(0x706352);
      hemiLight.intensity = 0.56;
      fillLight.intensity = 0.24;
      porchLight.intensity = 0.2;
      livingLight.intensity = 0.0;
      bed1Light.intensity = 0.0;
      bed2Light.intensity = 0.0;
      bulbMat.emissiveIntensity = 0.45;
      targetScene.environmentIntensity = 0.42;
      targetScene.background = textures.skyDay;
      targetScene.fog = new THREE.Fog('#DCE2E8', 32, 78);
    }
  };

  const setViewMode = (mode: HouseViewMode) => {
    if (mode === 'cutaway') {
      roofGroup.visible = false;
      gablePeaksGroup.visible = false;
      portalGroup.visible = false;
      roofExtrasGroup.visible = false;
      upperWallsGroup.visible = false;
      propsGroup.visible = false;
      pocheGroup.visible = true;
    } else if (mode === 'no_roof') {
      roofGroup.visible = false;
      gablePeaksGroup.visible = false;
      portalGroup.visible = false;
      roofExtrasGroup.visible = false;
      upperWallsGroup.visible = true;
      propsGroup.visible = true;
      pocheGroup.visible = false;
    } else {
      roofGroup.visible = true;
      gablePeaksGroup.visible = true;
      portalGroup.visible = true;
      roofExtrasGroup.visible = true;
      upperWallsGroup.visible = true;
      propsGroup.visible = true;
      pocheGroup.visible = false;
    }
  };

  const updatePalette = (next: HouseParams) => {
    matPortal.color.set(next.colorPortal);
    matWhite.color.set(next.colorWhite);
    matTerracotta.color.set(next.colorTerracotta);
    matRoofTile.color.set(next.colorRoofTile);
  };

  applyLighting(params.lightingPreset, scene);

  return {
    root,
    roofGroup,
    upperWallsGroup,
    gablePeaksGroup,
    portalGroup,
    interiorGroup,
    sunLight,
    hemiLight,
    fillLight,
    porchLight,
    livingLight,
    bed1Light,
    bed2Light,
    bulbMat,
    applyLighting,
    setViewMode,
    updatePalette,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      scene.remove(root, sunLight, sunLight.target, hemiLight, fillLight, porchLight, livingLight, bed1Light, bed2Light);
    },
  };
}
