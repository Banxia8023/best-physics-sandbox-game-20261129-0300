// Tumble Yard — all the drawing: sky, yard, bodies, particles, and the
// banners the screenshot scenes show. Everything is canvas 2D, no assets.
import { WORLD } from './config.js';

// Soft clouds, placed once per scene so a screenshot is stable.
const CLOUDS = [
  { x: 120, y: 90, s: 1.0 },
  { x: 420, y: 60, s: 0.7 },
  { x: 760, y: 110, s: 1.2 },
  { x: 1080, y: 70, s: 0.8 },
];

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawStar(ctx, x, y, r, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.target) {
    // A gold star, drawn over the box that carries it.
    const r = (b.kind === 'circle' ? b.r : Math.max(b.w, b.h) / 2) + 4;
    ctx.shadowColor = 'rgba(242, 194, 48, 0.8)';
    ctx.shadowBlur = 18;
    drawStar(ctx, 0, 0, r);
    const grad = ctx.createRadialGradient(-5, -6, 2, 0, 0, r);
    grad.addColorStop(0, '#ffe27a');
    grad.addColorStop(1, '#e8a90c');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#a97e0e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (b.kind === 'circle') {
    const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
    grad.addColorStop(0, b.light);
    grad.addColorStop(1, b.color);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = b.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // A spoke so the spin is visible.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.r * 0.8, 0);
    ctx.stroke();
    if (b.label === 'cannon') {
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const w = b.w;
    const h = b.h;
    const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    grad.addColorStop(0, b.light);
    grad.addColorStop(1, b.color);
    ctx.fillStyle = grad;
    roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(6, h / 2 - 1));
    ctx.fill();
    ctx.strokeStyle = b.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Wood grain, or rivets on metal.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 1.5;
    if (b.material === 'wood' && h <= 20) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 8, 0);
      ctx.lineTo(w / 2 - 8, 0);
      ctx.stroke();
    } else if (b.material === 'metal') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      for (const [rx, ry] of [[-w / 2 + 8, -h / 2 + 8], [w / 2 - 8, -h / 2 + 8], [-w / 2 + 8, h / 2 - 8], [w / 2 - 8, h / 2 - 8]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.pinned) {
      // A pin marker on anchored parts.
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBackground(ctx, time) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  sky.addColorStop(0, '#6fb7f2');
  sky.addColorStop(0.55, '#a8d8f8');
  sky.addColorStop(1, '#e8f6ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1120, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
  ctx.beginPath();
  ctx.arc(1120, 110, 64, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift slowly with time; the shot scenes use a fixed time.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  for (const c of CLOUDS) {
    const x = ((c.x + time * 6) % (WORLD.width + 240)) - 120;
    ctx.beginPath();
    ctx.arc(x, c.y, 26 * c.s, 0, Math.PI * 2);
    ctx.arc(x + 28 * c.s, c.y + 6, 20 * c.s, 0, Math.PI * 2);
    ctx.arc(x - 28 * c.s, c.y + 8, 18 * c.s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8ecb8a';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.floorY);
  ctx.quadraticCurveTo(320, 600, 640, WORLD.floorY);
  ctx.quadraticCurveTo(960, 620, WORLD.width, WORLD.floorY);
  ctx.lineTo(WORLD.width, WORLD.floorY);
  ctx.closePath();
  ctx.fill();
  // The yard floor.
  ctx.fillStyle = '#7fb069';
  ctx.fillRect(0, WORLD.floorY, WORLD.width, WORLD.height - WORLD.floorY);
  ctx.fillStyle = '#6a9a58';
  ctx.fillRect(0, WORLD.floorY, WORLD.width, 6);
  // Faint grid on the floor, for judging distances.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 40; x < WORLD.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, WORLD.floorY + 6);
    ctx.lineTo(x, WORLD.height);
    ctx.stroke();
  }
  // Fence posts along the back.
  ctx.fillStyle = '#a9805a';
  for (let x = 30; x < WORLD.width; x += 120) {
    ctx.fillRect(x, WORLD.floorY - 34, 8, 34);
  }
  ctx.fillRect(0, WORLD.floorY - 30, WORLD.width, 5);
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, banner, world) {
  if (!banner) return;
  ctx.save();
  ctx.textAlign = 'center';
  if (banner === 'title') {
    ctx.fillStyle = 'rgba(20, 40, 70, 0.55)';
    roundRect(ctx, 290, 150, 700, 170, 18);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('TUMBLE YARD', 640, 225);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#ffe27a';
    ctx.fillText('Build it. Drop it. Watch it tumble.', 640, 270);
    ctx.fillStyle = '#d6ecff';
    ctx.font = '18px sans-serif';
    ctx.fillText('Pick a tool, stack a tower — then knock it down.', 640, 300);
  } else if (banner === 'result') {
    ctx.fillStyle = 'rgba(20, 40, 70, 0.6)';
    roundRect(ctx, 390, 140, 500, 180, 18);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('TARGETS DOWN!', 640, 205);
    ctx.fillStyle = '#fff';
    ctx.font = '28px sans-serif';
    ctx.fillText(`Stars ${world.targetsHit} / ${world.targetsTotal}   ·   Score ${world.score}`, 640, 255);
    ctx.fillStyle = '#d6ecff';
    ctx.font = '18px sans-serif';
    ctx.fillText('Every star knocked off its perch scores 25.', 640, 292);
  }
  ctx.restore();
}

// Draw one frame. `view` carries the transient UI state: the ghost preview,
// the drag line, the banner, and the shake offset.
export function render(ctx, engine, world, view) {
  ctx.save();
  if (view.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  }
  drawBackground(ctx, engine.time);
  for (const b of engine.bodies) drawBody(ctx, b);
  drawParticles(ctx, engine.particles);
  // Ghost preview of the part about to be spawned.
  if (view.ghost) {
    const g = view.ghost;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle || 0);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 2;
    if (g.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, g.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      roundRect(ctx, -g.w / 2, -g.h / 2, g.w, g.h, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  // Drag line from the cursor to the grabbed body.
  if (view.drag) {
    ctx.strokeStyle = 'rgba(44, 62, 80, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(view.drag.x, view.drag.y);
    ctx.lineTo(view.drag.bx, view.drag.by);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawBanner(ctx, view.banner, world);
  ctx.restore();
}
