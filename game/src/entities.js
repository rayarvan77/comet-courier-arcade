// Comet Courier — the things that fly, float and explode.
// One job: factories, movement and collisions for the drone, the rocks,
// the parcels, the power-ups and the particles. No drawing here, no score
// rules here — those live in main.js and render.js.

import { VIEW_W, VIEW_H, HUD_TOP, DRONE, POWERUPS } from './config.js';
import { makeRockShape, rr, pick, chance } from './random.js';

export function makeDrone() {
  return {
    x: VIEW_W / 2,
    y: VIEW_H / 2 + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    r: DRONE.radius,
    invuln: 0,
    shield: false,
    magnet: 0,
    dashCd: 0,
    dashTime: 0,
    thrusting: false,
    alive: true,
  };
}

export function makeAsteroid(rng, params, edge = null) {
  const kind = chance(rng, params.cometChance) ? 'comet' : 'rock';
  const radius = kind === 'comet'
    ? rr(rng, 10, 18)
    : rr(rng, params.rockMin, params.rockMax);
  // Spawn just outside one edge and drift across the screen.
  const side = edge ?? pick(rng, ['left', 'right', 'top']);
  let x = 0;
  let y = 0;
  if (side === 'left') { x = -radius - 10; y = rr(rng, 80, VIEW_H - 40); }
  if (side === 'right') { x = VIEW_W + radius + 10; y = rr(rng, 80, VIEW_H - 40); }
  if (side === 'top') { x = rr(rng, 40, VIEW_W - 40); y = -radius - 10; }
  const speed = params.asteroidSpeed * rr(rng, 0.7, 1.3) * (kind === 'comet' ? 2.6 : 1);
  // Aim roughly across, with a random tilt so paths cross each other.
  const baseAngle = side === 'left' ? 0 : side === 'right' ? Math.PI : Math.PI / 2;
  const angle = baseAngle + rr(rng, -0.55, 0.55);
  return {
    kind,
    x,
    y,
    vx: Math.cos(angle) * speed + params.crosswind,
    vy: Math.sin(angle) * speed,
    r: radius,
    rot: rr(rng, 0, Math.PI * 2),
    rotSpeed: rr(rng, -1.4, 1.4),
    shape: makeRockShape(rng, radius),
    trail: [],
  };
}

export function makeParcel(rng, params, x = null, y = null) {
  const gold = chance(rng, params.goldChance);
  return {
    kind: gold ? 'gold' : 'parcel',
    x: x ?? rr(rng, 70, VIEW_W - 70),
    y: y ?? rr(rng, 110, VIEW_H - 90),
    vx: rr(rng, -14, 14),
    vy: rr(rng, -10, 10),
    bob: rr(rng, 0, Math.PI * 2),
    r: gold ? 17 : 15,
    born: 0,
  };
}

export function makePowerup(rng, kind) {
  return {
    kind, // 'shield' | 'magnet'
    x: rr(rng, 90, VIEW_W - 90),
    y: rr(rng, 130, VIEW_H - 110),
    vx: rr(rng, -10, 10),
    vy: rr(rng, -8, 8),
    bob: rr(rng, 0, Math.PI * 2),
    r: 16,
    born: 0,
  };
}

export function makeParticle(x, y, opts = {}) {
  return {
    kind: opts.kind ?? 'spark',
    x,
    y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    life: opts.life ?? 0.6,
    maxLife: opts.life ?? 0.6,
    size: opts.size ?? 3,
    color: opts.color ?? '#ffd166',
    rot: opts.rot ?? 0,
    rotSpeed: opts.rotSpeed ?? 0,
  };
}

export function makeFloater(x, y, text, color = '#ffd166', size = 22) {
  return { x, y, text, color, size, life: 1.1, maxLife: 1.1 };
}

// --- movement ---------------------------------------------------------------

