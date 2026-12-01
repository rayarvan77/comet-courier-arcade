// Comet Courier — the game itself.
// One job: own the state machine (title / playing / paused / game over),
// run the loop, apply the score rules, and wire input, audio, the wave
// director and the renderer together. The rules live here; the drawing
// lives in render.js, the spawning in waves.js, the motion in entities.js.

import { VIEW_W, VIEW_H, DRONE, SCORING, POWERUPS, waveParams } from './config.js';
import { mulberry32 } from './random.js';
import { Sfx } from './audio.js';
import { Input } from './input.js';
import {
  makeDrone, makeAsteroid, updateDrone, updateAsteroid, updateParcel,
  updateParticles, updateFloaters, circlesHit, shatter, makeParticle,
  makeFloater,
} from './entities.js';
import { Director } from './waves.js';
import { draw } from './render.js';
import { setupShot } from './shots.js';

const BEST_KEY = 'comet-courier-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be blocked on a hosted page; the best score is a nicety.
  }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const g = {
  screen: 'title',
  time: 0,
  frozen: false,
  score: 0,
  combo: 0,
  comboTimer: 0,
  lives: DRONE.startLives,
  wave: 1,
  best: loadBest(),
  parcelsNeeded: 6,
  parcelsCollected: 0,
  stats: { wavesCleared: 0, parcels: 0, smashed: 0, bestCombo: 0 },
  drone: makeDrone(),
  asteroids: [],
  parcels: [],
  powerups: [],
  particles: [],
  floaters: [],
  shake: 0,
  bannerText: '',
  bannerSub: '',
  bannerT: 0,
  rng: Math.random,
  waveParams,
  sfx: new Sfx(),
  input: null,
  director: null,
};

g.input = new Input(canvas);
g.director = new Director(g);

g.banner = (text, sub = '') => {
  g.bannerText = text;
  g.bannerSub = sub;
  g.bannerT = 1.9;
};

g.explode = (x, y) => {
  shatter(g.particles, x, y, '#ffd166', 22, 260);
  shatter(g.particles, x, y, '#ef476f', 12, 180);
  shatter(g.particles, x, y, '#8d99ae', 10, 140);
};

function newGame() {
  g.score = 0;
  g.combo = 0;
  g.comboTimer = 0;
  g.lives = DRONE.startLives;
  g.wave = 1;
  g.stats = { wavesCleared: 0, parcels: 0, smashed: 0, bestCombo: 0 };
  g.drone = makeDrone();
  g.asteroids = [];
  g.parcels = [];
  g.powerups = [];
  g.particles = [];
  g.floaters = [];
  g.shake = 0;
  g.rng = Math.random;
  g.director.startWave(1);
  g.banner('WAVE 1', 'Collect the parcels — dash through small rocks');
  g.screen = 'playing';
  g.sfx.ensure();
  g.sfx.startMusic();
  g.sfx.click();
}

function gameOver() {
  g.screen = 'gameover';
  g.drone.alive = false;
  // Clear any stale start/dash edges (a Space pressed mid-flight must not
  // instantly restart the game the moment this screen appears).
  g.input.consumeStart();
  g.input.consumeDash();
  g.input.consumePressed('Space');
  g.explode(g.drone.x, g.drone.y);
  g.shake = 1;
  g.sfx.boom();
  g.sfx.gameOver();
  g.sfx.stopMusic();
  if (g.score > g.best) {
    g.best = g.score;
    saveBest(g.best);
  }
}

