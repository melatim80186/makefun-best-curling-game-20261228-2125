// Rival skip brain: reads the house, picks draw / guard / take-out / freeze,
// then searches aim+weight with the real physics model before throwing.
import { SHEET, HOUSE, STONE_RADIUS, DIFFICULTY } from "./config.js";
import { createStone, launchStone, stepStones, anyStoneMoving, scoreEnd,
  distanceToButton, inHouse, inFreeGuardZone, classifyShot } from "./physics.js";

function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [], isLive: false }));
}

function judgePosition(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 100;
  if (result.team === 1 - team) value -= result.points * 100;
  for (const s of stones) {
    if (s.removed) continue;
    const d = distanceToButton(s);
    if (inHouse(s)) value += (s.team === team ? 1 : -1) * (60 - d * 0.35);
    if (inFreeGuardZone(s)) value += s.team === team ? 9 : -7;
  }
  return value;
}

function tryShot(stones, team, aimAngle, weight, spin) {
  const sim = cloneStones(stones);
  const thrown = createStone(team, SHEET.hackX, SHEET.centerY);
  thrown.isLive = true;
  sim.push(thrown);
  launchStone(thrown, aimAngle, weight, spin);
  for (let i = 0; i < 900 && anyStoneMoving(sim); i++) {
    stepStones(sim, 1 / 60, false, 0, null);
  }
  return judgePosition(sim, team);
}

export function planAiShot(state) {
  const team = 1;
  const stones = state.stones;
  const mine = stones.filter((s) => !s.removed && s.team === team);
  const theirs = stones.filter((s) => !s.removed && s.team === 0)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const standing = scoreEnd(stones);
  const hasHammer = state.hammer === team;
  const ahead = state.score[team] > state.score[0];
  const lastStone = state.thrown[team] === 7;

  let intent = "DRAW";
  let target = null;
  if (theirs.length && inHouse(theirs[0]) && standing.team === 0) {
    intent = hasHammer || lastStone ? "TAKE-OUT" : "FREEZE";
    target = theirs[0];
  } else if (standing.team === team && ahead && mine.length >= 2) {
    intent = "GUARD";
  } else if (!theirs.length || !inHouse(theirs[0])) {
    intent = "DRAW";
  }

  const candidates = [];
  const aimBase = target
    ? Math.atan2(target.y - SHEET.centerY, target.x - SHEET.hackX)
    : Math.atan2(HOUSE.y - SHEET.centerY, HOUSE.x - SHEET.hackX);
  const weightRange = intent === "GUARD" ? [0.18, 0.24, 0.30, 0.36]
    : intent === "TAKE-OUT" ? [0.60, 0.68, 0.76, 0.85]
    : intent === "FREEZE" ? [0.42, 0.47, 0.52, 0.57]
    : [0.40, 0.45, 0.50, 0.55, 0.60];
  for (const spin of [-0.8, -0.4, 0.4, 0.8]) {
    for (const weight of weightRange) {
      for (const offset of [-0.035, -0.018, 0, 0.018, 0.035]) {
        const aim = aimBase + offset - spin * 0.028;
        candidates.push({ aim, weight, spin, value: tryShot(stones, team, aim, weight, spin) });
      }
    }
  }
  candidates.sort((a, b) => b.value - a.value);
  const best = candidates[0];
  const noise = DIFFICULTY[state.difficulty];
  const aim = best.aim + (Math.random() * 2 - 1) * noise.aimNoise;
  const weight = Math.min(1, Math.max(0.05,
    best.weight + (Math.random() * 2 - 1) * noise.weightNoise));
  return {
    aimAngle: aim, weight, spin: best.spin, target,
    label: classifyShot(weight, target) === "DRAW" && intent === "GUARD"
      ? "GUARD" : intent,
  };
}
