// Ember Coast Grand Prix — a complete kart racer: 8 karts on a grid,
// 3 laps of a sunset seaside loop, drift mini-turbos, comeback items,
// a finish line you can cross first, and a results table.
// Static files only: no network, no assets, all art and sound in code.
import { buildTrack, findSegment, trackMapPoints, SEG_LEN, PLAYER_Z } from './track.js';
import { makeGrid, driveAI, rankKarts, progressOf } from './karts.js';
import { ITEMS, rollItem, useItem, spinKart } from './items.js';
import { drawWorld, W, H } from './render.js';
import { drawHud, drawCountdown, drawResults } from './hud.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';

const MAX_SPEED = SEG_LEN * 47;      // ~168 km/h on the HUD
const LAPS = 3;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundEngine();

function newRace() {
  const segments = buildTrack();
  const karts = makeGrid();
  return {
    segments,
    trackLen: segments.length * SEG_LEN,
    mapPoints: trackMapPoints(segments),
    karts,
    player: karts[0],
    position: 0,                 // camera distance along the track
    laps: LAPS,
    maxSpeed: MAX_SPEED,
    phase: 'countdown',          // countdown -> race -> finished
    countdown: 3.2,
    counted: 4,
    time: 0,
    raceTime: 0,
    lapStart: 0,
    bestLap: 0,
    steerVisual: 0,
    driftCharge: 0,
    offroad: false,
    orbs: [],
    slicks: [],
    particles: [],
    confetti: [],
    skyOffset: 0,
    hillOffset: 0,
    message: '',
    messageUntil: 0,
    warning: '',
    warningUntil: 0,
    results: null,
    shot: null,
  };
}

let state = newRace();

function say(text, seconds = 2.1) {
  state.message = text;
  state.messageAt = state.time;
  state.messageUntil = state.time + seconds;
}

function warn(text) {
  state.warning = text;
  state.warningUntil = state.time + 1.4;
}

function spawnParticles(x, y, color, n, spread = 60) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * 18,
      r: 3 + Math.random() * 9,
      color,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
    });
  }
  if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
}

// Wrap a kart's z into the track and count laps at the start line.
function advanceKart(kart, dt) {
  const before = kart.z;
  kart.z += kart.speed * dt;
  if (kart.z >= state.trackLen) {
    kart.z -= state.trackLen;
    kart.lap += 1;
    if (kart.lap > LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
      if (kart.isPlayer) finishRace();
      else if (kart.place === 1) say(`${kart.name} FINISHES FIRST!`);
    } else if (kart.isPlayer && state.phase === 'race') {
      const lapTime = state.raceTime - state.lapStart;
      state.lapStart = state.raceTime;
      if (kart.lap > 1 && (state.bestLap === 0 || lapTime < state.bestLap)) state.bestLap = lapTime;
      if (kart.lap === LAPS) { say('FINAL LAP!'); sound.lap(); }
      else if (kart.lap > 1) { say(`LAP ${kart.lap} — ${kart.place}${['st','nd','rd'][kart.place-1] || 'th'} place`); sound.lap(); }
    }
  }
  if (before < 0 && kart.z >= 0 && kart.lap === 1) kart.lap = 1;
  kart.segIndex = findSegment(state.segments, kart.z).index;
}

function finishRace() {
  state.phase = 'finished';
  const ranked = rankKarts(state.karts, state.trackLen);
  const mine = progressOf(state.player, state.trackLen);
  state.results = ranked.map(k => ({
    name: k.name, body: k.body, isPlayer: k.isPlayer, place: k.place,
    finished: k.finished, finishTime: k.finishTime,
    gap: (mine - progressOf(k, state.trackLen)) / 8200,
  }));
  sound.fanfare();
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x: Math.random() * W, y: -20 - Math.random() * 240,
      vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 110,
      r: 3 + Math.random() * 5,
      color: ['#ffd23f', '#2ec4b6', '#ef476f', '#4cc9f0', '#f4842c'][i % 5],
      rot: Math.random() * 6.28,
    });
  }
}

