// All drawing: sunset sky, pseudo-3D road, roadside sprites and the karts.
// Everything is drawn in code on one canvas; no images are loaded.
import { SEG_LEN, ROAD_W, DRAW_DIST, CAM_H, CAM_DEPTH, PLAYER_Z, findSegment } from './track.js';

export const W = 1280, H = 480;
const FOG_DENSITY = 5;

function project(p, cameraX, cameraY, cameraZ, loopedZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) + loopedZ - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * W) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

const PALETTES = [
  { road: '#3d4a63', grass: '#2e8f6e', sand: '#e8c07d', rumble: '#f4f1e6', lane: '#ffe9a8' },
  { road: '#39465f', grass: '#2a8766', sand: '#e3b978', rumble: '#e33f2e', lane: null },
];

export function drawSky(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#2b1b5e');
  sky.addColorStop(0.45, '#8a2f6e');
  sky.addColorStop(0.78, '#e85d4f');
  sky.addColorStop(1, '#ffb45e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Low sun with a soft halo, drifting slowly against the steering.
  const sunX = W * 0.72 - state.skyOffset * 0.4;
  const sunY = H * 0.40;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,214,130,0.95)');
  halo.addColorStop(0.25, 'rgba(255,150,90,0.55)');
  halo.addColorStop(1, 'rgba(255,120,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
  // Sea glitter on both horizons.
  ctx.fillStyle = 'rgba(255,180,110,0.35)';
  for (let i = 0; i < 26; i++) {
    const y = H * 0.47 + (i % 6) * 7;
    const x = ((i * 173 - state.skyOffset * 2) % (W + 120) + W + 120) % (W + 120) - 60;
    ctx.fillRect(x, y, 26 + (i % 4) * 12, 2);
  }
  // Two hill silhouettes, parallaxed.
  drawHills(ctx, state.hillOffset, H * 0.52, 66, '#4a2560');
  drawHills(ctx, state.skyOffset, H * 0.56, 44, '#33194d');
}

function drawHills(ctx, offset, baseY, amp, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY + amp);
  for (let x = 0; x <= W; x += 32) {
    const y = baseY - Math.abs(Math.sin((x + offset) * 0.006)) * amp - Math.sin((x + offset) * 0.017) * 10;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY + amp + 80);
  ctx.lineTo(0, baseY + amp + 80);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, seg, x1, y1, w1, x2, y2, w2) {
  const pal = PALETTES[seg.color];
  const r1 = w1 / 7, r2 = w2 / 7;
  const l1 = w1 / 36, l2 = w2 / 36;
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, y2, W, y1 - y2);
  // Sandy shoulders inside the grass.
  polygon(ctx, x1 - w1 - r1 * 2.6, y1, x1 + w1 + r1 * 2.6, y1, x2 + w2 + r2 * 2.6, y2, x2 - w2 - r2 * 2.6, y2, pal.sand);
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, pal.rumble);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, pal.rumble);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, pal.road);
  if (pal.lane) {
    for (const f of [-0.36, 0.36]) {
      polygon(ctx, x1 + w1 * f - l1, y1, x1 + w1 * f + l1, y1, x2 + w2 * f + l2, y2, x2 + w2 * f - l2, y2, pal.lane);
    }
  }
  if (seg.index === 0) {
    // Chequered start / finish line across the whole road.
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < 2; r++) {
        if ((c + r) % 2) continue;
        const fx1 = x1 - w1 + (2 * w1 * c) / cols, fx2 = x1 - w1 + (2 * w1 * (c + 1)) / cols;
        const gx1 = x2 - w2 + (2 * w2 * c) / cols, gx2 = x2 - w2 + (2 * w2 * (c + 1)) / cols;
        const my = (y1 + y2) / 2;
        if (r === 0) polygon(ctx, fx1, y1, fx2, y1, (fx2 + gx2) / 2, my, (fx1 + gx1) / 2, my, '#16121f');
        else polygon(ctx, (fx1 + gx1) / 2, my, (fx2 + gx2) / 2, my, gx2, y2, fx2 - (fx2 - gx2), y2, '#16121f');
      }
    }
    ctx.fillStyle = '#f4f1e6';
    polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, 'rgba(244,241,230,0.16)');
  }
  if (seg.boostPad) {
    const cx1 = x1 + w1 * seg.boostPad, cx2 = x2 + w2 * seg.boostPad;
    polygon(ctx, cx1 - w1 * 0.16, y1, cx1 + w1 * 0.16, y1, cx2 + w2 * 0.16, y2, cx2 - w2 * 0.16, y2, '#ff8c2e');
    polygon(ctx, cx1 - w1 * 0.08, y1, cx1 + w1 * 0.08, y1, cx2 + w2 * 0.08, y2, cx2 - w2 * 0.08, y2, '#ffd23f');
  }
}

