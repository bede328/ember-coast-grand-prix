// Items that create comebacks: the further back you are, the stronger the roll.
export const ITEMS = {
  boost:  { label: 'EMBER BOOST', icon: 'boost',  blurb: 'A burst of flame speed.' },
  orb:    { label: 'SEEKER ORB',  icon: 'orb',    blurb: 'Homes in on the kart ahead and spins it once.' },
  shield: { label: 'AEGIS BUBBLE', icon: 'shield', blurb: 'Blocks one spin-out.' },
  slick:  { label: 'TAR SLICK',   icon: 'slick',  blurb: 'Dropped behind you; spins whoever crosses it.' },
  comet:  { label: 'COMET CROWN', icon: 'comet',  blurb: 'Invincible comet speed for six seconds.' },
};

// Weighted by race position: leaders defend, tail-enders get the fireworks.
export function rollItem(place, rand = Math.random) {
  const table = place <= 2
    ? [['shield', 4], ['slick', 4], ['boost', 2]]
    : place <= 5
      ? [['orb', 4], ['boost', 4], ['shield', 2], ['slick', 2]]
      : [['comet', 3], ['orb', 4], ['boost', 5]];
  const total = table.reduce((s, [, w]) => s + w, 0);
  let roll = rand() * total;
  for (const [name, w] of table) {
    roll -= w;
    if (roll <= 0) return name;
  }
  return 'boost';
}

// Apply an item for any kart; effects on rivals are returned as events so
// the game can announce them and play the right sound.
export function useItem(kart, karts, trackLen, progressOf) {
  const item = kart.item;
  if (!item) return null;
  kart.item = null;
  if (item === 'boost') { kart.boost = Math.max(kart.boost, 1.6); return { kind: 'boost', kart }; }
  if (item === 'shield') { kart.shield = 9; return { kind: 'shield', kart }; }
  if (item === 'comet') { kart.comet = 6; kart.boost = Math.max(kart.boost, 6); return { kind: 'comet', kart }; }
  if (item === 'slick') return { kind: 'slick', kart, z: kart.z - 500, x: kart.x, lap: kart.lap };
  if (item === 'orb') {
    const mine = progressOf(kart, trackLen);
    const ahead = karts
      .filter(k => k !== kart && !k.finished && progressOf(k, trackLen) > mine)
      .sort((a, b) => progressOf(a, trackLen) - progressOf(b, trackLen))[0];
    return { kind: 'orb', kart, target: ahead || null, z: kart.z + 300, x: kart.x, lap: kart.lap };
  }
  return null;
}

// One spin, exactly once: a shield or a comet eats the hit instead.
export function spinKart(kart, source) {
  if (kart.spin > 0 || kart.finished) return 'already';
  if (kart.comet > 0) return 'comet';
  if (kart.shield > 0) { kart.shield = 0; return 'blocked'; }
  kart.spin = 1.25;
  kart.speed *= 0.22;
  kart.hitBy = source;
  return 'spun';
}
