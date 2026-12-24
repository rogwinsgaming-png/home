export type LightingPreset = 'daylight' | 'golden_hour';

export type CameraId =
  | 'CAM_Foto'
  | 'CAM_Tampak'
  | 'CAM_Kiri'
  | 'CAM_Kanan'
  | 'CAM_Detail'
  | 'CAM_Drone'
  | 'CAM_TanpaAtap'
  | 'CAM_Denah';

export interface HouseParams {
  lotWidth: number;
  lotDepth: number;
  floorZ: number;
  bathroomStep: number;
  ringBalkZ: number;
  colTopZ: number;
  ridgeZ: number;
  wallThick: number;
  portalWidth: number;
  portalFrontY: number;
  canopyThick: number;
  dadoHeight: number;
  livingFrontY: number;
  bed1FrontY: number;
  colorPortal: string;
  colorWhite: string;
  colorTerracotta: string;
  colorRoofTile: string;
  colorMahogany: string;
  lightingPreset: LightingPreset;
  hdriPath: string;
  samples: number;
  resX: number;
  resY: number;
  cutawayZ: number;
  useGeoNodesGrass: boolean;
}

export const DEFAULT_HOUSE_PARAMS: HouseParams = {
  lotWidth: 6.0,
  lotDepth: 10.0,
  floorZ: 0.25,
  bathroomStep: -0.05,
  ringBalkZ: 3.2,
  colTopZ: 3.7,
  ridgeZ: 5.8,
  wallThick: 0.15,
  portalWidth: 0.55,
  portalFrontY: 2.6,
  canopyThick: 0.15,
  dadoHeight: 1.0,
  livingFrontY: 4.0,
  bed1FrontY: 3.2,
  colorPortal: '#8A6D32',
  colorWhite: '#ECEBE6',
  colorTerracotta: '#A0592F',
  colorRoofTile: '#44474D',
  colorMahogany: '#4A1F14',
  lightingPreset: 'daylight',
  hdriPath: '//hdri/partly_cloudy_sky_4k.hdr',
  samples: 512,
  resX: 3200,
  resY: 2400,
  cutawayZ: 1.5,
  useGeoNodesGrass: true,
};

export interface RoomSpec {
  id: string;
  name: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  floorOffset: number;
  labelColor: string;
}

export const ROOM_SPECS: RoomSpec[] = [
  {
    id: 'carport',
    name: 'Carport',
    x0: 0.0,
    x1: 3.0,
    y0: 0.0,
    y1: 4.0,
    floorOffset: -0.25,
    labelColor: '#6B7280',
  },
  {
    id: 'taman',
    name: 'Taman Depan',
    x0: 3.0,
    x1: 6.0,
    y0: 0.0,
    y1: 3.2,
    floorOffset: -0.1,
    labelColor: '#4E6B3C',
  },
  {
    id: 'r_tamu',
    name: 'R. Tamu',
    x0: 0.0,
    x1: 3.0,
    y0: 4.0,
    y1: 8.0,
    floorOffset: 0.0,
    labelColor: '#1B1C1E',
  },
  {
    id: 'k_tidur_1',
    name: 'K. Tidur 1',
    x0: 3.0,
    x1: 6.0,
    y0: 3.2,
    y1: 5.6,
    floorOffset: 0.0,
    labelColor: '#1B1C1E',
  },
  {
    id: 'k_tidur_2',
    name: 'K. Tidur 2',
    x0: 3.0,
    x1: 6.0,
    y0: 5.6,
    y1: 8.0,
    floorOffset: 0.0,
    labelColor: '#1B1C1E',
  },
  {
    id: 'dapur',
    name: 'Dapur',
    x0: 0.0,
    x1: 4.2,
    y0: 8.0,
    y1: 10.0,
    floorOffset: 0.0,
    labelColor: '#1B1C1E',
  },
  {
    id: 'k_mandi',
    name: 'K. Mandi',
    x0: 4.2,
    x1: 6.0,
    y0: 8.0,
    y1: 10.0,
    floorOffset: -0.05,
    labelColor: '#1B1C1E',
  },
];