function applyItemEvent(ev) {
  if (!ev) return;
  if (ev.kind === 'boost' && ev.kart.isPlayer) { sound.boost(); say('EMBER BOOST!'); }
  if (ev.kind === 'shield' && ev.kart.isPlayer) { sound.blocked(); say('AEGIS BUBBLE UP'); }
  if (ev.kind === 'comet' && ev.kart.isPlayer) { sound.boost(); say('COMET CROWN!'); }
  if (ev.kind === 'slick') {
    state.slicks.push({ z: ((ev.z % state.trackLen) + state.trackLen) % state.trackLen, x: ev.x, owner: ev.kart, age: 0 });
    if (ev.kart.isPlayer) say('TAR SLICK DROPPED');
  }
  if (ev.kind === 'orb') {
    state.orbs.push({
      z: ((ev.z % state.trackLen) + state.trackLen) % state.trackLen,
      x: ev.x, owner: ev.kart, target: ev.target, speed: MAX_SPEED * 1.55, age: 0,
    });
    if (ev.kart.isPlayer) { sound.orbLaunch(); say(ev.target ? `SEEKER ORB → ${ev.target.name}!` : 'SEEKER ORB AWAY!'); }
    else if (ev.target && ev.target.isPlayer) warn('⚠ SEEKER ORB INCOMING!');
  }
}

function hitKart(kart, sourceName) {
  const outcome = spinKart(kart, sourceName);
  if (outcome === 'spun') {
    sound.spin();
    if (kart.isPlayer) say('SPUN OUT!');
    else say(`${kart.name} SPUN OUT!`);
  } else if (outcome === 'blocked') {
    sound.blocked();
    if (kart.isPlayer) say('SHIELD BLOCKED IT!');
    else say(`${kart.name}'S SHIELD BLOCKED IT`);
  }
  return outcome;
}

function updatePlayer(dt, pressed) {
  const p = state.player;
  const seg = findSegment(state.segments, state.position + PLAYER_Z);
  const speedPct = p.speed / MAX_SPEED;
  const steer = state.phase === 'race' ? input.steer() : 0;
  state.steerVisual += (steer - state.steerVisual) * Math.min(1, dt * 10);

  if (p.spin > 0) {
    p.spin -= dt;
    p.speed = Math.max(0, p.speed - MAX_SPEED * 1.7 * dt);
    p.drift = 0;
  } else if (state.phase === 'race') {
    const dx = dt * 2.05 * Math.min(1, speedPct * 2.4 + 0.12);
    const wantDrift = input.drift && steer !== 0 && speedPct > 0.42;
    if (wantDrift) {
      p.drift = steer;
      state.driftCharge = Math.min(1.25, state.driftCharge + dt * 0.62);
      spawnParticles(W / 2 - steer * 66, H - 42, state.driftCharge >= 1 ? '#7df9e8' : '#e8e2d4', 2, 26);
    } else {
      if (p.drift !== 0 && state.driftCharge >= 0.55) {
        p.boost = Math.max(p.boost, state.driftCharge >= 1 ? 1.5 : 0.85);
        sound.boost();
        say(state.driftCharge >= 1 ? 'MINI-TURBO!' : 'DRIFT BOOST!');
      }
      p.drift = 0;
      state.driftCharge = Math.max(0, state.driftCharge - dt * 2.2);
    }
    p.x += steer * dx * (p.drift !== 0 ? 1.35 : 1);
    p.x -= dx * speedPct * seg.curve * 0.30;   // centrifugal pull
    state.skyOffset += seg.curve * speedPct * dt * 26;
    state.hillOffset += seg.curve * speedPct * dt * 11;

    state.offroad = Math.abs(p.x) > 1.02;
    let target = MAX_SPEED;
    if (p.boost > 0) { p.boost -= dt; target = MAX_SPEED * 1.42; }
    if (p.comet > 0) { p.comet -= dt; target = Math.max(target, MAX_SPEED * 1.34); }
    if (state.offroad && p.comet <= 0) target = Math.min(target, MAX_SPEED * 0.34);
    if (p.drift !== 0) target = Math.min(target, MAX_SPEED * 0.94);
    if (input.up || state.shot) {
      const accel = MAX_SPEED * (p.boost > 0 ? 0.85 : 0.42);
      p.speed += Math.sign(target - p.speed) * Math.min(Math.abs(target - p.speed), accel * dt);
    } else if (input.down) {
      p.speed = Math.max(0, p.speed - MAX_SPEED * 1.15 * dt);
    } else {
      p.speed = Math.max(0, p.speed - MAX_SPEED * 0.16 * dt);
    }
    p.x = Math.max(-2.1, Math.min(2.1, p.x));
    if (p.shield > 0) p.shield -= dt;

    if (pressed.item && p.item) applyItemEvent(useItem(p, state.karts, state.trackLen, progressOf));
  } else if (state.phase === 'finished') {
    p.speed = Math.max(MAX_SPEED * 0.32, p.speed - MAX_SPEED * 0.2 * dt);
    if (p.boost > 0) p.boost -= dt;
  }

  const startPosition = state.position;
  state.position = (state.position + p.speed * dt) % state.trackLen;
  if (state.position < 0) state.position += state.trackLen;
  p.z = (state.position + PLAYER_Z) % state.trackLen;
  // Crossing the line: position wrapped past the end of the track.
  if (state.phase === 'race' && p.speed > 0 && state.position < startPosition - state.trackLen / 2) {
    p.lap += 1;
    if (p.lap > LAPS && !p.finished) {
      p.finished = true;
      p.finishTime = state.raceTime;
      finishRace();
    } else if (p.lap <= LAPS) {
      const lapTime = state.raceTime - state.lapStart;
      state.lapStart = state.raceTime;
      if (p.lap > 1 && (state.bestLap === 0 || lapTime < state.bestLap)) state.bestLap = lapTime;
      if (p.lap === LAPS) { say('FINAL LAP!'); sound.lap(); }
      else if (p.lap > 1) { say(`LAP ${p.lap} OF ${LAPS}`); sound.lap(); }
    }
  }
  p.segIndex = findSegment(state.segments, p.z).index;
  sound.engine(p.speed / MAX_SPEED, p.boost > 0);
}

