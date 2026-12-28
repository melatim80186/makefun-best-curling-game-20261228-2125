// Hammerlight Curling Club — sheet geometry, teams and match constants.
export const VIEW = { width: 1280, height: 480, hudHeight: 62 };

export const SHEET = {
  left: 34, right: 1246, top: 78, bottom: 456,
  centerY: 267, hackX: 118, hogX: 742, backX: 1218,
};

export const HOUSE = { x: 1058, y: 267, radii: [122, 88, 54, 21] };
export const STONE_RADIUS = 17;
export const STONES_PER_END = 8;
export const MATCH_ENDS = 4;

export const TEAMS = [
  { id: "you", name: "YOU", club: "Hammerlight", stone: "#c62f3b", dark: "#7e1620", light: "#ff8a7a" },
  { id: "ai", name: "RIVAL", club: "Northlight", stone: "#e8a51c", dark: "#8a5a08", light: "#ffd968" },
];

export const PHYSICS = {
  friction: 70,          // px/s^2 of ice drag on a sliding stone
  curlStrength: 30,      // lateral px/s^2 at full spin as the stone slows
  restitution: 0.92,     // stone-on-stone elasticity for take-outs
  stopSpeed: 4,          // below this a stone is at rest
  sweepFrictionCut: 0.10,
  sweepCurlCut: 0.45,
};

export const WEIGHT = { minSpeed: 180, maxSpeed: 565 };

export function speedForWeight(weight) {
  return WEIGHT.minSpeed + (WEIGHT.maxSpeed - WEIGHT.minSpeed) * weight;
}

export function weightLabel(weight) {
  if (weight < 0.34) return "GUARD WEIGHT";
  if (weight < 0.58) return "DRAW WEIGHT";
  if (weight < 0.78) return "HIT WEIGHT";
  return "PEEL WEIGHT";
}

export const DIFFICULTY = {
  club: { label: "CLUB", aimNoise: 0.020, weightNoise: 0.045 },
  skip: { label: "SKIP", aimNoise: 0.010, weightNoise: 0.024 },
  champion: { label: "CHAMPION", aimNoise: 0.004, weightNoise: 0.011 },
};