function drawPalm(ctx, x, y, s) {
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = Math.max(2, s * 7);
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + s * 14, y - s * 70, x + s * 34, y - s * 118); ctx.stroke();
  ctx.strokeStyle = '#1e7a4c';
  ctx.lineWidth = Math.max(2, s * 6);
  for (let i = 0; i < 6; i++) {
    const a = -0.4 - i * 0.5;
    ctx.beginPath(); ctx.moveTo(x + s * 34, y - s * 118);
    ctx.quadraticCurveTo(
      x + s * 34 + Math.cos(a) * s * 52, y - s * 118 + Math.sin(a) * s * 44 - s * 16,
      x + s * 34 + Math.cos(a) * s * 86, y - s * 118 + Math.sin(a) * s * 70 + s * 22);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.arc(x + s * 30, y - s * 112, s * 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 42, y - s * 110, s * 7, 0, Math.PI * 2); ctx.fill();
}

function drawLantern(ctx, x, y, s) {
  ctx.strokeStyle = '#241a33';
  ctx.lineWidth = Math.max(2, s * 5);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 92); ctx.stroke();
  const glow = ctx.createRadialGradient(x, y - s * 104, 2, x, y - s * 104, s * 44);
  glow.addColorStop(0, 'rgba(255,205,110,0.9)');
  glow.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - s * 46, y - s * 150, s * 92, s * 92);
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath(); ctx.ellipse(x, y - s * 104, s * 13, s * 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e33f2e';
  ctx.fillRect(x - s * 13, y - s * 122, s * 26, s * 5);
  ctx.fillRect(x - s * 13, y - s * 91, s * 26, s * 5);
}

