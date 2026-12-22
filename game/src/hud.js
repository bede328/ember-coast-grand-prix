// Heads-up display: lap, position, timer, item slot, minimap and results.
// Big type throughout so the race reads at a glance, even shrunk small.
import { W, H } from './render.js';
import { ITEMS } from './items.js';

export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(22,14,40,${alpha})`;
  ctx.strokeStyle = 'rgba(255,210,63,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 12); else ctx.rect(x, y, w, h);
  ctx.fill(); ctx.stroke();
}

export function drawItemIcon(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'boost') {
    const g = ctx.createLinearGradient(0, s, 0, -s);
    g.addColorStop(0, '#e33f2e'); g.addColorStop(0.55, '#ff8c2e'); g.addColorStop(1, '#fff3b0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.75, -s * 0.1, s * 0.42, s * 0.8);
    ctx.quadraticCurveTo(0, s * 0.45, -s * 0.42, s * 0.8);
    ctx.quadraticCurveTo(-s * 0.75, -s * 0.1, 0, -s);
    ctx.fill();
  } else if (item === 'orb') {
    const g = ctx.createRadialGradient(-s * 0.3, -s * 0.3, 2, 0, 0, s);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#ff8c2e'); g.addColorStop(1, '#e33f2e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = s * 0.16;
    ctx.beginPath(); ctx.arc(0, 0, s, 0.4, 4.6); ctx.stroke();
  } else if (item === 'shield') {
    ctx.strokeStyle = '#7df9e8'; ctx.fillStyle = 'rgba(125,249,232,0.28)';
    ctx.lineWidth = s * 0.18;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eafffb';
    ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.34, s * 0.18, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'slick') {
    ctx.fillStyle = '#17121f';
    ctx.beginPath(); ctx.ellipse(0, s * 0.25, s, s * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(155,93,229,0.8)';
    ctx.beginPath(); ctx.ellipse(-s * 0.35, s * 0.12, s * 0.45, s * 0.16, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(-s * 0.34, -s * 0.85, s * 0.68, s * 0.8);
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold ${s * 0.62}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('TAR', 0, -s * 0.28);
  } else if (item === 'comet') {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.55); ctx.lineTo(-s * 0.72, -s * 0.5); ctx.lineTo(-s * 0.28, s * 0.05);
    ctx.lineTo(0, -s * 0.85); ctx.lineTo(s * 0.28, s * 0.05); ctx.lineTo(s * 0.72, -s * 0.5);
    ctx.lineTo(s, s * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b8f6ff'; ctx.lineWidth = s * 0.14;
    ctx.beginPath(); ctx.moveTo(-s * 1.05, s * 0.85); ctx.lineTo(s * 1.05, s * 0.85); ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, state) {
  const player = state.player;
  // Lap + position, top left.
  panel(ctx, 16, 14, 252, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 40px Arial, Helvetica, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, state.laps)}/${state.laps}`, 30, 56);
  ctx.fillStyle = '#fff7d6';
  ctx.font = 'bold 27px Arial, Helvetica, sans-serif';
  const suffix = ['st', 'nd', 'rd'][player.place - 1] || 'th';
  ctx.fillText(`POS ${player.place}${suffix} of 8`, 30, 90);
  // Race clock, top centre.
  panel(ctx, W / 2 - 128, 14, 256, 62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7d6';
  ctx.font = 'bold 30px Arial, Helvetica, sans-serif';
  ctx.fillText(fmtTime(state.raceTime), W / 2, 50);
  ctx.fillStyle = '#ffb45e';
  ctx.font = 'bold 14px Arial, Helvetica, sans-serif';
  ctx.fillText(state.bestLap > 0 ? `BEST LAP ${fmtTime(state.bestLap)}` : 'BEST LAP —', W / 2, 69);
  // Item slot, top right.
  panel(ctx, W - 268, 14, 252, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb45e';
  ctx.font = 'bold 14px Arial, Helvetica, sans-serif';
  ctx.fillText('ITEM  ·  SPACE / CLICK', W - 252, 36);
  if (player.item) {
    drawItemIcon(ctx, player.item, W - 214, 68, 24);
    ctx.fillStyle = '#fff7d6';
    ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
    ctx.fillText(ITEMS[player.item].label, W - 178, 76);
  } else if (player.shield > 0) {
    drawItemIcon(ctx, 'shield', W - 214, 68, 24);
    ctx.fillStyle = '#7df9e8';
    ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
    ctx.fillText('SHIELD UP', W - 178, 76);
  } else if (player.comet > 0) {
    drawItemIcon(ctx, 'comet', W - 214, 68, 24);
    ctx.fillStyle = '#b8f6ff';
    ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
    ctx.fillText('COMET!', W - 178, 76);
  } else {
    ctx.strokeStyle = 'rgba(255,247,214,0.4)';
    ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
    ctx.strokeRect(W - 240, 44, 52, 48);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,247,214,0.65)';
    ctx.font = 'bold 17px Arial, Helvetica, sans-serif';
    ctx.fillText('grab a ? crate', W - 178, 74);
  }
  drawMinimap(ctx, state);
  // Speedometer, bottom right.
  const kmh = Math.round((player.speed / state.maxSpeed) * 168);
  panel(ctx, W - 196, H - 92, 180, 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boost > 0 ? '#ffd23f' : '#fff7d6';
  ctx.font = 'bold 44px Arial, Helvetica, sans-serif';
  ctx.fillText(String(kmh), W - 84, H - 42);
  ctx.fillStyle = '#ffb45e';
  ctx.font = 'bold 16px Arial, Helvetica, sans-serif';
  ctx.fillText('km/h', W - 34, H - 42);
  // Drift charge.
  if (state.driftCharge > 0.02 || player.drift !== 0) {
    const w = 190;
    panel(ctx, W / 2 - w / 2 - 8, H - 118, w + 16, 34, 0.66);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(W / 2 - w / 2, H - 104, w, 12);
    ctx.fillStyle = state.driftCharge >= 1 ? '#7df9e8' : state.driftCharge >= 0.55 ? '#ff8c2e' : '#ffd23f';
    ctx.fillRect(W / 2 - w / 2, H - 104, w * Math.min(1, state.driftCharge), 12);
    ctx.fillStyle = '#fff7d6';
    ctx.font = 'bold 12px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.driftCharge >= 1 ? 'MINI-TURBO READY — RELEASE!' : 'DRIFT CHARGE', W / 2, H - 108 + 2);
  }
  // Controls hint, bottom centre.
  ctx.fillStyle = 'rgba(22,14,40,0.55)';
  ctx.fillRect(W / 2 - 330, H - 30, 660, 24);
  ctx.fillStyle = 'rgba(255,247,214,0.92)';
  ctx.font = 'bold 14px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('↑ drive · ←/→ or mouse steer · SHIFT drift · SPACE item · ↓ brake · R restart', W / 2, H - 13);
  // Announcement banner.
  if (state.message && state.time < state.messageUntil) {
    ctx.save();
    const age = state.time - (state.messageAt || 0);
    const pop = 1 + Math.max(0, 0.28 - age) * 0.55;
    ctx.translate(W / 2, 138);
    ctx.scale(pop, pop);
    ctx.font = 'bold 44px Arial, Helvetica, sans-serif';
    const tw = ctx.measureText(state.message).width + 56;
    panel(ctx, -tw / 2, -40, tw, 62, 0.86);
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, 0, 6);
    ctx.restore();
  }
  if (state.warning) {
    ctx.fillStyle = '#e33f2e';
    ctx.font = 'bold 24px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.warning, W / 2, 196);
  }
}

