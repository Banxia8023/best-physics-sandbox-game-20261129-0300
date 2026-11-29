// Tumble Yard — a small impulse-based 2D rigid-body engine.
// Circles and rotated boxes, gravity, sequential-impulse contacts with
// restitution and friction, a mouse spring, explosions, and sleep.
// Nothing here needs a library: the whole solver is below.
import { MATERIALS, SOLVER_ITERATIONS, SUBSTEPS, WORLD } from './config.js';

let nextId = 1;

// A body at rest has no velocity; a static one never moves at all.
function baseBody(kind, x, y, material, opts) {
  const mat = MATERIALS[material] || MATERIALS.wood;
  const body = {
    id: nextId++,
    kind,
    x, y,
    vx: 0, vy: 0,
    angle: opts.angle || 0,
    av: 0,
    material,
    restitution: opts.restitution ?? mat.restitution,
    friction: opts.friction ?? mat.friction,
    color: mat.color,
    dark: mat.dark,
    light: mat.light,
    static: !!opts.static,
    pinned: !!opts.static,
    sleeping: false,
    sleepTime: 0,
    target: !!opts.target,
    targetHome: opts.target ? { x, y } : null,
    hit: false,
    label: opts.label || '',
    invMass: 0,
    invI: 0,
  };
  return body;
}

export function makeCircle(x, y, r, material, opts = {}) {
  const body = baseBody('circle', x, y, material, opts);
  body.r = r;
  const mass = (MATERIALS[material] || MATERIALS.wood).density * Math.PI * r * r / 1000;
  body.invMass = body.static ? 0 : 1 / mass;
  body.invI = body.static ? 0 : 1 / (0.5 * mass * r * r);
  return body;
}

export function makeBox(x, y, w, h, material, opts = {}) {
  const body = baseBody('box', x, y, material, opts);
  body.w = w;
  body.h = h;
  body.hw = w / 2;
  body.hh = h / 2;
  const mass = (MATERIALS[material] || MATERIALS.wood).density * w * h / 1000;
  body.invMass = body.static ? 0 : 1 / mass;
  body.invI = body.static ? 0 : 1 / (mass * (w * w + h * h) / 12);
  return body;
}

// Rotate a vector by an angle.
function rot(x, y, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

// The four corners of a box, in world space.
function boxVertices(box) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const corners = [
    [-box.hw, -box.hh], [box.hw, -box.hh],
    [box.hw, box.hh], [-box.hw, box.hh],
  ];
  return corners.map(([lx, ly]) => ({
    x: box.x + lx * c - ly * s,
    y: box.y + lx * s + ly * c,
  }));
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// --- narrow phase: each returns a contact or null -------------------------
// A contact: { a, b, nx, ny, pen, px, py } with the normal pointing from
// a to b and the contact point between them.

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return {
    a, b,
    nx: dx / d, ny: dy / d,
    pen: rr - d,
    px: a.x + (dx / d) * a.r,
    py: a.y + (dy / d) * a.r,
  };
}

function collideCircleBox(circle, box) {
  const rel = rot(circle.x - box.x, circle.y - box.y, -box.angle);
  const inside = Math.abs(rel.x) <= box.hw && Math.abs(rel.y) <= box.hh;
  if (inside) {
    // Centre inside the box: push out along the shallowest axis. The normal
    // points from the circle (a) to the box (b), so it is the inward axis.
    const ex = box.hw - Math.abs(rel.x);
    const ey = box.hh - Math.abs(rel.y);
    let nx;
    let ny;
    let pen;
    let px;
    let py;
    if (ex < ey) {
      const s = rel.x >= 0 ? 1 : -1;
      const w = rot(-s, 0, box.angle);
      nx = w.x; ny = w.y;
      pen = ex + circle.r;
      const p = rot(s * box.hw, rel.y, box.angle);
      px = box.x + p.x; py = box.y + p.y;
    } else {
      const s = rel.y >= 0 ? 1 : -1;
      const w = rot(0, -s, box.angle);
      nx = w.x; ny = w.y;
      pen = ey + circle.r;
      const p = rot(rel.x, s * box.hh, box.angle);
      px = box.x + p.x; py = box.y + p.y;
    }
    return { a: circle, b: box, nx, ny, pen, px, py };
  }
  const qx = clamp(rel.x, -box.hw, box.hw);
  const qy = clamp(rel.y, -box.hh, box.hh);
  const dx = rel.x - qx;
  const dy = rel.y - qy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= circle.r * circle.r || d2 === 0) return null;
  const d = Math.sqrt(d2);
  // (dx, dy) points from the box toward the circle; the contact normal
  // points from the circle (a) to the box (b), so it is negated.
  const w = rot(-dx / d, -dy / d, box.angle);
  const p = rot(qx, qy, box.angle);
  return {
    a: circle, b: box,
    nx: w.x, ny: w.y,
    pen: circle.r - d,
    px: box.x + p.x, py: box.y + p.y,
  };
}

