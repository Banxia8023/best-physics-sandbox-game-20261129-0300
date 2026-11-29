// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, so the frame
// is what a short game really looks like — and the same seed always gives
// the same frame.
import { STEP } from './config.js';
import { mulberry32 } from './random.js';

const START_SECONDS = 5;
// Two seconds into the bridge scene: the first ball has smashed in, the
// second is still falling, the blast has just gone off, and the planks are
// in the air — mid-collapse, not the settled aftermath.
const PLAY_SECONDS = 2.2;
const END_SECONDS = 12;

// Step the world forward `seconds`, firing `events` (a list of [second,
// function]) at their times, and checking the score after every step.
function playForward(world, seconds, events = []) {
  const steps = Math.round(seconds / STEP);
  let nextEvent = 0;
  for (let i = 0; i < steps; i++) {
    const t = i * STEP;
    while (nextEvent < events.length && events[nextEvent][0] <= t) {
      events[nextEvent][1](world);
      nextEvent++;
    }
    world.engine.step(STEP);
    world.update(STEP);
  }
}

/**
 * Set `world` to the named scene and return the banner to draw over it.
 * - start: the tower, settled, with the title banner.
 * - play: the bridge mid-collapse, balls flying, no banner.
 * - end: the tower demolished, the star down, with the result banner.
 * Any other name is start.
 */
export function stageShot(name, world, seed = 1) {
  const rng = mulberry32(seed);
  if (name === 'play') {
    world.loadPreset('bridge', rng);
    playForward(world, PLAY_SECONDS, [
      [0.8, (w) => {
        // Drop the heavy ball parked on the left pillar onto the bridge.
        const ball = w.engine.bodies.find((b) => b.kind === 'circle' && b.material === 'metal' && b.r === 26);
        if (ball) {
          ball.x = 560;
          ball.y = 300;
          ball.vx = 60;
          ball.vy = 0;
          w.engine.wake(ball);
        }
      }],
      [1.4, (w) => {
        // A second heavy ball onto the right side.
        const ball = w.ball(760, 260, 30, 'metal');
        ball.vx = -40;
        ball.vy = 0;
      }],
      [2.0, (w) => {
        // A small blast under the middle plank for drama.
        w.engine.explode(640, 520, 130, 700);
      }],
    ]);
    return { banner: null };
  }
  if (name === 'end') {
    // The tower, demolished: a bomb at its foot and two heavy balls dropped
    // on top bring the whole stack down and knock the star off its perch.
    world.loadPreset('tower', rng);
    playForward(world, END_SECONDS, [
      [1.0, (w) => {
        w.engine.explode(640, 700, 200, 1800);
      }],
      [1.5, (w) => {
        const ball = w.ball(560, 150, 30, 'metal');
        ball.vy = 50;
      }],
      [2.0, (w) => {
        const ball = w.ball(720, 100, 30, 'metal');
        ball.vy = 50;
      }],
    ]);
    return { banner: 'result' };
  }
  world.loadPreset('tower', rng);
  playForward(world, START_SECONDS);
  return { banner: 'title' };
}