export interface CameraSpec {
  id: CameraId;
  label: string;
  description: string;
  type: 'perspective' | 'orthographic';
  lensMm: number;
  orthoScale?: number;
  shiftY?: number;
  /** Blender Z-up world coordinates */
  blenderPos: [number, number, number];
  /** Blender Z-up world target */
  blenderTarget: [number, number, number];
  hideRoof?: boolean;
  isCutaway?: boolean;
}

export const CAMERA_SPECS: CameraSpec[] = [
  {
    id: 'CAM_Foto',
    label: 'Foto',
    description: '35 mm, level, shift_y 0,08, rasio 4:3 — cocok dengan foto eksisting',
    type: 'perspective',
    lensMm: 35,
    shiftY: 0.08,
    blenderPos: [3.0, -7.4, 1.6],
    blenderTarget: [3.0, 2.8, 1.6],
  },
  {
    id: 'CAM_Tampak',
    label: 'Tampak',
    description: 'Ortografik depan lurus untuk verifikasi terhadap gambar kerja AR-03',
    type: 'orthographic',
    lensMm: 50,
    orthoScale: 8.8,
    blenderPos: [3.0, -10.5, 2.85],
    blenderTarget: [3.0, 3.0, 2.85],
  },
  {
    id: 'CAM_Kiri',
    label: '3/4 Kiri',
    description: 'Perspektif 3/4 depan kiri, 35 mm',
    type: 'perspective',
    lensMm: 35,
    blenderPos: [-3.8, -5.8, 2.1],
    blenderTarget: [2.8, 3.4, 2.1],
  },
  {
    id: 'CAM_Kanan',
    label: '3/4 Kanan',
    description: 'Perspektif 3/4 depan kanan, 35 mm',
    type: 'perspective',
    lensMm: 35,
    blenderPos: [9.8, -5.8, 2.1],
    blenderTarget: [3.1, 3.2, 2.1],
  },
  {
    id: 'CAM_Detail',
    label: 'Detail',
    description: 'Tele 70 mm menyorot pintu kayu, jendela, handle stainless & tekstur dinding',
    type: 'perspective',
    lensMm: 70,
    blenderPos: [2.25, -1.65, 1.38],
    blenderTarget: [2.05, 4.0, 1.35],
  },
  {
    id: 'CAM_Drone',
    label: 'Drone',
    description: 'Sudut udara 28 mm dari depan atas memperlihatkan genteng & proporsi lahan',
    type: 'perspective',
    lensMm: 28,
    blenderPos: [-4.6, -8.8, 9.4],
    blenderTarget: [3.1, 4.6, 2.1],
  },
  {
    id: 'CAM_TanpaAtap',
    label: 'Tanpa Atap',
    description: 'Perspektif 3/4 udara tanpa atap & rangka atas untuk melihat seluruh dinding utuh & interior',
    type: 'perspective',
    lensMm: 28,
    blenderPos: [-3.8, -5.8, 10.8],
    blenderTarget: [3.0, 5.2, 1.3],
    hideRoof: true,
  },
  {
    id: 'CAM_Denah',
    label: 'Denah',
    description: 'Ortografik atas, potongan Z = +1,50 m (atap disembunyikan) sesuai AR-01',
    type: 'orthographic',
    lensMm: 50,
    orthoScale: 13.0,
    blenderPos: [3.0, 5.0, 14.0],
    blenderTarget: [3.0, 5.0, 0.25],
    isCutaway: true,
  },
];

/**
 * Compute symmetrical gable roof pitch in degrees from house dimensions.
 */
export function computeRoofPitchDeg(params: HouseParams): number {
  const halfSpan = params.lotWidth / 2;
  const rise = params.ridgeZ - params.colTopZ;
  return (Math.atan2(rise, halfSpan) * 180) / Math.PI;
}

/**
 * Compute slope length of one gable roof plane (from X=0 to X=lotWidth/2).
 */
export function computeRoofSlopeLength(params: HouseParams): number {
  const halfSpan = params.lotWidth / 2;
  const rise = params.ridgeZ - params.colTopZ;
  return Math.hypot(halfSpan, rise);
}

