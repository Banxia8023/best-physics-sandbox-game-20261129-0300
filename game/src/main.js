// Tumble Yard — bootstrap, the game loop, pointer input, and the toolbar.
// In a browser it runs the sandbox; with ?shot=start|play|end&seed=N it
// stages one deterministic scene and draws a single frame for a screenshot.
import { SPAWN, STEP, TOOLS, WORLD } from './config.js';
import { Engine } from './physics.js';
import { World } from './world.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { boom, ding, pop, setSoundEnabled, thud } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const engine = new Engine();
const world = new World(engine);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

// --- screenshot mode: one deterministic frame, then stop -------------------
if (shot) {
  const { banner } = stageShot(shot, world, seed);
  render(ctx, engine, world, { banner, shake: 0, ghost: null, drag: null });
  // Draw again on the next frame too, so a headless screenshot taken after
  // load catches the finished frame either way.
  requestAnimationFrame(() => render(ctx, engine, world, { banner, shake: 0, ghost: null, drag: null }));
} else {
  startInteractive();
}

function startInteractive() {
  world.loadPreset('tower');
  let tool = 'grab';
  let paused = false;
  let slowmo = false;
  let soundOn = true;
  let mouse = { x: 0, y: 0, inside: false };
  let dragging = false;
  let shake = 0;
  let lastScore = 0;

  const $ = (id) => document.getElementById(id);
  const toolButtons = [...document.querySelectorAll('[data-tool]')];
  const presetButtons = [...document.querySelectorAll('[data-preset]')];

  function setTool(next) {
    tool = next;
    for (const b of toolButtons) b.classList.toggle('active', b.dataset.tool === next);
    canvas.style.cursor = next === 'grab' ? 'grab' : next === 'erase' ? 'not-allowed' : 'crosshair';
  }

  function setPreset(name) {
    world.loadPreset(name);
    lastScore = 0;
    updateHud();
    pop();
  }

  for (const b of toolButtons) {
    b.addEventListener('click', () => setTool(b.dataset.tool));
  }
  for (const b of presetButtons) {
    b.addEventListener('click', () => setPreset(b.dataset.preset));
  }
  $('pause-btn').addEventListener('click', () => {
    paused = !paused;
    $('pause-btn').textContent = paused ? '▶ Resume' : '⏸ Pause';
  });
  $('slow-btn').addEventListener('click', () => {
    slowmo = !slowmo;
    $('slow-btn').classList.toggle('active', slowmo);
  });
  $('clear-btn').addEventListener('click', () => {
    world.clear();
    lastScore = 0;
    updateHud();
  });
  $('sound-btn').addEventListener('click', () => {
    soundOn = !soundOn;
    setSoundEnabled(soundOn);
    $('sound-btn').textContent = soundOn ? '🔊 Sound' : '🔇 Muted';
  });
  $('help-btn').addEventListener('click', () => {
    $('help-overlay').classList.toggle('hidden');
  });
  $('help-close').addEventListener('click', () => {
    $('help-overlay').classList.add('hidden');
  });
  $('gravity').addEventListener('input', (e) => {
    engine.gravityScale = Number(e.target.value);
    engine.wakeAll();
    $('gravity-val').textContent = `${Math.round(engine.gravityScale * 100)}%`;
  });
  $('cannon-btn').addEventListener('click', () => {
    if (world.presetName !== 'cannon') setPreset('cannon');
    const ball = world.fireCannon();
    if (ball) pop();
  });

  // Keyboard shortcuts: 1-8 pick a tool, space pauses, C clears.
  document.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const n = Number(e.key);
    if (n >= 1 && n <= TOOLS.length) setTool(TOOLS[n - 1]);
    else if (e.key === ' ') {
      e.preventDefault();
      $('pause-btn').click();
    } else if (e.key === 'c' || e.key === 'C') {
      $('clear-btn').click();
    }
  });

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WORLD.width,
      y: ((e.clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const p = toWorld(e);
    mouse = { ...p, inside: true };
    if (tool === 'grab') {
      const body = engine.bodyAt(p.x, p.y);
      if (body && !body.static) {
        engine.wake(body);
        const off = { x: p.x - body.x, y: p.y - body.y };
        const c = Math.cos(-body.angle);
        const s = Math.sin(-body.angle);
        engine.grab = {
          body,
          ox: off.x * c - off.y * s,
          oy: off.x * s + off.y * c,
          tx: p.x,
          ty: p.y,
        };
        dragging = true;
        canvas.style.cursor = 'grabbing';
      }
    } else if (tool === 'bomb') {
      engine.explode(p.x, p.y);
      shake = 14;
      boom();
    } else if (tool === 'pin') {
      const body = engine.bodyAt(p.x, p.y);
      if (body) {
        engine.setStatic(body, !body.static);
        pop();
      }
    } else if (tool === 'erase') {
      const body = engine.bodyAt(p.x, p.y);
      if (body) {
        engine.burst(body.x, body.y, '#ffffff', 12, 200);
        engine.remove(body);
        pop();
      }
    } else {
      const body = world.spawn(tool, p.x, p.y);
      if (body) {
        engine.wake(body);
        pop();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e);
    mouse = { ...p, inside: true };
    if (engine.grab) {
      engine.grab.tx = p.x;
      engine.grab.ty = p.y;
    }
  });

  canvas.addEventListener('pointerup', () => {
    engine.grab = null;
    dragging = false;
    canvas.style.cursor = tool === 'grab' ? 'grab' : 'crosshair';
  });

  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });

  engine.onImpact = (strength) => {
    if (strength > 60) thud(strength);
  };

  function updateHud() {
    $('score').textContent = `Score ${world.score}`;
    $('targets').textContent = `★ ${world.targetsHit}/${world.targetsTotal}`;
    $('bodies').textContent = `${engine.bodies.length} bodies`;
  }

  function ghostFor() {
    if (!mouse.inside || dragging || engine.grab) return null;
    if (tool === 'ball') return { kind: 'circle', x: mouse.x, y: mouse.y, r: SPAWN.ball.r };
    if (tool === 'wheel') return { kind: 'circle', x: mouse.x, y: mouse.y, r: SPAWN.wheel.r };
    if (tool === 'box') return { kind: 'box', x: mouse.x, y: mouse.y, w: SPAWN.box.w, h: SPAWN.box.h, angle: 0 };
    if (tool === 'plank') return { kind: 'box', x: mouse.x, y: mouse.y, w: SPAWN.plank.w, h: 16, angle: 0 };
    return null;
  }

  let last = performance.now();
  let acc = 0;
  let frames = 0;
  let fpsTime = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    const rate = slowmo ? 0.35 : 1;
    if (!paused) {
      acc += elapsed * rate;
      let n = 0;
      while (acc >= STEP && n < 4) {
        engine.step(STEP);
        world.update(STEP);
        acc -= STEP;
        n++;
      }
      if (n === 4) acc = 0;
    }
    if (world.score !== lastScore) {
      if (world.score > lastScore) ding();
      lastScore = world.score;
    }
    if (shake > 0.5) shake *= 0.88;
    else shake = 0;
    const grab = engine.grab;
    render(ctx, engine, world, {
      banner: null,
      shake,
      ghost: ghostFor(),
      drag: grab ? { x: mouse.x, y: mouse.y, bx: grab.body.x, by: grab.body.y } : null,
    });
    frames++;
    fpsTime += elapsed;
    if (fpsTime >= 0.5) {
      $('fps').textContent = `${Math.round(frames / fpsTime)} fps`;
      frames = 0;
      fpsTime = 0;
      updateHud();
    }
  }

  setTool('grab');
  updateHud();
  requestAnimationFrame(frame);
}
