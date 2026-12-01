// Comet Courier — deterministic screenshot poses.
// One job: given ?shot=start|play|wave|end&seed=N, build one exact scene
// from a seeded RNG, run the simulation a fixed number of frames, then
// freeze it so the captured image is the same every time. These poses are
// only for the maker's screenshots; normal play never calls this file.

import { mulberry32, rr } from './random.js';
import { makeAsteroid, makeParcel, makePowerup } from './entities.js';
import { VIEW_W, VIEW_H } from './config.js';

function scatterRocks(g, rng, count, params) {
  for (let i = 0; i < count; i++) {
    const a = makeAsteroid(rng, params);
    a.x = rr(rng, 60, VIEW_W - 60);
    a.y = rr(rng, 110, VIEW_H - 120);
    g.asteroids.push(a);
  }
}

function scatterParcels(g, rng, count, params) {
  for (let i = 0; i < count; i++) {
    g.parcels.push(makeParcel(rng, params));
  }
}

// Run the live simulation for `frames` fixed steps with a scripted thrust,
// so the pose has real motion in it (drifting rocks, a thruster flame,
// a combo timer mid-countdown) instead of a hand-placed diorama.
function runFrames(g, frames, thrust) {
  const dt = 1 / 60;
  for (let i = 0; i < frames; i++) {
    g.step(dt, thrust, false);
  }
  g.frozen = true;
}

export function setupShot(g, name, seed) {
  const rng = mulberry32(seed);
  g.rng = rng;
  g.asteroids = [];
  g.parcels = [];
  g.powerups = [];
  g.particles = [];
  g.floaters = [];
  g.shake = 0;
  g.bannerText = '';
  g.bannerSub = '';
  g.bannerT = 0;
  g.drone.x = VIEW_W / 2;
  g.drone.y = VIEW_H / 2 + 60;
  g.drone.vx = 0;
  g.drone.vy = 0;
  g.drone.invuln = 0;
  g.drone.shield = false;
  g.drone.magnet = 0;
  g.drone.dashCd = 0;
  g.drone.dashTime = 0;
  g.drone.alive = true;

  if (name === 'start') {
    g.screen = 'title';
    g.score = 0;
    g.lives = 3;
    g.wave = 1;
    g.combo = 0;
    g.comboTimer = 0;
    g.parcelsNeeded = 6;
    g.parcelsCollected = 0;
    g.best = 7320;
    scatterRocks(g, rng, 7, g.waveParams(1));
    scatterParcels(g, rng, 3, g.waveParams(1));
    runFrames(g, 45, { x: 0, y: 0 });
    return;
  }

  if (name === 'play') {
    g.screen = 'playing';
    g.score = 1250;
    g.lives = 3;
    g.wave = 2;
    g.combo = 3;
    g.comboTimer = 2.4;
    g.stats.bestCombo = 3;
    g.director.startWave(2);
    g.parcelsCollected = 3;
    g.parcelsNeeded = 7;
    scatterRocks(g, rng, 6, g.waveParams(2));
    scatterParcels(g, rng, 3, g.waveParams(2));
    g.drone.x = VIEW_W / 2 - 120;
    g.drone.y = VIEW_H / 2 + 40;
    runFrames(g, 75, { x: 0.7, y: -0.7 });
    return;
  }

  if (name === 'wave') {
    g.screen = 'playing';
    g.score = 4800;
    g.lives = 2;
    g.wave = 5;
    g.combo = 5;
    g.comboTimer = 3.1;
    g.stats.bestCombo = 6;
    g.stats.parcels = 31;
    g.director.startWave(5);
    g.parcelsCollected = 4;
    g.parcelsNeeded = 10;
    scatterRocks(g, rng, 12, g.waveParams(5));
    scatterParcels(g, rng, 4, g.waveParams(5));
    // A gold parcel out near the rocks: the risk/reward moment.
    g.parcels.push(makeParcel(rng, { ...g.waveParams(5), goldChance: 1 }, VIEW_W - 260, 210));
    g.drone.shield = true;
    g.drone.magnet = 6;
    g.drone.invuln = 2; // no hit may eat the shield during the scripted frames
    // Park the spare magnet low-left, clear of the banner.
    const spareMagnet = makePowerup(rng, 'magnet');
    spareMagnet.x = 180;
    spareMagnet.y = 580;
    g.powerups.push(spareMagnet);
    g.banner('WAVE 5', 'Crosswind! The storm is pushing sideways');
    // Park the drone left of centre so the banner never covers it.
    g.drone.x = VIEW_W / 2 - 330;
    g.drone.y = VIEW_H / 2 + 150;
    runFrames(g, 55, { x: 0.2, y: -0.9 });
    // Re-assert the pose: the sim may have collected the power-up or left
    // floaters behind; the shot shows the shield up and the magnet running.
    g.floaters = [];
    g.drone.shield = true;
    g.drone.magnet = 6;
    g.drone.invuln = 0;
    return;
  }

  // 'end' and anything unknown: the game-over screen with a final score.
  g.screen = 'gameover';
  g.score = 7320;
  g.best = 7320;
  g.lives = 0;
  g.wave = 4;
  g.combo = 0;
  g.comboTimer = 0;
  g.parcelsNeeded = 9;
  g.parcelsCollected = 6;
  g.stats = { wavesCleared: 3, parcels: 27, smashed: 11, bestCombo: 7 };
  g.drone.alive = false;
  scatterRocks(g, rng, 8, g.waveParams(4));
  scatterParcels(g, rng, 2, g.waveParams(4));
  // Freeze an explosion mid-burst behind the panel.
  g.drone.x = VIEW_W / 2;
  g.drone.y = VIEW_H / 2 + 40;
  g.explode(g.drone.x, g.drone.y);
  runFrames(g, 12, { x: 0, y: 0 });
}