/**
 * Convert Blender Z-up coordinate (x right, y back/north, z up)
 * to Three.js Y-up coordinate (x right, y up, z toward viewer).
 *
 * Notice:
 *   Blender (0, 0, 0) = front-left lot corner
 *   Blender +X = right  -> Three.js +X
 *   Blender +Y = back   -> Three.js -Z
 *   Blender +Z = up     -> Three.js +Y
 */
export function blenderToThree(
  bx: number,
  by: number,
  bz: number
): [number, number, number] {
  return [bx === 0 ? 0 : bx, bz === 0 ? 0 : bz, by === 0 ? 0 : -by];
}

/**
 * Compute vertical FOV (degrees) for a 36mm full-frame sensor (4:3 aspect -> sensor height 27mm).
 */
export function focalLengthToVerticalFov(lensMm: number, sensorWidthMm = 36, aspect = 4 / 3): number {
  const sensorHeightMm = sensorWidthMm / aspect;
  return (2 * Math.atan(sensorHeightMm / (2 * lensMm)) * 180) / Math.PI;
}

/**
 * Compute room area in square meters.
 */
export function roomAreaM2(room: RoomSpec): number {
  return (room.x1 - room.x0) * (room.y1 - room.y0);
}

export interface ReferenceAsset {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  src: string;
  notes: string[];
}

export const REFERENCE_ASSETS: ReferenceAsset[] = [
  {
    id: 'foto',
    code: 'FOTO',
    title: 'Foto Eksisting',
    subtitle: 'Acuan utama warna, material, taman depan, dan detail fasad',
    src: './assets/aistudio/WhatsApp_Image_2026-12-24_at_21.19.53_a1f55950.jpeg',
    notes: [
      'Portal emas-zaitun (#8A6D32) menyatu 2 kolom + 2 bidang miring',
      'Sisi kanan: 6 tali air vertikal (termasuk sudut & tepi kolom) + 1 horizontal pada +3,20 m',
      'Taman depan berumput rendah (3–8 cm) dengan bak beton ekspos & saluran air',
      'Motor matic hitam parkir miring di sisi kiri carport & pot palem di dekat pintu',
    ],
  },
  {
    id: 'ar01',
    code: 'AR-01',
    title: 'Denah Lantai 1 (Skala 1:100)',
    subtitle: 'Acuan tata ruang dalam, posisi bukaan, dan perabot CAM_Denah',
    src: './assets/aistudio/Gemini_Generated_Image_9346b2e6a99b72e1_da1a424c.jpeg',
    notes: [
      'Lahan 6,00 × 10,00 m dengan zonasi carport, taman/teras, R. tamu, 2 K. tidur, dapur, K. mandi',
      'R. tamu berisi sofa L, meja kopi, dan credenza TV pada dinding partisi dapur',
      'K. tidur 1 & 2 masing-masing berisi ranjang ganda, lemari pakaian, dan nakas',
      'Dapur berbentuk L dengan sink & kompor 2 tungku + kulkas; K. mandi memiliki kloset, wastafel, & shower',
    ],
  },
  {
    id: 'ar03',
    code: 'AR-03',
    title: 'Tampak Depan (Skala 1:100)',
    subtitle: 'Acuan elevasi struktur, kemiringan atap, dan pembanding CAM_Tampak',
    src: './assets/aistudio/Gemini_Generated_Image_9346b2e6a99b72e1__1__5fac83da.jpeg',
    notes: [
      'Elevasi: muka tanah ±0,00 · lantai/teras +0,25 · ring balk +3,20 · puncak kolom +3,70 · nok +5,80',
      'Kemiringan atap pelana simetris atan(2,10 / 3,00) = 34,99° (±35°)',
      'Overstek genteng ±0,20 m ke samping & depan terhadap bidang listplank/portal',
      'Tali air kanan membagi segitiga fasad atas menjadi panel-panel vertikal proporsional',
    ],
  },
];