function drawMinimap(ctx, state) {
  const x0 = 16, y0 = H - 158, w = 196, h = 132;
  panel(ctx, x0, y0, w, h, 0.72);
  ctx.fillStyle = '#ffb45e';
  ctx.font = 'bold 12px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER COAST LOOP', x0 + 12, y0 + 19);
  const pts = state.mapPoints;
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x0 + 16 + p.x * (w - 32);
    const py = y0 + 30 + p.y * (h - 44);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3d4a63';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  for (const kart of state.karts) {
    const idx = ((Math.floor(kart.z / 200) % pts.length) + pts.length) % pts.length;
    const p = pts[idx];
    const px = x0 + 16 + p.x * (w - 32);
    const py = y0 + 30 + p.y * (h - 44);
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : kart.body;
    ctx.strokeStyle = '#16121f';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.4;
    ctx.beginPath(); ctx.arc(px, py, kart.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(22,14,40,0.42)';
  ctx.fillRect(0, 108, W, 128);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 54px Arial, Helvetica, sans-serif';
  ctx.fillText('EMBER COAST GRAND PRIX', W / 2, 162);
  ctx.fillStyle = '#fff7d6';
  ctx.font = 'bold 30px Arial, Helvetica, sans-serif';
  ctx.fillText('3 laps · 8 karts · grab ? crates · drift the hairpin', W / 2, 204);
  ctx.fillStyle = n > 0 ? '#ff8c2e' : '#7df9e8';
  ctx.font = 'bold 104px Arial, Helvetica, sans-serif';
  ctx.strokeStyle = '#241a33'; ctx.lineWidth = 10;
  const label = state.countdown > 0.15 ? String(Math.max(1, n)) : 'GO!';
  ctx.strokeText(label, W / 2 + 352, 356);
  ctx.fillText(label, W / 2 + 352, 356);
  ctx.restore();
}

export function drawResults(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(18,10,36,0.62)';
  ctx.fillRect(0, 0, W, H);
  const rows = state.results;
  const px = W / 2 - 330, py = 44, pw = 660, ph = 392;
  panel(ctx, px, py, pw, ph, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 39px Arial, Helvetica, sans-serif';
  const mine = rows.find(r => r.isPlayer);
  ctx.fillText(mine.place === 1 ? '★ YOU WIN THE GRAND PRIX! ★' : `FINISHED ${mine.place}${['st','nd','rd'][mine.place-1] || 'th'}`, W / 2, py + 52);
  ctx.fillStyle = '#ffb45e';
  ctx.font = 'bold 17px Arial, Helvetica, sans-serif';
  ctx.fillText(`Your time ${fmtTime(state.raceTime)} · best lap ${fmtTime(state.bestLap)}`, W / 2, py + 80);
  rows.forEach((r, i) => {
    const y = py + 122 + i * 30;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.24)';
      ctx.fillRect(px + 22, y - 22, pw - 44, 28);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i < 3 ? '#ffd23f' : '#fff7d6';
    ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
    ctx.fillText(`${i + 1}.`, px + 44, y);
    ctx.fillStyle = r.body;
    ctx.fillRect(px + 92, y - 17, 30, 17);
    ctx.strokeStyle = '#16121f'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 92, y - 17, 30, 17);
    ctx.fillStyle = '#fff7d6';
    ctx.fillText(r.name, px + 138, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffb45e';
    ctx.fillText(r.finished ? fmtTime(r.finishTime) : `+${Math.max(0, r.gap).toFixed(1)}s`, px + pw - 44, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7df9e8';
  ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
  ctx.fillText('Press ENTER or click to race again', W / 2, py + ph - 18);
  ctx.restore();
}