function updatePickupsAndHazards(dt) {
  const p = state.player;
  const pSeg = findSegment(state.segments, p.z);
  for (const box of pSeg.itemBoxes) {
    if (box.taken > 0) continue;
    if (Math.abs(p.x - box.offset) < 0.34 && state.phase === 'race') {
      box.taken = 6;
      if (!p.item) {
        p.item = rollItem(p.place);
        sound.pickup();
        say(`${ITEMS[p.item].label}!  (SPACE)`, 1.6);
        spawnParticles(W / 2, H - 130, '#7df9e8', 16, 120);
      }
    }
  }
  if (pSeg.boostPad && Math.abs(p.x - pSeg.boostPad) < 0.3 && p.speed > 1000) {
    if (p.boost < 0.7) { p.boost = 0.95; sound.boost(); say('BOOST PAD!'); }
  }
  for (const seg of state.segments) {
    for (const box of seg.itemBoxes) if (box.taken > 0) box.taken -= dt;
  }
  // Rival collisions: a nudge slows you both; a comet kart bowls through.
  for (const kart of state.karts) {
    if (kart.isPlayer || kart.finished) continue;
    let dz = kart.z - p.z;
    if (dz > state.trackLen / 2) dz -= state.trackLen;
    if (dz < -state.trackLen / 2) dz += state.trackLen;
    if (Math.abs(dz) < 420 && Math.abs(kart.x - p.x) < 0.34) {
      if (p.comet > 0) { hitKart(kart, 'comet'); }
      else if (kart.comet > 0) { hitKart(p, 'comet'); }
      else {
        const push = p.x < kart.x ? -1 : 1;
        p.x += push * dt * 1.6;
        kart.x -= push * dt * 1.1;
        if (p.speed > kart.speed) p.speed = Math.max(kart.speed * 0.94, p.speed - MAX_SPEED * 0.5 * dt);
      }
    }
  }
  // Orbs chase their target along the track.
  for (const orb of state.orbs) {
    orb.age += dt;
    orb.z = (orb.z + orb.speed * dt) % state.trackLen;
    if (orb.target && !orb.target.finished) {
      orb.x += Math.max(-1.6, Math.min(1.6, orb.target.x - orb.x)) * dt * 2.4;
      let dz = orb.target.z - orb.z;
      if (dz > state.trackLen / 2) dz -= state.trackLen;
      if (dz < -state.trackLen / 2) dz += state.trackLen;
      if (Math.abs(dz) < 460 && Math.abs(orb.target.x - orb.x) < 0.42) {
        hitKart(orb.target, 'orb');
        orb.age = 99;
      }
    }
    orb.segIndex = findSegment(state.segments, orb.z).index;
  }
  state.orbs = state.orbs.filter(o => o.age < 7);
  // Tar slicks wait on the road for whoever comes next.
  for (const slick of state.slicks) {
    slick.age += dt;
    slick.segIndex = findSegment(state.segments, slick.z).index;
    for (const kart of state.karts) {
      if (kart === slick.owner && slick.age < 2.5) continue;
      let dz = kart.z - slick.z;
      if (dz > state.trackLen / 2) dz -= state.trackLen;
      if (dz < -state.trackLen / 2) dz += state.trackLen;
      if (Math.abs(dz) < 380 && Math.abs(kart.x - slick.x) < 0.36 && kart.spin <= 0) {
        hitKart(kart, 'slick');
        slick.age = 99;
        break;
      }
    }
  }
  state.slicks = state.slicks.filter(s => s.age < 26);
}