export interface AssumptionItem {
  category: string;
  title: string;
  detail: string;
  source: string;
}

export const ASSUMPTION_ITEMS: AssumptionItem[] = [
  {
    category: 'Dimensi Ruang',
    title: 'Kedalaman K. Tidur 1, K. Tidur 2, dan K. Mandi',
    detail:
      'Gambar AR-01 menulis 2,50 m + 2,50 m + 1,80 m, namun spesifikasi brief menetapkan K. Tidur 1 Y=3,2–5,6 (2,40 m), K. Tidur 2 Y=5,6–8,0 (2,40 m), dan K. Mandi Y=8,0–10,0 (2,00 m). Script memakai angka eksplisit brief sebagai variabel utama di bagian atas agar mudah disesuaikan.',
    source: 'Brief vs AR-01',
  },
  {
    category: 'Taman vs Teras',
    title: 'Area depan kanan menggunakan taman rumput sesuai foto',
    detail:
      'AR-01 menampilkan teras keramik dengan 2 kursi dan meja bundar, tetapi foto eksisting menunjukkan taman rumput hijau dengan bak taman beton ekspos rendah. Sesuai aturan prioritas ("taman dan detail fasad mengikuti foto"), model membangun taman rumput.',
    source: 'Foto Eksisting',
  },
  {
    category: 'Elevasi Lantai',
    title: 'Lantai utama +0,25 m dan K. Mandi +0,20 m (−0,05 relatif)',
    detail:
      'Tampak AR-03 dan brief menetapkan lantai rumah & teras +0,25 m di atas muka tanah. Selisih elevasi kamar mandi −0,05 m dari AR-01 diterapkan sebagai penurunan lantai ke +0,20 m.',
    source: 'AR-03 & AR-01',
  },
  {
    category: 'Tali Air Fasad Kanan',
    title: '6 tali air vertikal + 1 horizontal',
    detail:
      'Tali air horizontal berada tepat pada ring balk Z=+3,20 m. Enam tali air vertikal dibagi rata pada bidang segitiga kanan dari X=3,00 m (sudut dinding) hingga X=5,45 m (tepi dalam kolom kanan), mengikuti garis atap miring.',
    source: 'Foto & AR-03',
  },
  {
    category: 'Bukaan Depan',
    title: 'Pintu & jendela kiri serta jendela tinggi kanan',
    detail:
      'Unit kiri di Y=4,00 m terdiri dari 2 daun jendela vertikal berpanel bawah (total lebar ±0,95 m) yang menyatu langsung dengan pintu kayu solid 0,90 × 2,20 m. Jendela kanan di Y=3,20 m berukuran 0,60 × 2,00 m pada X=4,65–5,25 m (menyisakan jarak ±0,20 m dari kolom kanan).',
    source: 'Foto Eksisting',
  },
  {
    category: 'Privasi & Detail Non-Teks',
    title: 'Plat nomor rumah dan plat motor tanpa teks asli',
    detail:
      'Plat nomor rumah di dekat sudut dinding kanan dimodelkan sebagai pelat metal brushed polos tanpa angka/teks asli. Motor matic hitam di carport dibuat prosedural tanpa merek maupun nomor polisi asli.',
    source: 'Ketentuan Brief',
  },
  {
    category: 'Lingkungan & Pencahayaan',
    title: 'Fallback Sky Texture untuk HDRI eksternal',
    detail:
      'Karena jalur file HDRI lokal berbeda di tiap komputer, variabel HDRI_PATH disediakan di awal script; bila file tidak ditemukan, Blender otomatis memakai Sky Texture (Nishita) dengan elevasi 50° (siang) atau 12° (golden hour).',
    source: 'Blender 4.x',
  },
];

export interface ComparisonItem {
  element: string;
  photoStatus: string;
  modelStatus: string;
  match: 'Cocok' | 'Sedikit Berbeda' | 'Penyesuaian Sengaja';
  note: string;
}

