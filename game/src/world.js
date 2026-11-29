// Tumble Yard — the scenes: presets, targets, the cannon, and the score.
// A target is a gold star perched somewhere high; knock it off its perch and
// it counts. The world owns the score; the engine owns the motion.
import { SPAWN, WORLD } from './config.js';
import { makeBox, makeCircle } from './physics.js';
import { range } from './random.js';

export class World {
  constructor(engine) {
    this.engine = engine;
    this.score = 0;
    this.targetsHit = 0;
    this.targetsTotal = 0;
    this.presetName = '';
    this.cannon = null;
    this.cannonCooldown = 0;
  }

  clear() {
    this.engine.clear();
    this.score = 0;
    this.targetsHit = 0;
    this.targetsTotal = 0;
    this.presetName = '';
    this.cannon = null;
    this.cannonCooldown = 0;
  }

  add(body) {
    return this.engine.add(body);
  }

  ball(x, y, r, material = 'rubber', opts = {}) {
    return this.add(makeCircle(x, y, r, material, opts));
  }

  box(x, y, w, h, material = 'wood', opts = {}) {
    return this.add(makeBox(x, y, w, h, material, opts));
  }

  plank(x, y, w, material = 'wood', opts = {}) {
    return this.add(makeBox(x, y, w, 16, material, opts));
  }

  // A gold star target on a small perch. It is a box, not a ball: a flat
  // star sits still on a plank, where a round one would roll off at the
  // slightest tilt. `home` is where it started; moving far from it means
  // it was knocked down.
  star(x, y) {
    const body = makeBox(x, y, 34, 34, 'gold', { target: true, restitution: 0.4 });
    body.label = 'star';
    this.add(body);
    this.targetsTotal++;
    return body;
  }

  perch(x, y, w = 60) {
    return this.box(x, y, w, 14, 'stone', { static: true });
  }

  // --- presets -------------------------------------------------------------
  loadPreset(name, rng = Math.random) {
    this.clear();
    this.presetName = name;
    if (name === 'tower') this.buildTower(rng);
    else if (name === 'bridge') this.buildBridge(rng);
    else if (name === 'dominoes') this.buildDominoes(rng);
    else if (name === 'cannon') this.buildCannon(rng);
    else this.buildTower(rng);
    this.engine.wakeAll();
  }

  // A wooden tower with a star on top and balls scattered at its foot.
  // Every level touches the one below exactly, so the tower starts at rest
  // instead of dropping into place and wobbling.
  buildTower(rng) {
    const cx = 640;
    const floor = WORLD.floorY;
    // Ground blocks: tops at 684.
    this.box(cx - 55, floor - 18, 90, 36, 'wood');
    this.box(cx + 55, floor - 18, 90, 36, 'wood');
    // Plank 1: bottom 684, top 668.
    this.plank(cx, 676, 230);
    // Level 2: bottoms 668, tops 638.
    this.box(cx - 45, 653, 70, 30, 'wood');
    this.box(cx + 45, 653, 70, 30, 'wood');
    // Plank 2: bottom 638, top 622.
    this.plank(cx, 630, 200);
    // Metal block: bottom 622, top 588.
    this.box(cx, 605, 60, 34, 'metal');
    // Plank 3: bottom 588, top 572.
    this.plank(cx, 580, 150);
    // Glass blocks: bottoms 572, tops 538.
    this.box(cx - 28, 555, 44, 34, 'glass');
    this.box(cx + 28, 555, 44, 34, 'glass');
    // Plank 4: bottom 538, top 522.
    this.plank(cx, 530, 130);
    // The star on top: bottom 522.
    this.star(cx, 505);
    // Loose balls at the foot, ready to roll.
    this.ball(cx - 260, floor - 22, 22, 'rubber');
    this.ball(cx - 310, floor - 22, 22, 'rubber');
    this.ball(cx + 265, floor - 30, 30, 'metal');
    this.ball(cx + 320, floor - 22, 22, 'rubber');
    // A couple of spare planks leaning nearby.
    this.box(cx - 380, floor - 40, 130, 16, 'wood', { angle: 0.5 });
    this.box(cx + 380, floor - 40, 130, 16, 'wood', { angle: -0.5 });
    void rng;
  }