function pointInBox(px, py, box) {
  const rel = rot(px - box.x, py - box.y, -box.angle);
  return Math.abs(rel.x) <= box.hw && Math.abs(rel.y) <= box.hh;
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const box of [a, b]) {
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const vertsA = boxVertices(a);
  const vertsB = boxVertices(b);
  let best = null;
  for (const axis of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (const v of vertsA) {
      const p = v.x * axis.x + v.y * axis.y;
      if (p < minA) minA = p;
      if (p > maxA) maxA = p;
    }
    for (const v of vertsB) {
      const p = v.x * axis.x + v.y * axis.y;
      if (p < minB) minB = p;
      if (p > maxB) maxB = p;
    }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return [];
    if (best === null || overlap < best.overlap) best = { axis, overlap };
  }
  let nx = best.axis.x;
  let ny = best.axis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // A face resting on a face needs two contact points, one near each end,
  // or the top box rocks from corner to corner and the stack walks.
  const points = [];
  for (const v of vertsA) {
    if (pointInBox(v.x, v.y, b)) points.push(v);
  }
  for (const v of vertsB) {
    if (pointInBox(v.x, v.y, a)) points.push(v);
  }
  if (points.length === 0) {
    // Edge crossing edge: no vertex inside the other box; use the midpoint.
    points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  let chosen = points;
  if (points.length > 2) {
    let pair = [points[0], points[1]];
    let pairD = -1;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const d = (points[i].x - points[j].x) ** 2 + (points[i].y - points[j].y) ** 2;
        if (d > pairD) {
          pairD = d;
          pair = [points[i], points[j]];
        }
      }
    }
    chosen = pair;
  }
  return chosen.map((p) => ({ a, b, nx, ny, pen: best.overlap, px: p.x, py: p.y }));
}

// A stand-in static body for the floor and walls: infinite mass, and a real
// position and velocity (all zero) so the solver's arithmetic stays finite.
const WALL = {
  x: 0, y: 0, vx: 0, vy: 0, av: 0,
  invMass: 0, invI: 0, static: true,
  restitution: 0.3, friction: 0.6, id: 0,
};

export class Engine {
  constructor() {
    this.bodies = [];
    this.particles = [];
    this.time = 0;
    this.gravityScale = 1;
    this.grab = null;
    this.lastContacts = [];
    this.maxImpulse = 0;
    this.onImpact = null;
  }

  add(body) {
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
    if (this.grab && this.grab.body === body) this.grab = null;
  }

