// Comet Courier — seeded randomness.
// One job: deterministic numbers, so a screenshot pose can be replayed
// exactly and the live game can still use Math.random through the same API.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Float in [min, max).
export function rr(rng, min, max) {
  return min + rng() * (max - min);
}

// Integer in [min, max] inclusive.
export function ri(rng, min, max) {
  return Math.floor(rr(rng, min, max + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function chance(rng, p) {
  return rng() < p;
}

// An irregular rock outline: 9–13 vertices around a circle with jittered
// radii, plus a few crater dots. Generated once per asteroid and then drawn
// as-is, so every rock has its own silhouette.
export function makeRockShape(rng, radius) {
  const count = ri(rng, 9, 13);
  const verts = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    verts.push({ a: angle, r: radius * rr(rng, 0.72, 1.08) });
  }
  const craters = [];
  const n = ri(rng, 2, 4);
  for (let i = 0; i < n; i++) {
    craters.push({
      a: rr(rng, 0, Math.PI * 2),
      d: rr(rng, 0.1, 0.55) * radius,
      r: rr(rng, 0.1, 0.22) * radius,
    });
  }
  return { verts, craters };
}