function collectParcel(p) {
  g.combo = Math.min(g.combo + 1, SCORING.maxCombo);
  g.comboTimer = SCORING.comboWindow;
  g.stats.bestCombo = Math.max(g.stats.bestCombo, g.combo);
  const gold = p.kind === 'gold';
  const gained = (gold ? SCORING.goldParcel : SCORING.parcel) * (gold ? 1 : g.combo);
  g.score += gained;
  g.stats.parcels++;
  g.parcelsCollected++;
  g.floaters.push(makeFloater(p.x, p.y - 18, `+${gained}`, gold ? '#f4d35e' : '#ffd166', gold ? 26 : 22));
  shatter(g.particles, p.x, p.y, gold ? '#f4d35e' : '#ffb703', 8, 120);
  if (gold) g.sfx.gold();
  else g.sfx.pickup(g.combo);
  if (g.parcelsCollected >= g.parcelsNeeded) {
    const bonus = SCORING.waveBonus * g.wave;
    g.score += bonus;
    g.stats.wavesCleared++;
    g.floaters.push(makeFloater(VIEW_W / 2, 300, `WAVE BONUS +${bonus}`, '#4cc9f0', 30));
    g.banner(`WAVE ${g.wave} CLEAR!`, `Bonus +${bonus} — next wave incoming`);
    g.sfx.waveClear();
    g.director.clearing = 1.8;
  }
}

function hitRock(a, index) {
  const d = g.drone;
  // Dashing through a small rock smashes it instead of hurting you.
  if (d.dashTime > 0 && a.r <= DRONE.smashMaxRock) {
    g.asteroids.splice(index, 1);
    g.score += SCORING.smash;
    g.stats.smashed++;
    g.floaters.push(makeFloater(a.x, a.y, `+${SCORING.smash}`, '#caf0f8', 20));
    shatter(g.particles, a.x, a.y, '#8d99ae', 14, 220);
    g.sfx.smash();
    return;
  }
  if (d.invuln > 0) return;
  // A shield eats the hit and the rock with it.
  if (d.shield) {
    d.shield = false;
    g.asteroids.splice(index, 1);
    shatter(g.particles, a.x, a.y, '#4cc9f0', 16, 240);
    g.floaters.push(makeFloater(d.x, d.y - 30, 'SHIELD DOWN', '#4cc9f0', 20));
    g.shake = 0.7;
    d.invuln = 1.2;
    g.sfx.smash();
    return;
  }
  g.asteroids.splice(index, 1);
  g.lives--;
  g.combo = 0;
  g.comboTimer = 0;
  g.shake = 1;
  g.explode(d.x, d.y);
  d.invuln = DRONE.invulnTime;
  // Knock the drone away from the rock so the next frame is survivable.
  const dx = d.x - a.x;
  const dy = d.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  d.vx = (dx / len) * 260;
  d.vy = (dy / len) * 260;
  g.sfx.boom();
  if (g.lives <= 0) gameOver();
}