  clear() {
    this.bodies.length = 0;
    this.particles.length = 0;
    this.grab = null;
    this.time = 0;
  }

  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.kind === 'circle') {
        const dx = x - b.x;
        const dy = y - b.y;
        if (dx * dx + dy * dy <= b.r * b.r) return b;
      } else if (pointInBox(x, y, b)) {
        return b;
      }
    }
    return null;
  }

  wake(body) {
    if (!body) return;
    body.sleeping = false;
    body.sleepTime = 0;
  }

  wakeAll() {
    for (const b of this.bodies) this.wake(b);
  }

  // Anchor a body in place, or free it again, recomputing its mass from its
  // shape and material when it is freed.
  setStatic(body, value) {
    body.static = value;
    body.pinned = value;
    if (value) {
      body.invMass = 0;
      body.invI = 0;
      body.vx = 0;
      body.vy = 0;
      body.av = 0;
    } else {
      const mat = MATERIALS[body.material] || MATERIALS.wood;
      const mass = body.kind === 'circle'
        ? mat.density * Math.PI * body.r * body.r / 1000
        : mat.density * body.w * body.h / 1000;
      body.invMass = 1 / mass;
      body.invI = body.kind === 'circle'
        ? 1 / (0.5 * mass * body.r * body.r)
        : 1 / (mass * (body.w * body.w + body.h * body.h) / 12);
    }
    this.wake(body);
  }

  // A radial blast: throws bodies away from (x, y) and wakes them.
  explode(x, y, radius = 170, power = 1500) {
    for (const b of this.bodies) {
      if (b.static || b.invMass === 0) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= radius) continue;
      const fall = 1 - d / radius;
      const s = power * fall * b.invMass;
      const ux = d === 0 ? 0 : dx / d;
      const uy = d === 0 ? -1 : dy / d;
      this.wake(b);
      b.vx += ux * s;
      b.vy += uy * s - 120 * fall;
      // A deterministic spin from the body's position, so a staged scene
      // replays exactly instead of depending on Math.random.
      const jitter = (Math.sin((b.x * 0.7 + b.y * 1.3) * 12.9898) * 43758.5453) % 1;
      b.av += jitter * 6 * fall;
    }
    this.burst(x, y, '#ff9a3c', 26, 420);
    this.burst(x, y, '#5a5a5a', 14, 260);
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 80,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        color,
        size: 2 + Math.random() * 4,
      });
    }
  }

  // --- one fixed step ------------------------------------------------------
  step(dt) {
    const sdt = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      this.applyGrab(sdt);
      for (const b of this.bodies) {
        if (b.static || b.sleeping) continue;
        b.vy += WORLD.gravity * this.gravityScale * sdt;
        b.vx *= 0.9995;
        b.vy *= 0.9995;
        b.av *= 0.995;
      }
      const contacts = this.findContacts();
      this.solveVelocity(contacts, sdt);
      for (const b of this.bodies) {
        if (b.static || b.sleeping) continue;
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        b.angle += b.av * sdt;
      }
      this.correctPositions(contacts);
      this.updateSleep(contacts);
      this.lastContacts = contacts;
    }
    this.time += dt;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  applyGrab(sdt) {
    const g = this.grab;
    if (!g || !g.body || g.body.static) return;
    const b = g.body;
    const off = rot(g.ox, g.oy, b.angle);
    const px = b.x + off.x;
    const py = b.y + off.y;
    const wantX = (g.tx - px) * 14;
    const wantY = (g.ty - py) * 14;
    const cap = 1600;
    const dvx = clamp(wantX, -cap, cap) - b.vx;
    const dvy = clamp(wantY, -cap, cap) - b.vy;
    b.vx += dvx * Math.min(1, sdt * 18);
    b.vy += dvy * Math.min(1, sdt * 18);
    b.av *= 0.9;
  }

  findContacts() {
    const contacts = [];
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (a.static && b.static) continue;
        if (a.sleeping && b.sleeping) continue;
        let cs = [];
        if (a.kind === 'circle' && b.kind === 'circle') {
          const c = collideCircleCircle(a, b);
          if (c) cs = [c];
        } else if (a.kind === 'circle') {
          const c = collideCircleBox(a, b);
          if (c) cs = [c];
        } else if (b.kind === 'circle') {
          const c = collideCircleBox(b, a);
          if (c) {
            const t = c.a;
            c.a = c.b;
            c.b = t;
            c.nx = -c.nx;
            c.ny = -c.ny;
            cs = [c];
          }
        } else {
          cs = collideBoxBox(a, b);
        }
        for (const c of cs) {
          c.jnAcc = 0;
          c.jtAcc = 0;
          c.vn0 = 0;
          contacts.push(c);
        }
      }
    }
    // Floor and walls. The normal always points from the body (a) to the
    // wall (b): down for the floor, out for the side walls. (y grows down.)
    for (const b of list) {
      if (b.static) continue;
      if (b.kind === 'circle') {
        if (b.y + b.r > WORLD.floorY) {
          contacts.push({
            a: b, b: WALL, nx: 0, ny: 1,
            pen: b.y + b.r - WORLD.floorY, px: b.x, py: WORLD.floorY,
            jnAcc: 0, jtAcc: 0, vn0: 0,
          });
        }
        if (b.x - b.r < 0) {
          contacts.push({
            a: b, b: WALL, nx: -1, ny: 0,
            pen: b.r - b.x, px: 0, py: b.y,
            jnAcc: 0, jtAcc: 0, vn0: 0,
          });
        }
        if (b.x + b.r > WORLD.width) {
          contacts.push({
            a: b, b: WALL, nx: 1, ny: 0,
            pen: b.x + b.r - WORLD.width, px: WORLD.width, py: b.y,
            jnAcc: 0, jtAcc: 0, vn0: 0,
          });
        }
      } else {
        // One contact per penetrating vertex: a box resting flat needs both
        // bottom corners held, or it rocks from one corner to the other.
        const verts = boxVertices(b);
        for (const v of verts) {
          if (v.y > WORLD.floorY) {
            contacts.push({
              a: b, b: WALL, nx: 0, ny: 1,
              pen: v.y - WORLD.floorY, px: v.x, py: v.y,
              jnAcc: 0, jtAcc: 0, vn0: 0,
            });
          }
          if (v.x < 0) {
            contacts.push({
              a: b, b: WALL, nx: -1, ny: 0,
              pen: -v.x, px: v.x, py: v.y,
              jnAcc: 0, jtAcc: 0, vn0: 0,
            });
          }
          if (v.x > WORLD.width) {
            contacts.push({
              a: b, b: WALL, nx: 1, ny: 0,
              pen: v.x - WORLD.width, px: v.x, py: v.y,
              jnAcc: 0, jtAcc: 0, vn0: 0,
            });
          }
        }
      }
    }
    return contacts;
  }

  solveVelocity(contacts, sdt) {
    void sdt;
    this.maxImpulse = 0;
    for (let iter = 0; iter < SOLVER_ITERATIONS; iter++) {
      for (const c of contacts) {
        const a = c.a;
        const b = c.b;
        // A sleeping body rests like a static one: it takes no impulse and
        // its velocity stays zero. (Without this, impulses pile up on a
        // body whose position never integrates, and the stack above it
        // sinks and shears.)
        const ima = a.sleeping ? 0 : a.invMass;
        const iia = a.sleeping ? 0 : a.invI;
        const imb = b.sleeping ? 0 : b.invMass;
        const iib = b.sleeping ? 0 : b.invI;
        const rax = c.px - a.x;
        const ray = c.py - a.y;
        const rbx = c.px - b.x;
        const rby = c.py - b.y;
        const avx = a.sleeping ? 0 : a.vx;
        const avy = a.sleeping ? 0 : a.vy;
        const aav = a.sleeping ? 0 : a.av;
        const bvx = b.sleeping ? 0 : (b.vx ?? 0);
        const bvy = b.sleeping ? 0 : (b.vy ?? 0);
        const bav = b.sleeping ? 0 : (b.av ?? 0);
        const rvx = bvx + (-bav * rby) - (avx + (-aav * ray));
        const rvy = bvy + (bav * rbx) - (avy + (aav * rax));
        const rnA = cross(rax, ray, c.nx, c.ny);
        const rnB = cross(rbx, rby, c.nx, c.ny);
        const k = ima + imb + rnA * rnA * iia + rnB * rnB * iib;
        if (k === 0) continue;
        const vn = rvx * c.nx + rvy * c.ny;
        if (iter === 0) c.vn0 = vn;
        // Restitution on the first pass only: bounce off with the pair's
        // bounciness when the impact was hard enough to matter.
        let jn = 0;
        if (iter === 0) {
          const e = Math.sqrt(a.restitution * (b.restitution ?? 0.3));
          const target = vn < -30 ? -e * c.vn0 : 0;
          jn = (target - vn) / k;
        } else {
          jn = -vn / k;
        }
        const oldAcc = c.jnAcc;
        c.jnAcc = Math.max(0, oldAcc + jn);
        jn = c.jnAcc - oldAcc;
        if (jn !== 0) {
          this.applyImpulse(c, jn * c.nx, jn * c.ny);
          if (jn > this.maxImpulse) this.maxImpulse = jn;
        }
        // Friction, capped by the normal impulse already applied. It reads
        // the velocity AFTER the normal impulse above, not the one from
        // before it: friction on a stale velocity pumps a rocking body
        // instead of stopping it.
        const bvx2 = b.sleeping ? 0 : (b.vx ?? 0);
        const bvy2 = b.sleeping ? 0 : (b.vy ?? 0);
        const bav2 = b.sleeping ? 0 : (b.av ?? 0);
        const avx2 = a.sleeping ? 0 : a.vx;
        const avy2 = a.sleeping ? 0 : a.vy;
        const aav2 = a.sleeping ? 0 : a.av;
        const rvx2 = bvx2 + (-bav2 * rby) - (avx2 + (-aav2 * ray));
        const rvy2 = bvy2 + (bav2 * rbx) - (avy2 + (aav2 * rax));
        const tx = -c.ny;
        const ty = c.nx;
        const vt = rvx2 * tx + rvy2 * ty;
        const mu = Math.sqrt(a.friction * (b.friction ?? 0.6));
        let jt = -vt / k;
        const maxJt = mu * c.jnAcc;
        const oldJt = c.jtAcc;
        c.jtAcc = clamp(oldJt + jt, -maxJt, maxJt);
        jt = c.jtAcc - oldJt;
        if (jt !== 0) this.applyImpulse(c, jt * tx, jt * ty);
      }
    }
    if (this.onImpact && this.maxImpulse > 25) {
      this.onImpact(this.maxImpulse);
    }
  }

  applyImpulse(c, px, py) {
    const a = c.a;
    const b = c.b;
    const rax = c.px - a.x;
    const ray = c.py - a.y;
    const rbx = c.px - b.x;
    const rby = c.py - b.y;
    if (!a.sleeping) {
      a.vx -= px * a.invMass;
      a.vy -= py * a.invMass;
      a.av -= a.invI * cross(rax, ray, px, py);
    }
    if (!b.sleeping && b.invMass) {
      b.vx += px * b.invMass;
      b.vy += py * b.invMass;
      b.av += b.invI * cross(rbx, rby, px, py);
    }
  }

  correctPositions(contacts) {
    for (const c of contacts) {
      const a = c.a;
      const b = c.b;
      // Sleeping bodies hold still; the awake side takes the whole correction.
      const ima = a.sleeping ? 0 : a.invMass;
      const imb = b.sleeping ? 0 : b.invMass;
      const total = ima + imb;
      if (total === 0) continue;
      const corr = Math.max(0, c.pen - 0.5) * 0.4;
      const shareA = (ima / total) * corr;
      const shareB = (imb / total) * corr;
      a.x -= c.nx * shareA;
      a.y -= c.ny * shareA;
      b.x += c.nx * shareB;
      b.y += c.ny * shareB;
    }
  }

  updateSleep(contacts) {
    for (const c of contacts) {
      const a = c.a;
      const b = c.b;
      if (a.sleeping && !b.sleeping && b.invMass) {
        const sp = Math.abs(b.vx) + Math.abs(b.vy);
        if (sp > 60) this.wake(a);
      }
      if (b.sleeping && !a.sleeping && a.invMass) {
        const sp = Math.abs(a.vx) + Math.abs(a.vy);
        if (sp > 60) this.wake(b);
      }
    }
    for (const b of this.bodies) {
      if (b.static || b.sleeping) continue;
      const speed = Math.abs(b.vx) + Math.abs(b.vy);
      // A body barely moving is at rest: let it sleep so a settled stack
      // stops jittering instead of shivering forever.
      if (speed < 12 && Math.abs(b.av) < 0.12) {
        b.sleepTime++;
        if (b.sleepTime > 40) {
          b.sleeping = true;
          b.vx = 0;
          b.vy = 0;
          b.av = 0;
        }
      } else {
        b.sleepTime = 0;
      }
    }
  }
}