function updateRivals(dt) {
  const playerProgress = progressOf(state.player, state.trackLen);
  for (const kart of state.karts) {
    if (kart.isPlayer) continue;
    const seg = findSegment(state.segments, kart.z);
    if (state.phase === 'race' || state.phase === 'finished') {
      driveAI(kart, dt, {
        curve: seg.curve, playerProgress, trackLen: state.trackLen,
        maxSpeed: MAX_SPEED, time: state.time,
      });
      if (kart.shield > 0) kart.shield -= dt;
      // Rivals pick up and use items too, so the race bites back.
      kart.itemTimer -= dt;
      if (kart.itemTimer <= 0 && state.phase === 'race') {
        kart.itemTimer = 6 + Math.random() * 7;
        if (!kart.item) kart.item = rollItem(kart.place);
        applyItemEvent(useItem(kart, state.karts, state.trackLen, progressOf));
      }
      advanceKart(kart, dt);
    }
  }
}

function update(dt) {
  const pressed = input.consume();
  if (pressed.any) sound.unlock();
  if ((pressed.restart && state.phase === 'finished') || (pressed.restart && input.keys.has('KeyR'))) {
    const shot = state.shot;
    state = newRace();
    state.shot = shot;
    return;
  }
  state.time += dt;
  if (state.warning && state.time > state.warningUntil) state.warning = '';
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n !== state.counted && n >= 0) { state.counted = n; sound.count(n === 0); }
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.lapStart = 0;
      say('GO!  Grab a ? crate!', 1.8);
    }
  } else if (state.phase === 'race') {
    state.raceTime += dt;
  }
  updatePlayer(dt, pressed);
  updateRivals(dt);
  if (state.phase === 'race') updatePickupsAndHazards(dt);
  rankKarts(state.karts, state.trackLen);
  for (const p of state.particles) { p.life -= dt; p.y -= dt * 26; }
  state.particles = state.particles.filter(p => p.life > 0);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += dt * 4;
    if (c.y > H + 24) { c.y = -24; c.x = Math.random() * W; }
  }
}

function drawConfetti() {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.r, -c.r / 2, c.r * 2, c.r);
    ctx.restore();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  if (!state.shot) update(dt);
  drawWorld(ctx, state);
  if (state.phase !== 'finished') drawHud(ctx, state);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'finished' && state.results) { drawConfetti(); drawResults(ctx, state); }
  requestAnimationFrame(frame);
}

