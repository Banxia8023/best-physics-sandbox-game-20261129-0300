// Tumble Yard — shared constants for the physics sandbox.
// The world is a 1280x800 yard with a floor at y=720. All units are pixels,
// seconds, and a mass unit where a 1000 px^2 patch of wood weighs 1.
export const WORLD = {
  width: 1280,
  height: 800,
  floorY: 720,
  gravity: 900,
};

// Fixed-step simulation: 60 steps a second, each split into 3 substeps.
export const STEP = 1 / 60;
export const SUBSTEPS = 3;
export const SOLVER_ITERATIONS = 8;

// Materials: density (mass per 1000 px^2), bounciness, grip, and colours.
export const MATERIALS = {
  wood: {
    density: 1.0, restitution: 0.15, friction: 0.6,
    color: '#c98f4e', dark: '#8a5a28', light: '#eec084',
  },
  metal: {
    density: 2.4, restitution: 0.1, friction: 0.45,
    color: '#8fa3b8', dark: '#54687c', light: '#c9d8e6',
  },
  rubber: {
    density: 0.8, restitution: 0.75, friction: 0.9,
    color: '#e05252', dark: '#9e2b2b', light: '#ff9a9a',
  },
  glass: {
    density: 0.9, restitution: 0.3, friction: 0.25,
    color: '#9fd8e8', dark: '#5798ad', light: '#dcf4fb',
  },
  stone: {
    density: 2.0, restitution: 0.05, friction: 0.8,
    color: '#9a9a92', dark: '#62625a', light: '#cdcdc2',
  },
  gold: {
    density: 1.2, restitution: 0.35, friction: 0.5,
    color: '#f2c230', dark: '#a97e0e', light: '#ffe27a',
  },
};

// The tools on the toolbar, in order.
export const TOOLS = ['grab', 'ball', 'box', 'plank', 'wheel', 'bomb', 'pin', 'erase'];

// Spawn sizes per tool.
export const SPAWN = {
  ball: { r: 22 },
  wheel: { r: 30 },
  box: { w: 64, h: 64 },
  plank: { w: 130, h: 16 },
};
