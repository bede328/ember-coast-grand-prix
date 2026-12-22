// The eight racers: names, colours and driving temperaments are our own.
export const RACERS = [
  { name: 'YOU',   body: '#ff8c2e', trim: '#c22e1f', helmet: '#fff4d6', skill: 1.0 },
  { name: 'MIRA',  body: '#2ec4b6', trim: '#0b5d56', helmet: '#eafffb', skill: 1.018 },
  { name: 'JUNO',  body: '#ef476f', trim: '#7c1030', helmet: '#ffe3ec', skill: 1.008 },
  { name: 'PIKE',  body: '#4cc9f0', trim: '#144d73', helmet: '#e3f6ff', skill: 0.998 },
  { name: 'SABLE', body: '#9b5de5', trim: '#3d1663', helmet: '#f1e4ff', skill: 0.988 },
  { name: 'ORIN',  body: '#f4842c', trim: '#7a3200', helmet: '#ffecd9', skill: 0.978 },
  { name: 'WREN',  body: '#7bc950', trim: '#2c5a12', helmet: '#eefbe0', skill: 0.968 },
  { name: 'TALO',  body: '#f1fa8c', trim: '#8a7d1c', helmet: '#fffbe0', skill: 0.958 },
];

export function makeKart(index, gridSlot) {
  // Grid: two columns, staggered rows ahead of the start line; you start last.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -0.42 : 0.42;
  return {
    index,
    ...RACERS[index],
    isPlayer: index === 0,
    z: 1400 - row * 620,          // distance along the track from the line
    x: col,
    speed: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    spin: 0,                      // seconds of spin-out left
    boost: 0,                     // seconds of boost left
    shield: 0,
    comet: 0,
    item: null,
    itemTimer: 4 + index * 1.7,   // AI item cadence
    wobble: index * 1.93,         // phase for the racing-line wander
    drift: 0,
    place: gridSlot + 1,
    number: gridSlot + 1,
  };
}

export function makeGrid() {
  // Player in slot 8 (last row), rivals filling the rows ahead.
  const karts = [makeKart(0, 7)];
  for (let i = 1; i < 8; i++) karts.push(makeKart(i, i - 1));
  return karts;
}

// Total race distance, the one number positions are ranked by.
export function progressOf(kart, trackLen) {
  return (kart.lap - 1) * trackLen + kart.z;
}

export function rankKarts(karts, trackLen) {
  const sorted = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return progressOf(b, trackLen) - progressOf(a, trackLen);
  });
  sorted.forEach((k, i) => { k.place = i + 1; });
  return sorted;
}

// Rival driving: a wandering racing line, gentle rubber-banding so the
// pack stays in sight, and a lift for the sharpest curves.
export function driveAI(kart, dt, ctx) {
  const { curve, playerProgress, trackLen, maxSpeed, time } = ctx;
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - maxSpeed * 1.6 * dt);
    return;
  }
  const gap = progressOf(kart, trackLen) - playerProgress;
  const rubber = Math.max(-0.045, Math.min(0.055, -gap / 90000));
  let target = maxSpeed * (kart.skill + rubber);
  if (Math.abs(curve) > 4.2) target *= 0.82;
  else if (Math.abs(curve) > 2.8) target *= 0.92;
  if (kart.boost > 0) { kart.boost -= dt; target = maxSpeed * 1.38; }
  if (kart.comet > 0) { kart.comet -= dt; target = maxSpeed * 1.3; }
  const accel = kart.speed < target ? maxSpeed * 0.34 : maxSpeed * 1.1;
  kart.speed += Math.sign(target - kart.speed) * Math.min(Math.abs(target - kart.speed), accel * dt);
  const line = Math.sin(time * 0.35 + kart.wobble) * 0.55 - curve * 0.055;
  kart.x += Math.max(-1.15, Math.min(1.15, line - kart.x)) * dt * 1.5;
  kart.x = Math.max(-0.92, Math.min(0.92, kart.x));
}