// ---- Screenshot staging: ?shot=grid|race|item|finish freezes a real
// race moment (same update/render code) for the entry screenshots.
function stageShot(name) {
  state.shot = name;
  const p = state.player;
  const place = (kart, z, x, speed = MAX_SPEED * 0.8) => {
    kart.z = ((z % state.trackLen) + state.trackLen) % state.trackLen;
    kart.x = x;
    kart.speed = speed;
    kart.segIndex = findSegment(state.segments, kart.z).index;
  };
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    state.position = 0;
    p.z = PLAYER_Z;
    p.x = 0; p.speed = 0; p.lap = 1;
    state.karts.slice(1).forEach((k, i) => {
      const row = Math.floor(i / 2);
      place(k, 1520 + (3 - row) * 500, i % 2 === 0 ? -0.42 : 0.42, 0);
    });
    rankKarts(state.karts, state.trackLen);
    p.place = 8;
    say('', 0);
  } else if (name === 'race') {
    state.phase = 'race';
    state.raceTime = 31.2; state.bestLap = 15.8;
    state.position = 330 * SEG_LEN - PLAYER_Z;
    p.z = 330 * SEG_LEN; p.x = -0.18; p.lap = 2;
    p.speed = MAX_SPEED * 0.97; p.drift = 1; p.item = 'orb'; p.boost = 0.9;
    state.driftCharge = 0.82;
    state.steerVisual = 0.8;
    const spots = [[900, -0.5], [2600, 0.45], [4700, -0.15], [-1500, 0.4], [-2900, -0.45], [-4600, 0.2], [-6400, -0.3]];
    state.karts.slice(1).forEach((k, i) => { place(k, p.z + spots[i][0], spots[i][1]); k.lap = 2; });
    rankKarts(state.karts, state.trackLen);
    say('DRIFT THE BEACH CURVE!', 99);
    spawnParticles(W / 2 - 70, H - 46, '#e8e2d4', 26, 90);
  } else if (name === 'item') {
    state.phase = 'race';
    state.raceTime = 52.4; state.bestLap = 15.4;
    state.position = 104 * SEG_LEN - PLAYER_Z;
    p.z = 104 * SEG_LEN; p.x = 0.12; p.lap = 3;
    p.speed = MAX_SPEED * 1.05; p.shield = 6; p.boost = 0.6;
    const spots = [[2600, -0.25], [5200, 0.4], [-1800, -0.4], [-3400, 0.35], [-5600, -0.2], [-8200, 0.45], [9800, -0.55]];
    state.karts.slice(1).forEach((k, i) => { place(k, p.z + spots[i][0], spots[i][1]); k.lap = 3; });
    state.karts[1].spin = 1.05;
    state.orbs.push({ z: p.z + 1850, x: -0.2, owner: p, target: state.karts[1], speed: 0, age: 0, segIndex: findSegment(state.segments, p.z + 1850).index });
    state.slicks.push({ z: p.z + 5600, x: 0.45, owner: state.karts[2], age: 3, segIndex: findSegment(state.segments, p.z + 5600).index });
    rankKarts(state.karts, state.trackLen);
    say('FINAL LAP — ORB HITS MIRA!', 99);
  } else if (name === 'finish') {
    state.phase = 'race';
    state.raceTime = 47.8; state.bestLap = 15.2;
    state.position = state.trackLen - PLAYER_Z + 500;
    p.z = 500; p.x = -0.05; p.lap = 4;
    p.speed = MAX_SPEED * 1.12; p.boost = 1.2;
    const spots = [[-2600, 0.45], [-4300, -0.4], [-6100, 0.15], [-8200, -0.55], [-10500, 0.5], [-13200, -0.2], [-16000, 0.3]];
    state.karts.slice(1).forEach((k, i) => { place(k, state.trackLen + spots[i][0], spots[i][1]); k.lap = 3; });
    rankKarts(state.karts, state.trackLen);
    p.finished = true; p.finishTime = state.raceTime;
    finishRace();
    state.phase = 'finished';
    say('', 0);
  }
  state.messageUntil = state.time + 99;
  // One real update tick so every kart/orb has a segment for the renderer.
  for (const k of state.karts) k.segIndex = findSegment(state.segments, k.z).index;
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShot(shotParam);
else {
  // Park the camera behind the grid for the countdown.
  state.position = 0;
  state.player.z = PLAYER_Z;
  state.player.x = 0;
  state.karts.slice(1).forEach((k, i) => {
    const row = Math.floor(i / 2);
    k.z = 1520 + (3 - row) * 500;
    k.x = i % 2 === 0 ? -0.42 : 0.42;
    k.segIndex = findSegment(state.segments, k.z).index;
  });
  rankKarts(state.karts, state.trackLen);
  state.player.place = 8;
}
window.__emberCoast = { get state() { return state; }, update, stageShot, input };
requestAnimationFrame(frame);