  // Two stone pillars with a plank bridge between them, balls resting on top.
  buildBridge(rng) {
    const floor = WORLD.floorY;
    this.box(360, floor - 90, 64, 180, 'stone', { static: true });
    this.box(920, floor - 90, 64, 180, 'stone', { static: true });
    const top = floor - 180;
    for (let i = 0; i < 5; i++) {
      const x = 425 + i * 105;
      this.plank(x, top - 8, 108, 'wood', { angle: range(rng, -0.02, 0.02) });
    }
    this.ball(480, top - 40, 22, 'rubber');
    this.ball(640, top - 40, 22, 'rubber');
    this.ball(800, top - 48, 30, 'metal');
    // Stars on perches at both ends, just above the bridge.
    this.perch(300, top - 60, 56);
    this.star(300, top - 92);
    this.perch(980, top - 60, 56);
    this.star(980, top - 92);
    // A heavy ball parked on the left pillar, waiting to be dropped.
    this.ball(360, top - 130, 26, 'metal');
    // Loose parts on the ground.
    this.ball(180, floor - 22, 22, 'rubber');
    this.ball(1100, floor - 30, 30, 'metal');
    this.box(1100, floor - 32, 64, 64, 'wood');
    void rng;
  }

  // A domino run ending in a row of totems — tall thin boxes with a star
  // balanced on each. The last domino tips the first totem, which tips the
  // next, and every star that falls off its totem scores.
  buildDominoes(rng) {
    const floor = WORLD.floorY;
    const startX = 170;
    for (let i = 0; i < 13; i++) {
      const x = startX + i * 42;
      this.box(x, floor - 35, 16, 70, 'wood');
    }
    // The starter ball, waiting to be rolled into the first domino.
    this.ball(startX - 70, floor - 22, 22, 'rubber');
    // Totems: thin tall boxes with a star on top, close enough to topple
    // into each other when the chain reaches them. The dominoes stand 42
    // apart, so the last one's fall reaches the first totem.
    const totems = [695, 757, 819];
    for (const x of totems) {
      this.box(x, floor - 35, 30, 70, 'wood');
      this.star(x, floor - 87);
    }
    // A plank ramp past the totems and a metal ball on it for a second wave.
    this.box(1030, floor - 40, 150, 16, 'wood', { angle: -0.35 });
    this.ball(1120, floor - 22, 22, 'metal');
    void rng;
  }

  // A cannon on the left, stars on perches on the right.
  buildCannon(rng) {
    const floor = WORLD.floorY;
    // The cannon: a static base and barrel.
    this.cannon = this.box(150, floor - 30, 90, 60, 'metal', { static: true });
    this.cannon.label = 'cannon';
    this.box(150, floor - 75, 120, 22, 'metal', { static: true, angle: -0.5 });
    // A pile of cannonballs beside it.
    this.ball(260, floor - 20, 20, 'metal');
    this.ball(300, floor - 20, 20, 'metal');
    this.ball(280, floor - 56, 20, 'metal');
    // Stars on perches of different heights on the right.
    const spots = [
      [900, 300], [1020, 380], [1130, 250], [980, 520],
    ];
    for (const [x, y] of spots) {
      this.perch(x, y + 32, 56);
      this.star(x, y);
    }
    // A wobbly tower in the middle to shoot through.
    this.box(640, floor - 18, 80, 36, 'wood');
    this.box(640, floor - 54, 80, 36, 'wood');
    this.plank(640, floor - 80, 140);
    this.box(640, floor - 105, 60, 34, 'glass');
    void rng;
  }

  // Fire one cannonball from the cannon's muzzle.
  fireCannon() {
    if (!this.cannon || this.cannonCooldown > 0) return null;
    this.cannonCooldown = 0.9;
    const ball = this.ball(215, WORLD.floorY - 130, 18, 'metal');
    ball.vx = 640;
    ball.vy = -330;
    return ball;
  }

  // --- scoring ---------------------------------------------------------------
  update(dt) {
    if (this.cannonCooldown > 0) this.cannonCooldown -= dt;
    for (const b of this.engine.bodies) {
      if (!b.target || b.hit) continue;
      const dx = b.x - b.targetHome.x;
      const dy = b.y - b.targetHome.y;
      if (dx * dx + dy * dy > 50 * 50 || b.y > WORLD.floorY - 30) {
        b.hit = true;
        this.targetsHit++;
        this.score += 25;
        this.engine.burst(b.x, b.y, '#f2c230', 22, 320);
        this.engine.burst(b.x, b.y, '#fff3b0', 10, 200);
      }
    }
  }

  // Spawn a body for a toolbar tool at (x, y).
  spawn(tool, x, y, rng = Math.random) {
    const angle = range(rng, -0.15, 0.15);
    if (tool === 'ball') return this.ball(x, y, SPAWN.ball.r, 'rubber', { angle });
    if (tool === 'wheel') return this.ball(x, y, SPAWN.wheel.r, 'rubber', { angle });
    if (tool === 'box') {
      const mats = ['wood', 'metal', 'glass'];
      return this.box(x, y, SPAWN.box.w, SPAWN.box.h, mats[Math.floor(rng() * mats.length)], { angle });
    }
    if (tool === 'plank') return this.plank(x, y, SPAWN.plank.w, 'wood', { angle });
    return null;
  }
}