export function updateDrone(drone, thrust, dt, wantDash) {
  drone.invuln = Math.max(0, drone.invuln - dt);
  drone.dashCd = Math.max(0, drone.dashCd - dt);
  drone.magnet = Math.max(0, drone.magnet - dt);
  drone.dashTime = Math.max(0, drone.dashTime - dt);

  drone.thrusting = thrust.x !== 0 || thrust.y !== 0;
  if (drone.thrusting) {
    drone.vx += thrust.x * DRONE.thrust * dt;
    drone.vy += thrust.y * DRONE.thrust * dt;
    drone.angle = Math.atan2(thrust.y, thrust.x);
  }
  if (wantDash && drone.dashCd <= 0) {
    const dx = drone.thrusting ? thrust.x : Math.cos(drone.angle);
    const dy = drone.thrusting ? thrust.y : Math.sin(drone.angle);
    drone.vx += dx * DRONE.dashImpulse;
    drone.vy += dy * DRONE.dashImpulse;
    drone.dashCd = DRONE.dashCooldown;
    drone.dashTime = DRONE.dashTime;
    return true; // a dash fired
  }
  const damp = Math.exp(-DRONE.drag * dt);
  drone.vx *= damp;
  drone.vy *= damp;
  const speed = Math.hypot(drone.vx, drone.vy);
  const cap = DRONE.maxSpeed + (drone.dashTime > 0 ? 420 : 0);
  if (speed > cap) {
    drone.vx = (drone.vx / speed) * cap;
    drone.vy = (drone.vy / speed) * cap;
  }
  drone.x += drone.vx * dt;
  drone.y += drone.vy * dt;
  // Soft walls: the drone bounces off the screen edges instead of dying.
  const m = drone.r + 2;
  if (drone.x < m) { drone.x = m; drone.vx = Math.abs(drone.vx) * 0.5; }
  if (drone.x > VIEW_W - m) { drone.x = VIEW_W - m; drone.vx = -Math.abs(drone.vx) * 0.5; }
  if (drone.y < HUD_TOP + m) { drone.y = HUD_TOP + m; drone.vy = Math.abs(drone.vy) * 0.5; }
  if (drone.y > VIEW_H - m) { drone.y = VIEW_H - m; drone.vy = -Math.abs(drone.vy) * 0.5; }
  return false;
}

export function updateAsteroid(a, dt) {
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  a.rot += a.rotSpeed * dt;
  if (a.kind === 'comet') {
    a.trail.push({ x: a.x, y: a.y });
    if (a.trail.length > 14) a.trail.shift();
  }
}

export function updateParcel(p, dt, drone, magnetOn) {
  p.bob += dt * 2.2;
  p.born += dt;
  if (magnetOn && drone) {
    const dx = drone.x - p.x;
    const dy = drone.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < POWERUPS.magnetRadius && d > 1) {
      p.vx += (dx / d) * POWERUPS.magnetPull * dt;
      p.vy += (dy / d) * POWERUPS.magnetPull * dt;
    }
  }
  p.vx *= Math.exp(-0.4 * dt);
  p.vy *= Math.exp(-0.4 * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) { list.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-1.2 * dt);
    p.vy *= Math.exp(-1.2 * dt);
    p.rot += p.rotSpeed * dt;
  }
}

export function updateFloaters(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) list.splice(i, 1);
  }
}

// --- collisions ---------------------------------------------------------------

export function circlesHit(a, b, pad = 0) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.r + b.r + pad;
  return dx * dx + dy * dy < r * r;
}

// Burst of sparks and rock chips when something breaks apart.
export function shatter(list, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const s = speed * (0.4 + Math.random() * 0.8);
    list.push(makeParticle(x, y, {
      kind: i % 3 === 0 ? 'chip' : 'spark',
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.5 + Math.random() * 0.5,
      size: 2 + Math.random() * 4,
      color,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 12,
    }));
  }
  list.push(makeParticle(x, y, { kind: 'ring', life: 0.45, maxLife: 0.45, size: 6, color }));
}
