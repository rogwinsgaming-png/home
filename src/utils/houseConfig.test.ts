import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_SPECS,
  DEFAULT_HOUSE_PARAMS,
  ROOM_SPECS,
  blenderToThree,
  computeRoofPitchDeg,
  computeRoofSlopeLength,
  focalLengthToVerticalFov,
  roomAreaM2,
} from './houseConfig';
import { generateBlenderScript } from './blenderScriptGenerator';

test('roof pitch is approximately 35 degrees matching AR-03', () => {
  const pitch = computeRoofPitchDeg(DEFAULT_HOUSE_PARAMS);
  assert.ok(Math.abs(pitch - 34.992) < 0.05, `Expected ~35 deg, got ${pitch}`);
});

test('roof slope length matches Pythagorean theorem', () => {
  const slope = computeRoofSlopeLength(DEFAULT_HOUSE_PARAMS);
  assert.ok(Math.abs(slope - Math.hypot(3.0, 2.1)) < 0.001);
});

test('blenderToThree maps Blender Z-up to Three.js Y-up accurately', () => {
  assert.deepEqual(blenderToThree(3.0, 4.0, 5.8), [3.0, 5.8, -4.0]);
  assert.deepEqual(blenderToThree(0, 0, 0), [0, 0, 0]);
});

test('all 8 cameras including CAM_TanpaAtap exist with expected names', () => {
  const ids = CAMERA_SPECS.map((c) => c.id);
  for (const name of [
    'CAM_Foto',
    'CAM_Tampak',
    'CAM_Kiri',
    'CAM_Kanan',
    'CAM_Detail',
    'CAM_Drone',
    'CAM_TanpaAtap',
    'CAM_Denah',
  ]) {
    assert.ok(ids.includes(name as typeof ids[number]), `Missing camera ${name}`);
  }
  const foto = CAMERA_SPECS.find((c) => c.id === 'CAM_Foto')!;
  assert.equal(foto.lensMm, 35);
  assert.deepEqual(foto.blenderPos, [3.0, -7.4, 1.6]);
  assert.equal(foto.shiftY, 0.08);
});

test('room areas sum to 60 m2 lot minus overlaps (non-negative)', () => {
  const interior = ROOM_SPECS.filter((r) => !['carport', 'taman'].includes(r.id));
  const livingPlusRooms = interior.reduce((acc, r) => acc + roomAreaM2(r), 0);
  // Living(12) + Bed1(7.2) + Bed2(7.2) + Kitchen(8.4) + Bath(3.6) = 38.4 m2
  assert.ok(Math.abs(livingPlusRooms - 38.4) < 0.01, `Got ${livingPlusRooms}`);
});

test('vertical FOV matches 36mm sensor at 4:3 for 35mm lens', () => {
  const fov = focalLengthToVerticalFov(35, 36, 4 / 3);
  assert.ok(fov > 40 && fov < 45, `Unexpected vertical FOV: ${fov}`);
});

test('generated Blender 4.x script contains all required sections, materials, and cameras', () => {
  const script = generateBlenderScript(DEFAULT_HOUSE_PARAMS);
  for (const token of [
    'import bpy',
    'import bmesh',
    '#8A6D32',
    '#ECEBE6',
    '#A0592F',
    '#44474D',
    '#4A1F14',
    'Transmission Weight',
    'Specular IOR Level',
    'AgX',
    'OPENIMAGEDENOISE',
    'NISHITA',
    'MULTIPLE_SCATTERING',
    'aerosol_density',
    'HDRI_PATH',
    'GeometryNodeDistributePointsOnFaces',
    'CAM_Foto',
    'CAM_Tampak',
    'CAM_Kiri',
    'CAM_Kanan',
    'CAM_Detail',
    'CAM_Drone',
    'CAM_TanpaAtap',
    'CAM_Denah',
    '00_Site_Context',
    '01_Structure_Walls',
    '02_Portal_Roof',
    '03_Doors_Windows',
    '04_Interior_Furniture',
    '05_Landscape_Grass',
    '06_Props_Scooter',
    '07_Lighting',
    '08_Cameras',
    'TaliAir_H_01',
    'TaliAir_V_0',
    'Scooter_Matic_Black',
    'set_no_roof_view',
    'render_all_cameras',
  ]) {
    assert.ok(script.includes(token), `Generated script missing token: ${token}`);
  }
  assert.ok(!script.includes('Neighbor_Left_Wall'), 'Neighbor left box should be removed');
  assert.ok(!script.includes('Neighbor_Right_Wall'), 'Neighbor right box should be removed');
  assert.ok(!script.includes('Neighbor_Rear_Fence'), 'Neighbor rear fence should be removed');
});

test('golden_hour preset updates script variables dynamically', () => {
  const gh = generateBlenderScript({
    ...DEFAULT_HOUSE_PARAMS,
    lightingPreset: 'golden_hour',
    samples: 256,
  });
  assert.ok(gh.includes('LIGHTING_PRESET = "golden_hour"'));
  assert.ok(gh.includes('RENDER_SAMPLES = 256'));
});