// One fixed simulation step. `thrust` is a unit vector (or zero); when
// `dash` is true the drone tries to dash this step. The screenshot poses
// call this directly with scripted input.
g.step = (dt, thrust, dash) => {
  const d = g.drone;
  if (g.screen === 'playing' && d.alive) {
    const dashed = updateDrone(d, thrust, dt, dash);
    if (dashed) {
      g.sfx.dash();
      for (let i = 0; i < 8; i++) {
        g.particles.push(makeParticle(
          d.x - Math.cos(d.angle) * 18, d.y - Math.sin(d.angle) * 18,
          {
            kind: 'spark', vx: -Math.cos(d.angle) * 120, vy: -Math.sin(d.angle) * 120,
            life: 0.3, size: 3, color: '#ffe9a8',
          },
        ));
      }
    }
    if (d.thrusting && Math.random() < dt * 30) {
      g.particles.push(makeParticle(
        d.x - Math.cos(d.angle) * 14, d.y - Math.sin(d.angle) * 14,
        {
          kind: 'spark',
          vx: -Math.cos(d.angle) * 90 + (Math.random() - 0.5) * 40,
          vy: -Math.sin(d.angle) * 90 + (Math.random() - 0.5) * 40,
          life: 0.25, size: 2.5, color: '#ff9f1c',
        },
      ));
    }
    if (g.comboTimer > 0) {
      g.comboTimer -= dt;
      if (g.comboTimer <= 0) g.combo = 0;
    }
    g.director.update(dt);

    for (let i = g.asteroids.length - 1; i >= 0; i--) {
      const a = g.asteroids[i];
      updateAsteroid(a, dt);
      if (a.x < -90 || a.x > VIEW_W + 90 || a.y < -90 || a.y > VIEW_H + 90) {
        g.asteroids.splice(i, 1);
        continue;
      }
      if (d.alive && circlesHit(d, a, -2)) hitRock(a, i);
    }
    const magnetOn = d.magnet > 0;
    for (let i = g.parcels.length - 1; i >= 0; i--) {
      const p = g.parcels[i];
      updateParcel(p, dt, d, magnetOn);
      if (d.alive && circlesHit(d, p, 6)) {
        g.parcels.splice(i, 1);
        collectParcel(p);
      }
    }
    for (let i = g.powerups.length - 1; i >= 0; i--) {
      const p = g.powerups[i];
      updateParcel(p, dt, d, false);
      if (d.alive && circlesHit(d, p, 6)) {
        g.powerups.splice(i, 1);
        if (p.kind === 'shield') {
          d.shield = true;
          g.floaters.push(makeFloater(d.x, d.y - 30, 'SHIELD UP', '#4cc9f0', 20));
        } else {
          d.magnet = POWERUPS.magnetSeconds;
          g.floaters.push(makeFloater(d.x, d.y - 30, 'MAGNET 8s', '#f72585', 20));
        }
        g.sfx.gold();
      }
    }
  }
  if (g.bannerT > 0) g.bannerT -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 1.6);
  updateParticles(g.particles, dt);
  updateFloaters(g.floaters, dt);
  // On the title screen the storm still drifts behind the menu.
  if (g.screen === 'title') {
    for (const a of g.asteroids) updateAsteroid(a, dt);
    for (const p of g.parcels) updateParcel(p, dt, null, false);
    if (g.asteroids.length < 6 && Math.random() < dt * 0.5) {
      g.asteroids.push(makeAsteroid(mulberry32((Math.random() * 1e9) | 0), waveParams(1)));
    }
  }
};

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  if (g.frozen) {
    draw(ctx, g);
    return;
  }
  g.time += dt;
  const input = g.input;

  if (input.consumePressed('KeyM')) {
    g.sfx.ensure();
    g.sfx.setMuted(!g.sfx.muted);
  }

  if (g.screen === 'title') {
    g.sfx.ensure();
    if (input.consumeStart()) {
      input.consumeDash();
      newGame();
    }
  } else if (g.screen === 'playing') {
    if (input.consumePressed('KeyP')) {
      g.screen = 'paused';
      g.sfx.click();
    }
    // Drain a start edge pressed mid-flight: it must not queue a restart.
    input.consumeStart();
    const thrust = input.thrustVector(g.drone.x, g.drone.y);
    const dash = input.consumeDash();
    g.step(dt, thrust, dash);
  } else if (g.screen === 'paused') {
    if (input.consumePressed('KeyP')) {
      g.screen = 'playing';
      g.sfx.click();
    }
    input.consumeDash();
    input.consumeStart();
  } else if (g.screen === 'gameover') {
    if (input.consumeStart()) {
      input.consumeDash();
      newGame();
    }
  }
  draw(ctx, g);
}

// The title screen opens over a live storm, so the first paint is already
// a game, not an empty page.
g.director.startWave(1);
g.asteroids = g.asteroids.slice(0, 6);
g.parcels = g.parcels.slice(0, 3);
g.screen = 'title';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') ?? 7) || 7;
  setupShot(g, shot, seed);
}

requestAnimationFrame(frame);

// A handle for the headless play-test: what the game itself says happened.
window.__game = {
  get screen() { return g.screen; },
  get score() { return g.score; },
  get lives() { return g.lives; },
  get wave() { return g.wave; },
  get combo() { return g.combo; },
  get parcels() { return g.parcels.length; },
  get asteroids() { return g.asteroids.length; },
  get best() { return g.best; },
  state: g,
  input: g.input,
  newGame,
};
