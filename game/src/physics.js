// Stone physics: ice friction, spin curl, sweeping, collisions, scoring.
import { SHEET, HOUSE, STONE_RADIUS, PHYSICS, speedForWeight } from "./config.js";

let nextStoneId = 1;

export function createStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0, spin: 0,
    angle: Math.random() * Math.PI * 2, moving: false, removed: false,
    trail: [], bornAt: performance.now(),
  };
}

export function launchStone(stone, aimAngle, weight, spin) {
  const speed = speedForWeight(weight);
  stone.vx = Math.cos(aimAngle) * speed;
  stone.vy = Math.sin(aimAngle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return distanceToButton(stone) <= HOUSE.radii[0] + STONE_RADIUS * 0.4;
}

export function inFreeGuardZone(stone) {
  return !stone.removed && stone.x > SHEET.hogX && stone.x < HOUSE.x - HOUSE.radii[0]
    && Math.abs(stone.y - SHEET.centerY) < 150;
}

function applyIceForces(stone, dt, sweeping, sweepSteer) {
  const speed = stoneSpeed(stone);
  if (speed <= 0) return;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  let drag = PHYSICS.friction;
  let curl = PHYSICS.curlStrength * stone.spin * Math.max(0, 1 - speed / 620);
  if (sweeping) {
    // Sweeping bites hardest late, when the stone is slow and curling.
    const bite = 0.25 + 0.75 * Math.max(0, 1 - speed / 560);
    drag *= 1 - PHYSICS.sweepFrictionCut * bite;
    curl *= 1 - PHYSICS.sweepCurlCut;
  }
  // Curl bends the line sideways, stronger as the stone loses pace.
  stone.vx += -uy * curl * dt;
  stone.vy += ux * curl * dt;
  if (sweeping && sweepSteer) stone.vy += sweepSteer * 14 * dt;
  const slowed = Math.max(0, speed - drag * dt);
  const now = stoneSpeed(stone) || 1;
  stone.vx = (stone.vx / now) * slowed;
  stone.vy = (stone.vy / now) * slowed;
  stone.angle += stone.spin * dt * (0.6 + speed / 220);
}

export function collideStones(a, b, onClack) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = STONE_RADIUS * 2;
  if (dist === 0 || dist >= minDist) return false;
  const nx = dx / dist, ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const closing = rvx * nx + rvy * ny;
  if (closing >= 0) return true;
  const impulse = -(1 + PHYSICS.restitution) * closing / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = stoneSpeed(a) > PHYSICS.stopSpeed;
  b.moving = stoneSpeed(b) > PHYSICS.stopSpeed;
  if (onClack) onClack(Math.abs(closing), (a.x + b.x) / 2, (a.y + b.y) / 2);
  return true;
}

export function stepStones(stones, dt, sweeping, sweepSteer, onClack) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (const stone of stones) {
      if (stone.removed || !stone.moving) continue;
      applyIceForces(stone, h, sweeping && stone.isLive, sweepSteer);
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      if (stoneSpeed(stone) <= PHYSICS.stopSpeed) {
        stone.vx = 0; stone.vy = 0; stone.moving = false;
      }
    }
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        if (!a.removed && !b.removed && (a.moving || b.moving)) collideStones(a, b, onClack);
      }
    }
  }
  for (const stone of stones) {
    if (stone.removed) continue;
    if (stone.moving && stone.trail.length < 900) {
      const last = stone.trail[stone.trail.length - 1];
      if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 7) {
        stone.trail.push({ x: stone.x, y: stone.y });
      }
    }
    if (stone.x > SHEET.backX + STONE_RADIUS || stone.y < SHEET.top + 6
        || stone.y > SHEET.bottom - 6) {
      stone.removed = true; stone.moving = false; stone.vx = 0; stone.vy = 0;
    }
  }
}

export function anyStoneMoving(stones) {
  return stones.some((s) => !s.removed && s.moving);
}

// Dry-run the same ice model for the aim preview; stops at first contact.
export function simulatePreview(stones, aimAngle, weight, spin) {
  const ghost = createStone(-1, SHEET.hackX, SHEET.centerY);
  launchStone(ghost, aimAngle, weight, spin);
  const points = [];
  const dt = 1 / 120;
  for (let i = 0; i < 1600; i++) {
    applyIceForces(ghost, dt, false, 0);
    ghost.x += ghost.vx * dt;
    ghost.y += ghost.vy * dt;
    if (i % 9 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (stoneSpeed(ghost) <= PHYSICS.stopSpeed) break;
    const hit = stones.some((s) => !s.removed
      && Math.hypot(s.x - ghost.x, s.y - ghost.y) < STONE_RADIUS * 2);
    if (hit || ghost.x > SHEET.backX) break;
  }
  return { points, restX: ghost.x, restY: ghost.y };
}

export function classifyShot(weight, targetStone) {
  if (targetStone && weight >= 0.78) return "PEEL";
  if (targetStone && weight >= 0.55) return "TAKE-OUT";
  if (targetStone) return "FREEZE";
  if (weight < 0.34) return "GUARD";
  if (weight < 0.58) return "DRAW";
  return "HIT AND ROLL";
}

// Only the team with the closest stone scores, one per stone beating the rival.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.removed && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const counting = [];
  for (const stone of live) {
    if (stone.team !== winner) break;
    counting.push(stone);
  }
  return { team: winner, points: counting.length, counting };
}
