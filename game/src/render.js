// Comet Courier — everything the player sees.
// One job: draw the background, the entities, the HUD and the screens on
// the canvas. It reads game state and changes nothing.

import { VIEW_W, VIEW_H, COLORS, HUD_TOP, DRONE } from './config.js';
import { mulberry32, rr } from './random.js';

let bgCanvas = null;
let stars = null;

function buildBackground() {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = VIEW_W;
  bgCanvas.height = VIEW_H;
  const b = bgCanvas.getContext('2d');
  const grad = b.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(0.55, COLORS.spaceMid);
  grad.addColorStop(1, COLORS.spaceBottom);
  b.fillStyle = grad;
  b.fillRect(0, 0, VIEW_W, VIEW_H);
  // Soft nebula blobs: three wide radial gradients, no images needed.
  const blobs = [
    { x: 220, y: 180, r: 420, c: COLORS.nebulaPurple },
    { x: 1050, y: 120, r: 380, c: COLORS.nebulaTeal },
    { x: 900, y: 620, r: 460, c: COLORS.nebulaAmber },
    { x: 180, y: 640, r: 300, c: COLORS.nebulaPurple },
  ];
  for (const blob of blobs) {
    const g = b.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
    g.addColorStop(0, blob.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = g;
    b.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
  }
}

function buildStars() {
  const rng = mulberry32(1337);
  stars = [];
  const layers = [
    { n: 110, size: 1, color: COLORS.starWhite, par: 0.02 },
    { n: 70, size: 1.6, color: COLORS.starBlue, par: 0.05 },
    { n: 36, size: 2.4, color: COLORS.starAmber, par: 0.09 },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.n; i++) {
      stars.push({
        x: rr(rng, 0, VIEW_W),
        y: rr(rng, 0, VIEW_H),
        size: layer.size * rr(rng, 0.7, 1.3),
        color: layer.color,
        par: layer.par,
        tw: rr(rng, 0, Math.PI * 2),
      });
    }
  }
}

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 700, align = 'center') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawBackground(ctx, g) {
  if (!bgCanvas) buildBackground();
  if (!stars) buildStars();
  ctx.drawImage(bgCanvas, 0, 0);
  // Parallax: the stars drift a touch against the drone, so flying feels fast.
  const ox = (g.drone.x - VIEW_W / 2) * -1;
  const oy = (g.drone.y - VIEW_H / 2) * -1;
  for (const s of stars) {
    const x = (((s.x + ox * s.par) % VIEW_W) + VIEW_W) % VIEW_W;
    const y = (((s.y + oy * s.par) % VIEW_H) + VIEW_H) % VIEW_H;
    const twinkle = 0.65 + 0.35 * Math.sin(g.time * 1.7 + s.tw);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = s.color;
    ctx.fillRect(x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawDrone(ctx, d, time) {
  ctx.save();
  ctx.translate(d.x, d.y);
  if (d.invuln > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  // Thruster flame, flickering while thrusting.
  if (d.thrusting) {
    const flick = 16 + Math.sin(time * 42) * 5 + Math.random() * 4;
    ctx.rotate(d.angle);
    const fg = ctx.createLinearGradient(-8, 0, -8 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    fg.addColorStop(1, 'rgba(255, 159, 28, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-8 - flick, 0);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-d.angle);
  }
  // Dash streak.
  if (d.dashTime > 0) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(d.angle) * 14, -Math.sin(d.angle) * 14);
    ctx.lineTo(-Math.cos(d.angle) * 46, -Math.sin(d.angle) * 46);
    ctx.stroke();
  }
  ctx.rotate(d.angle);
  // Hull: a dart with swept wings and a parcel bay on its back.
  const body = ctx.createLinearGradient(-12, 0, 20, 0);
  body.addColorStop(0, '#f4a261');
  body.addColorStop(0.5, COLORS.droneBody);
  body.addColorStop(1, '#fff3b0');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, 11);
  ctx.lineTo(-13, 5);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-13, -5);
  ctx.lineTo(-8, -11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.droneTrim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#90e0ef';
  ctx.beginPath();
  ctx.arc(7, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Parcel bay: a tiny amber crate strapped on top.
  ctx.fillStyle = COLORS.parcel;
  ctx.fillRect(-4, -8.5, 8, 5);
  ctx.strokeStyle = '#7f4f00';
  ctx.lineWidth = 1;
  ctx.strokeRect(-4, -8.5, 8, 5);
  ctx.restore();
  // Shield ring.
  if (d.shield) {
    ctx.save();
    ctx.strokeStyle = COLORS.shield;
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 5);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawAsteroid(ctx, a) {
  if (a.kind === 'comet' && a.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < a.trail.length; i++) {
      const f = i / a.trail.length;
      ctx.strokeStyle = `rgba(144, 224, 239, ${(f * 0.5).toFixed(3)})`;
      ctx.lineWidth = 1 + f * 5;
      ctx.beginPath();
      ctx.moveTo(a.trail[i - 1].x, a.trail[i - 1].y);
      ctx.lineTo(a.trail[i].x, a.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  const grad = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, a.r * 0.1, 0, 0, a.r * 1.15);
  grad.addColorStop(0, a.kind === 'comet' ? COLORS.cometHead : COLORS.rockRim);
  grad.addColorStop(0.55, COLORS.rock);
  grad.addColorStop(1, COLORS.rockDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  a.shape.verts.forEach((v, i) => {
    const x = Math.cos(v.a) * v.r;
    const y = Math.sin(v.a) * v.r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 24, 40, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(30, 34, 52, 0.45)';
  for (const c of a.shape.craters) {
    ctx.beginPath();
    ctx.arc(Math.cos(c.a) * c.d, Math.sin(c.a) * c.d, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParcel(ctx, p, time) {
  const bob = Math.sin(p.bob) * 3;
  const gold = p.kind === 'gold';
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.shadowColor = gold ? COLORS.goldGlow : COLORS.parcelGlow;
  ctx.shadowBlur = 18;
  ctx.rotate(Math.sin(p.bob * 0.7) * 0.12);
  const s = p.r;
  ctx.fillStyle = gold ? COLORS.goldParcel : COLORS.parcel;
  panel(ctx, -s, -s * 0.8, s * 2, s * 1.6, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Ribbon cross and bow.
  ctx.strokeStyle = gold ? '#b08900' : '#7f4f00';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.8);
  ctx.lineTo(0, s * 0.8);
  ctx.moveTo(-s, 0);
  ctx.lineTo(s, 0);
  ctx.stroke();
  ctx.fillStyle = gold ? '#fff3b0' : '#ffe8a3';
  ctx.beginPath();
  ctx.arc(0, -s * 0.8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (gold) {
    // A sparkle that says "worth the risk".
    const tw = 0.5 + 0.5 * Math.sin(time * 6 + p.bob);
    ctx.save();
    ctx.globalAlpha = tw;
    ctx.strokeStyle = '#fffbe6';
    ctx.lineWidth = 1.5;
    const x = p.x + 14;
    const y = p.y - 16 + bob;
    ctx.beginPath();
    ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y);
    ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPowerup(ctx, p, time) {
  const bob = Math.sin(p.bob) * 3;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.shadowColor = p.kind === 'shield' ? COLORS.shield : COLORS.magnet;
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(10, 14, 42, 0.9)';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = p.kind === 'shield' ? COLORS.shield : COLORS.magnet;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = p.kind === 'shield' ? COLORS.shield : COLORS.magnet;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (p.kind === 'shield') {
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(8, -5);
    ctx.lineTo(8, 2);
    ctx.quadraticCurveTo(8, 9, 0, 11);
    ctx.quadraticCurveTo(-8, 9, -8, 2);
    ctx.lineTo(-8, -5);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.5, 0);
    ctx.lineTo(-1, 3.5);
    ctx.lineTo(4.5, -3.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -1, 7, Math.PI, 0);
    ctx.moveTo(-7, -1);
    ctx.lineTo(-7, 6);
    ctx.moveTo(7, -1);
    ctx.lineTo(7, 6);
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, p.kind === 'shield' ? 'SHIELD' : 'MAGNET', p.x, p.y + 30 + bob, 11, COLORS.textDim, 700);
}

function drawParticles(ctx, list) {
  for (const p of list) {
    const f = p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, f);
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + (1 - f) * 46, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'chip') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * f + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloaters(ctx, list) {
  for (const f of list) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (f.life / f.maxLife) * 1.6));
    text(ctx, f.text, f.x, f.y, f.size, f.color, 800);
    ctx.restore();
  }
}

function drawMiniDrone(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-Math.PI / 2 + 0.35);
  ctx.fillStyle = COLORS.droneBody;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-5, 6);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHUD(ctx, g) {
  // A soft top strip so the score stays readable over bright nebulae.
  const strip = ctx.createLinearGradient(0, 0, 0, HUD_TOP + 8);
  strip.addColorStop(0, 'rgba(4, 5, 13, 0.72)');
  strip.addColorStop(1, 'rgba(4, 5, 13, 0)');
  ctx.fillStyle = strip;
  ctx.fillRect(0, 0, VIEW_W, HUD_TOP + 8);

  // Lives, top-left, as little drones.
  for (let i = 0; i < Math.max(0, g.lives); i++) {
    drawMiniDrone(ctx, 30 + i * 30, 30, 1);
  }
  if (g.lives <= 0) text(ctx, 'NO LIVES', 30, 30, 13, COLORS.danger, 800, 'left');
  if (g.drone.shield) {
    ctx.save();
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(30 + Math.max(0, g.lives) * 30 + 12, 30, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'SHIELD', 30 + Math.max(0, g.lives) * 30 + 28, 30, 12, COLORS.shield, 800, 'left');
  }

  // Score, top-centre.
  text(ctx, 'SCORE', VIEW_W / 2, 18, 12, COLORS.textDim, 700);
  text(ctx, String(g.score).padStart(6, '0'), VIEW_W / 2, 44, 32, COLORS.scoreGold, 800);
  if (g.combo > 1) {
    const cw = 120;
    const frac = Math.max(0, g.comboTimer / 3.5);
    text(ctx, `COMBO ×${g.combo}`, VIEW_W / 2, 66, 15, '#ff8fa3', 800);
    ctx.fillStyle = 'rgba(255, 143, 163, 0.35)';
    ctx.fillRect(VIEW_W / 2 - cw / 2, 76, cw, 4);
    ctx.fillStyle = '#ff8fa3';
    ctx.fillRect(VIEW_W / 2 - cw / 2, 76, cw * frac, 4);
  }

  // Wave and parcels, top-right.
  text(ctx, `WAVE ${g.wave}`, VIEW_W - 24, 26, 24, COLORS.text, 800, 'right');
  text(ctx, `PARCELS ${g.parcelsCollected}/${g.parcelsNeeded}`, VIEW_W - 24, 52, 14, COLORS.textDim, 700, 'right');
  if (g.drone.magnet > 0) {
    text(ctx, `MAGNET ${Math.ceil(g.drone.magnet)}s`, VIEW_W - 24, 72, 12, COLORS.magnet, 800, 'right');
  }

  // Dash cooldown, bottom-centre.
  const dashReady = g.drone.dashCd <= 0;
  const frac = dashReady ? 1 : 1 - g.drone.dashCd / DRONE.dashCooldown;
  text(ctx, dashReady ? 'DASH READY — SPACE' : 'DASH', VIEW_W / 2, VIEW_H - 34, 12, dashReady ? COLORS.droneGlow : COLORS.textDim, 800);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(VIEW_W / 2 - 70, VIEW_H - 24, 140, 5);
  ctx.fillStyle = dashReady ? COLORS.droneGlow : COLORS.thruster;
  ctx.fillRect(VIEW_W / 2 - 70, VIEW_H - 24, 140 * frac, 5);

  text(ctx, 'M SOUND · P PAUSE', 18, VIEW_H - 18, 11, COLORS.textDim, 600, 'left');
}

function drawBanner(ctx, g) {
  if (!g.bannerText || g.bannerT <= 0) return;
  const f = Math.min(1, g.bannerT / 0.4);
  ctx.save();
  ctx.globalAlpha = Math.min(1, f * 2);
  text(ctx, g.bannerText, VIEW_W / 2, 190, 52, COLORS.text, 900);
  if (g.bannerSub) text(ctx, g.bannerSub, VIEW_W / 2, 232, 18, COLORS.textDim, 600);
  ctx.restore();
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(4, 5, 13, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const glow = ctx.createLinearGradient(VIEW_W / 2 - 320, 0, VIEW_W / 2 + 320, 0);
  glow.addColorStop(0, '#ff9f1c');
  glow.addColorStop(0.5, '#ffd166');
  glow.addColorStop(1, '#ef476f');
  ctx.save();
  ctx.shadowColor = 'rgba(255, 209, 102, 0.7)';
  ctx.shadowBlur = 26;
  text(ctx, 'COMET COURIER', VIEW_W / 2, 178, 76, '#fff3b0', 900);
  ctx.restore();
  text(ctx, 'Deliver the parcels. Dodge the storm.', VIEW_W / 2, 238, 22, COLORS.text, 600);
  text(ctx, 'Dash through small rocks — the big ones end your run.', VIEW_W / 2, 268, 16, COLORS.textDim, 600);

  // Controls card.
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 42, 0.72)';
  panel(ctx, VIEW_W / 2 - 300, 310, 600, 148, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const rows = [
    ['ARROWS / WASD', 'thrust the drone'],
    ['MOUSE (hold)', 'steer toward the cursor'],
    ['SPACE', 'dash — smashes small rocks'],
    ['P', 'pause      ·      M  sound on / off'],
  ];
  rows.forEach((row, i) => {
    text(ctx, row[0], VIEW_W / 2 - 280, 340 + i * 32, 15, COLORS.droneGlow, 800, 'left');
    text(ctx, row[1], VIEW_W / 2 + 30, 340 + i * 32, 15, COLORS.text, 600, 'left');
  });
  ctx.restore();

  const pulse = 0.7 + 0.3 * Math.sin(g.time * 3);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS SPACE OR CLICK TO FLY', VIEW_W / 2, 508, 24, COLORS.droneGlow, 800);
  ctx.restore();
  if (g.best > 0) text(ctx, `BEST SCORE  ${g.best}`, VIEW_W / 2, 552, 18, COLORS.textDim, 700);
  text(ctx, '3 lives · waves get faster · chain parcels for combos', VIEW_W / 2, 600, 15, COLORS.textDim, 600);
}

function drawPaused(ctx, g) {
  ctx.fillStyle = 'rgba(4, 5, 13, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, 320, 56, COLORS.text, 900);
  text(ctx, 'Press P to keep flying', VIEW_W / 2, 378, 18, COLORS.textDim, 600);
}

function drawGameOver(ctx, g) {
  ctx.fillStyle = 'rgba(4, 5, 13, 0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'COURIER DOWN', VIEW_W / 2, 150, 64, '#ff8fa3', 900);
  text(ctx, 'The storm keeps the parcels this time.', VIEW_W / 2, 200, 18, COLORS.textDim, 600);
  text(ctx, 'FINAL SCORE', VIEW_W / 2, 268, 15, COLORS.textDim, 700);
  text(ctx, String(g.score), VIEW_W / 2, 318, 58, COLORS.scoreGold, 900);
  const bestLine = g.score >= g.best && g.score > 0 ? `NEW BEST!  ${g.best}` : `BEST  ${g.best}`;
  text(ctx, bestLine, VIEW_W / 2, 372, 20, g.score >= g.best && g.score > 0 ? COLORS.droneGlow : COLORS.textDim, 800);

  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 42, 0.72)';
  panel(ctx, VIEW_W / 2 - 260, 410, 520, 118, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const stats = [
    [`WAVES CLEARED  ${g.stats.wavesCleared}`, `PARCELS DELIVERED  ${g.stats.parcels}`],
    [`ROCKS SMASHED  ${g.stats.smashed}`, `BEST COMBO  ×${g.stats.bestCombo}`],
  ];
  stats.forEach((row, i) => {
    text(ctx, row[0], VIEW_W / 2 - 240, 442 + i * 40, 16, COLORS.text, 700, 'left');
    text(ctx, row[1], VIEW_W / 2 + 20, 442 + i * 40, 16, COLORS.text, 700, 'left');
  });
  ctx.restore();

  const pulse = 0.7 + 0.3 * Math.sin(g.time * 3);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS SPACE TO FLY AGAIN', VIEW_W / 2, 586, 24, COLORS.droneGlow, 800);
  ctx.restore();
}

export function draw(ctx, g) {
  ctx.save();
  if (g.shake > 0.2) {
    const mag = g.shake * 9;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawBackground(ctx, g);
  for (const a of g.asteroids) drawAsteroid(ctx, a);
  for (const p of g.parcels) drawParcel(ctx, p, g.time);
  for (const p of g.powerups) drawPowerup(ctx, p, g.time);
  if (g.screen !== 'gameover' || g.drone.alive) drawDrone(ctx, g.drone, g.time);
  drawParticles(ctx, g.particles);
  drawFloaters(ctx, g.floaters);
  if (g.screen === 'playing' || g.screen === 'paused') drawHUD(ctx, g);
  drawBanner(ctx, g);
  if (g.screen === 'title') drawTitle(ctx, g);
  if (g.screen === 'paused') drawPaused(ctx, g);
  if (g.screen === 'gameover') {
    drawHUD(ctx, g);
    drawGameOver(ctx, g);
  }
  ctx.restore();
}
