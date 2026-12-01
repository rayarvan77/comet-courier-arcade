// Comet Courier — tuning, colours and wave tables.
// One job: every number the game balances on lives here, so tuning never
// means hunting through the physics or the renderer.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The playfield is the whole screen; the HUD sits on top of it.
export const HUD_TOP = 64;

export const COLORS = {
  spaceTop: '#0a0e2a',
  spaceMid: '#170b33',
  spaceBottom: '#04050d',
  starWhite: '#e8f0ff',
  starBlue: '#9fc4ff',
  starAmber: '#ffd9a0',
  nebulaPurple: 'rgba(124, 58, 237, 0.20)',
  nebulaTeal: 'rgba(45, 212, 191, 0.14)',
  nebulaAmber: 'rgba(245, 158, 11, 0.12)',
  droneBody: '#ffd166',
  droneTrim: '#ef476f',
  droneGlow: '#ffe9a8',
  thruster: '#ff9f1c',
  rock: '#8d99ae',
  rockDark: '#5c677d',
  rockRim: '#c3cede',
  cometHead: '#caf0f8',
  cometTail: 'rgba(144, 224, 239, 0.55)',
  parcel: '#ffb703',
  parcelGlow: 'rgba(255, 183, 3, 0.55)',
  goldParcel: '#f4d35e',
  goldGlow: 'rgba(244, 211, 94, 0.7)',
  shield: '#4cc9f0',
  magnet: '#f72585',
  text: '#f8f9fa',
  textDim: '#adb5bd',
  danger: '#ef476f',
  scoreGold: '#ffd166',
};

export const DRONE = {
  radius: 14,
  thrust: 1500, // px / s^2
  drag: 0.9, // exponential damping per second
  maxSpeed: 430,
  dashImpulse: 640,
  dashCooldown: 1.4, // seconds
  dashTime: 0.2, // seconds of smash window
  smashMaxRock: 26, // rocks this size or smaller shatter on a dash
  invulnTime: 2.0,
  startLives: 3,
};

export const SCORING = {
  parcel: 100,
  goldParcel: 500,
  smash: 50,
  waveBonus: 250, // multiplied by the wave number
  comboWindow: 3.5, // seconds to keep the chain alive
  maxCombo: 9,
};

export const POWERUPS = {
  shieldSeconds: 0, // lasts until it absorbs one hit
  magnetSeconds: 8,
  magnetRadius: 280,
  magnetPull: 520,
};

// Difficulty for a wave. Asteroid pressure climbs every wave; the parcel
// quota grows slowly so a wave always ends and the next one can begin.
export function waveParams(wave) {
  return {
    wave,
    parcelQuota: 5 + wave, // parcels to collect to clear the wave
    asteroidInterval: Math.max(0.55, 1.7 - wave * 0.14), // seconds between spawns
    asteroidSpeed: 46 + wave * 9, // base drift, px / s
    maxAsteroids: Math.min(26, 7 + wave * 2),
    rockMin: 12,
    rockMax: 30 + Math.min(24, wave * 3),
    cometChance: wave >= 3 ? Math.min(0.35, 0.08 + wave * 0.03) : 0,
    goldChance: 0.14, // chance a spawned parcel is gold
    powerupEvery: 2, // a power-up drops every N waves, at most one on screen
    crosswind: wave >= 4 ? (wave % 2 === 0 ? 14 : -14) : 0, // gentle sideways drift
  };
}
