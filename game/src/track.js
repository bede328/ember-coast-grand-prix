// Ember Coast circuit: a sunset seaside loop built from road segments.
// Each segment carries its curve, height, roadside sprites and item boxes.
export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_W = 2150;
export const DRAW_DIST = 150;
export const CAM_H = 1180;
export const CAM_DEPTH = 0.84;
export const PLAYER_Z = CAM_H * CAM_DEPTH;

const EASE = {
  in: (a, b, t) => a + (b - a) * t * t,
  inOut: (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5),
};

export function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    itemBoxes: [],
    boostPad: 0,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2,
    fog: 0,
    clip: 0,
    looped: false,
  });
}

function addRoad(segments, enter, hold, leave, curve, dy) {
  const startY = lastY(segments);
  const endY = startY + dy * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, EASE.inOut(0, curve, n / enter), EASE.inOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, EASE.inOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, EASE.inOut(curve, 0, n / leave), EASE.inOut(startY, endY, (enter + hold + n) / total));
}

const addStraight = (s, n = 25) => addRoad(s, n, n, n, 0, 0);
const addCurve = (s, n, curve, dy = 0) => addRoad(s, n, n, n, curve, dy);
const addHill = (s, n, dy) => addRoad(s, n, n, n, 0, dy);

// Roadside dressing: palms, lanterns, rocks, banners and the grandstand.
function dressTrack(segments) {
  const total = segments.length;
  for (let i = 0; i < total; i++) {
    const seg = segments[i];
    if (i % 9 === 0) seg.sprites.push({ type: 'palm', offset: -2.4 - (i % 3) * 0.35, scale: 1 });
    if (i % 9 === 4) seg.sprites.push({ type: 'palm', offset: 2.5 + (i % 4) * 0.3, scale: 0.9 });
    if (i % 14 === 7) seg.sprites.push({ type: 'lantern', offset: -1.55, scale: 1 });
    if (i % 14 === 0 && i > 0) seg.sprites.push({ type: 'lantern', offset: 1.55, scale: 1 });
    if (i % 23 === 11) seg.sprites.push({ type: 'rock', offset: i % 46 === 11 ? -3.4 : 3.6, scale: 1.2 });
    if (i % 97 === 48) seg.sprites.push({ type: 'banner', offset: 0, scale: 1 });
    if (i >= 6 && i < 30 && i % 6 === 0) seg.sprites.push({ type: 'stand', offset: 3.1, scale: 1 });
    if (i >= 6 && i < 30 && i % 6 === 3) seg.sprites.push({ type: 'stand', offset: -3.1, scale: 1 });
  }
  // Item-box rows: three floating crates across the road, again and again.
  for (let i = 42; i < total; i += 95) {
    for (const off of [-0.58, 0, 0.58]) segments[i].itemBoxes.push({ offset: off, taken: 0 });
  }
  // Ember boost pads on the racing line out of the hairpin and the S-bend.
  for (const base of [438, 440, 618, 620]) {
    if (segments[base]) segments[base].boostPad = base % 2 === 0 ? -0.35 : 0.35;
  }
}

export function buildTrack() {
  const s = [];
  addStraight(s, 22);            // start straight past the grandstand
  addCurve(s, 26, 2.2, 6);       // rising right sweeper
  addCurve(s, 22, -3.4, 4);      // left over the headland
  addHill(s, 18, -14);           // plunge toward the beach
  addCurve(s, 30, 4.6, 0);       // long beach curve
  addStraight(s, 14);
  addCurve(s, 18, -6.0, 8);      // hairpin climb (boost pads on exit)
  addCurve(s, 20, 3.0, 10);
  addHill(s, 16, -18);           // cliff drop
  addCurve(s, 24, -2.6, 0);      // S-bend, first half
  addCurve(s, 24, 2.8, 2);       // S-bend, second half
  addStraight(s, 18);            // home straight
  // Close the loop smoothly back to the start height.
  const dy = -lastY(s) / SEG_LEN;
  addRoad(s, 16, 10, 16, -1.6, dy);
  dressTrack(s);
  return s;
}

export function findSegment(segments, z) {
  const trackLen = segments.length * SEG_LEN;
  const wrapped = ((z % trackLen) + trackLen) % trackLen;
  return segments[Math.floor(wrapped / SEG_LEN) % segments.length];
}

// A little schematic map of the whole loop for the HUD: a closed spline
// through hand-placed corners, sampled once per segment so kart dots can
// be placed by segment index.
export function trackMapPoints(segments) {
  const ctrl = [
    [0.42, 0.96], [0.78, 0.90], [0.96, 0.62], [0.80, 0.40], [0.92, 0.14],
    [0.62, 0.04], [0.38, 0.16], [0.14, 0.06], [0.04, 0.34], [0.20, 0.54],
    [0.06, 0.78], [0.22, 0.94],
  ];
  const pts = [];
  const n = segments.length;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * ctrl.length;
    const k = Math.floor(t) % ctrl.length;
    const f = t - Math.floor(t);
    const p0 = ctrl[(k + ctrl.length - 1) % ctrl.length];
    const p1 = ctrl[k];
    const p2 = ctrl[(k + 1) % ctrl.length];
    const p3 = ctrl[(k + 2) % ctrl.length];
    const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    pts.push({ x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]) });
  }
  return pts;
}