export const CAM_FOTO_COMPARISON: ComparisonItem[] = [
  {
    element: 'Siluet Portal & Kemiringan Atap',
    photoStatus: 'Portal emas-zaitun simetris dengan sudut ±35° dan muka ±0,55 m',
    modelStatus: 'Kolom X=0..0,55 & 5,45..6,00, puncak kolom +3,70, nok +5,80 (34,99°)',
    match: 'Cocok',
    note: 'Perspektif CAM_Foto (35 mm, pos 3,0 / -7,4 / 1,6, shift_y 0,08) sejajar dengan foto.',
  },
  {
    element: 'Tali Air Dinding Kanan',
    photoStatus: '1 garis horizontal di +3,20 m + pembagian panel vertikal ke atas atap',
    modelStatus: '1 tali air horizontal + 6 tali air vertikal (termasuk tepi sudut & tepi kolom)',
    match: 'Cocok',
    note: 'Ketebalan groove 2,5 cm dimodelkan sebagai strip/coakan emas-zaitun agar menangkap bayangan.',
  },
  {
    element: 'Dinding Bawah Terakota',
    photoStatus: 'Warna coklat terakota menyambung di fasad kanan & dinding teras kiri',
    modelStatus: 'Lis bawah #A0592F setinggi 1,00 m menerus ke dinding kanan, belakang teras & sisi kiri',
    match: 'Cocok',
    note: 'Tinggi 1,00 m sejajar dengan palang horizontal bawah pada kusen jendela kanan & kiri.',
  },
  {
    element: 'Kanopi, Lampu, & Box Meteran',
    photoStatus: 'Kanopi putih datar + 1 bohlam + meteran dengan kabel melengkung hitam',
    modelStatus: 'Plat beton putih tebal 0,15 m di +3,20 m, bohlam gantung di tengah, meteran + pipa kabel',
    match: 'Cocok',
    note: 'Lampu teras menyala hangat 3000K pada varian Golden Hour.',
  },
  {
    element: 'Detail Genteng Beton Flat',
    photoStatus: 'Genteng flat abu gelap berundak dengan bubungan setengah bulat di nok',
    modelStatus: 'Genteng per keping ber-overlap dengan bubungan & overstek depan Y=2,48 m',
    match: 'Cocok',
    note: 'Geometri nyata memberikan siluet gigi genteng halus pada tepi miring portal.',
  },
  {
    element: 'Carport, Ramp & Saluran Air',
    photoStatus: 'Rabat beton ber-nat grid, ramp lebar 3 m, saluran air terbuka di depan taman',
    modelStatus: 'Rabat beton grid 3×4, ramp ke jalan beton, saluran air U di Y=-0,60..0,00',
    match: 'Cocok',
    note: 'Skala nat dan tekstur beton ekspos dengan variasi roughness sesuai foto.',
  },
  {
    element: 'Vegetasi Taman & Latar',
    photoStatus: 'Rumput alami, tanaman daun merah, variegata, pohon pisang & rumah tetangga',
    modelStatus: 'Hanya 1 rumah utama (tanpa box bangunan tetangga kiri/kanan), taman depan & pepohonan ringan',
    match: 'Penyesuaian Sengaja',
    note: 'Box bangunan tetangga kiri/kanan dihilangkan agar fokus penuh pada satu rumah.',
  },
  {
    element: 'Plat Nomor & Motor Matic',
    photoStatus: 'Motor matic hitam dengan stiker/plat asli & nomor rumah bertuliskan teks',
    modelStatus: 'Motor matic hitam polos tanpa merek/plat asli; plat rumah metal polos tanpa teks',
    match: 'Penyesuaian Sengaja',
    note: 'Dihilangkan dengan sengaja demi privasi dan kepatuhan pada brief.',
  },
  {
    element: 'Kabel Udara & Kondisi Langit',
    photoStatus: 'Kabel hitam melengkung ke kanan atas pada langit berawan terang merata',
    modelStatus: 'Kurva kabel catenary menuju kanan atas; Sky Texture Nishita + opsi HDRI berawan',
    match: 'Sedikit Berbeda',
    note: 'Awan tipis pada foto asli paling akurat direplikasi saat HDRI_PATH diisi file HDR berawan.',
  },
];
