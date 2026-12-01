// Comet Courier — the wave director.
// One job: decide what spawns, when, and how hard the current wave pushes.
// It never draws and never scores; it just feeds entities into the game.

import { VIEW_W, VIEW_H } from './config.js';
import { makeAsteroid, makeParcel, makePowerup } from './entities.js';
import { chance, rr } from './random.js';

export class Director {
  constructor(game) {
    this.game = game;
    this.params = null;
    this.asteroidTimer = 0;
    this.parcelTimer = 0;
    this.clearing = 0; // seconds left of the wave-clear breather
    this.powerupDropped = false;
    this.streamTimer = 0;
    this.streamLeft = 0;
  }

  startWave(wave) {
    const g = this.game;
    this.params = g.waveParams(wave);
    g.wave = wave;
    g.parcelsNeeded = this.params.parcelQuota;
    g.parcelsCollected = 0;
    this.asteroidTimer = 0.4;
    this.parcelTimer = 0.2;
    this.clearing = 0;
    this.powerupDropped = false;
    this.streamTimer = 6;
    this.streamLeft = 0;
    // Seed the wave with a few rocks already on screen so it opens busy.
    const rng = g.rng;
    const opening = Math.min(3 + wave, this.params.maxAsteroids);
    for (let i = 0; i < opening; i++) {
      const a = makeAsteroid(rng, this.params);
      a.x = rr(rng, 60, VIEW_W - 60);
      a.y = rr(rng, 110, VIEW_H - 120);
      g.asteroids.push(a);
    }
    // And one parcel near the drone, so the first move always has a goal.
    g.parcels.push(makeParcel(rng, this.params, g.drone.x + 180, g.drone.y - 60));
  }

  update(dt) {
    const g = this.game;
    if (this.clearing > 0) {
      this.clearing -= dt;
      if (this.clearing <= 0) {
        this.startWave(g.wave + 1);
        g.banner(`WAVE ${g.wave}`, this.waveSubtitle(g.wave));
        g.sfx.waveClear();
      }
      return;
    }
    const p = this.params;

    // Rocks keep coming while the wave has room for them.
    this.asteroidTimer -= dt;
    if (this.asteroidTimer <= 0 && g.asteroids.length < p.maxAsteroids) {
      g.asteroids.push(makeAsteroid(g.rng, p));
      this.asteroidTimer = p.asteroidInterval * rr(g.rng, 0.75, 1.25);
    }

    // Parcels trickle in until the quota is on the field or collected.
    this.parcelTimer -= dt;
    const onField = g.parcels.length;
    if (this.parcelTimer <= 0 && onField + g.parcelsCollected < p.parcelQuota + 2) {
      g.parcels.push(makeParcel(g.rng, p));
      this.parcelTimer = rr(g.rng, 1.1, 2.0);
    }

    // From wave 3, a comet stream: several fast streaks from one edge,
    // spaced 0.4 s apart so the player sees the warning and can move.
    if (g.wave >= 3) {
      this.streamTimer -= dt;
      if (this.streamTimer <= 0 && this.streamLeft === 0) {
        this.streamLeft = 3 + Math.min(3, g.wave - 2);
        this.streamTimer = 0.4;
      }
      if (this.streamLeft > 0 && this.streamTimer <= 0) {
        const side = chance(g.rng, 0.5) ? 'left' : 'right';
        const a = makeAsteroid(g.rng, { ...p, cometChance: 1 }, side);
        a.y = rr(g.rng, 100, VIEW_H - 100);
        g.asteroids.push(a);
        this.streamLeft--;
        this.streamTimer = 0.4;
      }
    }

    // One power-up per wave, dropped once the wave is half cleared.
    if (!this.powerupDropped && g.parcelsCollected >= Math.ceil(p.parcelQuota / 2)) {
      this.powerupDropped = true;
      const kind = g.wave % 2 === 0 ? 'magnet' : 'shield';
      g.powerups.push(makePowerup(g.rng, kind));
    }
  }

  waveSubtitle(wave) {
    if (wave === 2) return 'Denser rocks — dash through the small ones';
    if (wave === 3) return 'Comet streams incoming — watch the edges';
    if (wave === 4) return 'Crosswind! The storm is pushing sideways';
    if (wave >= 6) return 'The storm is at full fury now';
    return 'Faster rocks, more parcels';
  }
}