function drawStand(ctx, x, y, s) {
  const w = s * 230, h = s * 120;
  ctx.fillStyle = '#3a2a55';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#e33f2e';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - s * 16, y - h); ctx.lineTo(x + w / 2 + s * 16, y - h);
  ctx.lineTo(x + w / 2, y - h - s * 34); ctx.lineTo(x - w / 2, y - h - s * 34);
  ctx.closePath(); ctx.fill();
  const crowd = ['#ffd23f', '#2ec4b6', '#ef476f', '#f4f1e6', '#4cc9f0', '#f4842c'];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 16; c++) {
      ctx.fillStyle = crowd[(r * 7 + c * 3) % crowd.length];
      ctx.beginPath();
      ctx.arc(x - w / 2 + s * 16 + c * s * 13.4, y - h + s * 24 + r * s * 24, s * 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffd23f';
  ctx.font = `bold ${Math.max(9, s * 25)}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EMBER COAST', x, y - h - s * 40);
}

function drawBanner(ctx, x, y, s, roadW) {
  // Overhead gantry banner spanning the road.
  const half = roadW + s * 60;
  ctx.fillStyle = '#241a33';
  ctx.fillRect(x - half - s * 10, y - s * 210, s * 16, s * 210);
  ctx.fillRect(x + half - s * 6, y - s * 210, s * 16, s * 210);
  ctx.fillStyle = '#7c1d4e';
  ctx.fillRect(x - half, y - s * 216, half * 2, s * 52);
  ctx.fillStyle = '#ffd23f';
  ctx.font = `bold ${Math.max(10, s * 34)}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('★ EMBER COAST GRAND PRIX ★', x, y - s * 178);
}

function drawSprite(ctx, sprite, seg) {
  const scale = seg.p1.screen.scale;
  const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_W * W / 2;
  const destY = seg.p1.screen.y;
  const s = scale * 235000 * (sprite.scale || 1);
  if (s < 14 && sprite.type !== 'banner') return;
  if (sprite.type === 'banner' && (s < 46 || s > 150)) return;
  if (destY < seg.clip - 4 && sprite.type !== 'banner') return;
  if (sprite.type === 'palm') drawPalm(ctx, destX, destY, s / 130);
  else if (sprite.type === 'lantern') drawLantern(ctx, destX, destY, s / 130);
  else if (sprite.type === 'stand') drawStand(ctx, destX, destY, s / 150);
  else if (sprite.type === 'banner') drawBanner(ctx, seg.p1.screen.x, destY, s / 130, seg.p1.screen.w);
  else if (sprite.type === 'rock') {
    ctx.fillStyle = '#5b4a6e';
    ctx.beginPath();
    ctx.moveTo(destX - s * 0.34, destY);
    ctx.lineTo(destX - s * 0.16, destY - s * 0.34);
    ctx.lineTo(destX + s * 0.12, destY - s * 0.44);
    ctx.lineTo(destX + s * 0.36, destY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#77648f';
    ctx.beginPath();
    ctx.moveTo(destX - s * 0.16, destY - s * 0.34);
    ctx.lineTo(destX + s * 0.12, destY - s * 0.44);
    ctx.lineTo(destX + s * 0.1, destY);
    ctx.lineTo(destX - s * 0.1, destY);
    ctx.closePath(); ctx.fill();
  }
}

export function drawItemBox(ctx, x, y, s, time) {
  const bob = Math.sin(time * 4 + x * 0.01) * s * 0.08;
  const r = s * 0.5;
  ctx.save();
  ctx.translate(x, y - r - bob);
  ctx.rotate(Math.sin(time * 2.4 + x * 0.01) * 0.14);
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, '#7df9e8');
  grad.addColorStop(0.5, '#2ec4b6');
  grad.addColorStop(1, '#157f74');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#eafffb';
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.28); else ctx.rect(-r, -r, r * 2, r * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff7d6';
  ctx.font = `bold ${s * 0.95}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, s * 0.04);
  ctx.restore();
}

// A kart from behind: fat rear wheels, spoiler, seat, helmet, exhausts.
export function drawKart(ctx, kart, x, y, s, opts = {}) {
  const spinAngle = kart.spin > 0 ? (1.25 - kart.spin) * 9.5 : 0;
  const tilt = (opts.tilt || 0) + Math.sin(spinAngle) * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);
  // Shadow
  ctx.fillStyle = 'rgba(10,6,24,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 2, 74, 13, 0, 0, Math.PI * 2); ctx.fill();
  const bounce = opts.bounce || 0;
  ctx.translate(0, bounce);
  // Rear wheels
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#17121f';
    ctx.beginPath(); ctx.ellipse(side * 58, -24, 21, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3348';
    ctx.beginPath(); ctx.ellipse(side * 58, -24, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.trim;
    ctx.beginPath(); ctx.arc(side * 58, -24, 5, 0, Math.PI * 2); ctx.fill();
    // Front wheels peeking out
    ctx.fillStyle = '#17121f';
    ctx.beginPath(); ctx.ellipse(side * 46, -34, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Body
  const body = ctx.createLinearGradient(0, -78, 0, -6);
  body.addColorStop(0, kart.body);
  body.addColorStop(1, kart.trim);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-58, -8); ctx.lineTo(-52, -42); ctx.lineTo(-26, -56);
  ctx.lineTo(26, -56); ctx.lineTo(52, -42); ctx.lineTo(58, -8);
  ctx.quadraticCurveTo(0, 4, -58, -8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,32,0.55)';
  ctx.lineWidth = 2.5; ctx.stroke();
  // Racing stripe + number roundel
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(-9, -57, 18, 46);
  ctx.fillStyle = '#241a33';
  ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(kart.number || kart.index + 1), 0, -22);
  // Spoiler
  ctx.fillStyle = kart.trim;
  ctx.fillRect(-64, -104, 128, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-64, -104, 128, 4);
  ctx.fillStyle = '#241a33';
  ctx.fillRect(-48, -92, 11, 36);
  ctx.fillRect(37, -92, 11, 36);
  // Seat and driver
  ctx.fillStyle = '#2a2138';
  ctx.beginPath(); ctx.ellipse(0, -58, 27, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(0, -66, 20, 17, 0, 0, Math.PI * 2); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.strokeStyle = kart.trim;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(side * 14, -66); ctx.lineTo(side * 30, -54); ctx.stroke();
  }
  // Helmet with visor stripe
  const helm = ctx.createRadialGradient(-6, -90, 4, 0, -82, 23);
  helm.addColorStop(0, '#ffffff');
  helm.addColorStop(0.35, kart.helmet);
  helm.addColorStop(1, kart.trim);
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(0, -82, 20, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,32,0.5)';
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = kart.body;
  ctx.fillRect(-20, -88, 40, 7);
  // Exhausts and boost flames
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#8d93a5';
    ctx.beginPath(); ctx.ellipse(side * 30, -12, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (kart.boost > 0 || kart.comet > 0) {
      const flame = 34 + Math.sin((opts.time || 0) * 42 + side) * 12;
      const fg = ctx.createLinearGradient(0, -8, 0, flame);
      fg.addColorStop(0, kart.comet > 0 ? '#b8f6ff' : '#fff3b0');
      fg.addColorStop(0.45, kart.comet > 0 ? '#4cc9f0' : '#ff8c2e');
      fg.addColorStop(1, 'rgba(227,63,46,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(side * 30 - 9, -8);
      ctx.lineTo(side * 30 + 9, -8);
      ctx.lineTo(side * 30, flame);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  // Shield bubble and comet ring sit outside the tilt.
  if (kart.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125,249,232,0.9)';
    ctx.fillStyle = 'rgba(125,249,232,0.16)';
    ctx.lineWidth = Math.max(2, s * 3);
    ctx.beginPath(); ctx.arc(x, y - s * 52, s * 82, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (kart.spin > 0) {
    ctx.save();
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold ${Math.max(13, s * 26)}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = (opts.time || 0) * 7 + i * 2.1;
      ctx.fillText('★', x + Math.cos(a) * s * 46, y - s * 122 + Math.sin(a) * s * 10);
    }
    ctx.restore();
  }
}

function drawOrb(ctx, x, y, s, time) {
  const glow = ctx.createRadialGradient(x, y, 2, x, y, s * 2.6);
  glow.addColorStop(0, 'rgba(255,220,140,0.95)');
  glow.addColorStop(0.4, 'rgba(255,120,50,0.75)');
  glow.addColorStop(1, 'rgba(227,63,46,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - s * 2.6, y - s * 2.6, s * 5.2, s * 5.2);
  ctx.fillStyle = '#ffb45e';
  ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(x - s * 0.3, y - s * 0.3, s * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e33f2e';
  ctx.lineWidth = Math.max(1.5, s * 0.16);
  ctx.beginPath(); ctx.arc(x, y, s * 1.22, time * 6, time * 6 + 4.2); ctx.stroke();
}

function drawSlick(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(18,14,28,0.88)';
  ctx.beginPath(); ctx.ellipse(x, y, s * 1.7, s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(120,90,200,0.55)';
  ctx.beginPath(); ctx.ellipse(x - s * 0.5, y - s * 0.08, s * 0.7, s * 0.16, -0.2, 0, Math.PI * 2); ctx.fill();
}

export function drawWorld(ctx, state) {
  const { segments, trackLen } = state;
  const player = state.player;
  const base = findSegment(segments, state.position);
  const basePct = (state.position % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(segments, state.position + PLAYER_Z);
  const playerPct = ((state.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxY = H;
  let x = 0, dx = -(base.curve * basePct);

  drawSky(ctx, state);

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(base.index + n) % segments.length];
    seg.looped = seg.index < base.index;
    seg.fog = Math.exp(-(n / DRAW_DIST) * (n / DRAW_DIST) * FOG_DENSITY);
    seg.clip = maxY;
    const loopZ = seg.looped ? trackLen : 0;
    project(seg.p1, player.x * ROAD_W - x, playerY + CAM_H, state.position, loopZ);
    project(seg.p2, player.x * ROAD_W - x - dx, playerY + CAM_H, state.position, loopZ);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, seg, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w, seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    if (seg.fog < 0.98) {
      ctx.fillStyle = `rgba(232,120,95,${(1 - seg.fog) * 0.5})`;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    }
    maxY = seg.p1.screen.y;
  }

  // Sprites, boxes, slicks, orbs and rival karts, far to near.
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = segments[(base.index + n) % segments.length];
    if (!seg.p1.screen.scale) continue;
    for (const sprite of seg.sprites) drawSprite(ctx, sprite, seg);
    for (const box of seg.itemBoxes) {
      if (box.taken > 0) continue;
      const bx = seg.p1.screen.x + seg.p1.screen.scale * box.offset * ROAD_W * W / 2;
      const bs = seg.p1.screen.scale * 150000;
      if (bs > 3) drawItemBox(ctx, bx, seg.p1.screen.y, Math.min(64, bs), state.time);
    }
    for (const slick of state.slicks) {
      if (slick.segIndex !== seg.index) continue;
      const sx = seg.p1.screen.x + seg.p1.screen.scale * slick.x * ROAD_W * W / 2;
      drawSlick(ctx, sx, seg.p1.screen.y, Math.max(4, seg.p1.screen.scale * 85000));
    }
    for (const orb of state.orbs) {
      if (orb.segIndex !== seg.index) continue;
      const ox = seg.p1.screen.x + seg.p1.screen.scale * orb.x * ROAD_W * W / 2;
      drawOrb(ctx, ox, seg.p1.screen.y - seg.p1.screen.scale * 52000,
        Math.max(4, seg.p1.screen.scale * 43000), state.time);
    }
    for (const kart of state.karts) {
      if (kart.isPlayer || kart.segIndex !== seg.index) continue;
      const kx = seg.p1.screen.x + seg.p1.screen.scale * kart.x * ROAD_W * W / 2;
      const ks = seg.p1.screen.scale * 2150;
      if (ks < 0.05) continue;
      drawKart(ctx, kart, kx, seg.p1.screen.y, Math.min(1.22, ks), { time: state.time });
      if (ks > 0.34 && state.phase !== 'countdown') {
        ctx.fillStyle = 'rgba(20,12,32,0.72)';
        const label = `${kart.place} ${kart.name}`;
        ctx.font = 'bold 15px Arial, Helvetica, sans-serif';
        const tw = ctx.measureText(label).width + 16;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(kx - tw / 2, seg.p1.screen.y - ks * 150, tw, 22, 8);
        else ctx.rect(kx - tw / 2, seg.p1.screen.y - ks * 150, tw, 22);
        ctx.fill();
        ctx.fillStyle = '#fff7d6';
        ctx.textAlign = 'center';
        ctx.fillText(label, kx, seg.p1.screen.y - ks * 150 + 16);
      }
    }
  }

  // Drift smoke and boost sparks behind the player kart.
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.75;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The player's kart, big at the bottom centre.
  const speedPct = player.speed / state.maxSpeed;
  const bounce = Math.sin(state.time * 31) * 1.6 * speedPct;
  const px = W / 2 + state.steerVisual * 26;
  const py = H - 26 + Math.abs(bounce);
  drawKart(ctx, player, px, py, 1.32, {
    tilt: state.steerVisual * 0.08 + player.drift * 0.27,
    bounce,
    time: state.time,
  });
  if (state.offroad && player.speed > 800) {
    ctx.fillStyle = 'rgba(232,192,125,0.5)';
    for (let i = 0; i < 7; i++) {
      const jx = px + (Math.sin(state.time * 47 + i * 2.4) * 70);
      ctx.beginPath(); ctx.arc(jx, py - 6 - (i % 3) * 12, 7 + (i % 4) * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}
