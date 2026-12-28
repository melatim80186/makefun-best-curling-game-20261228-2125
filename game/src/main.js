// Hammerlight Curling Club — match flow: ends, hammer, turns, sweeping,
// free-guard and hog-line rules, AI turns, results and demo shot staging.
import { SHEET, HOUSE, STONES_PER_END, MATCH_ENDS, TEAMS } from "./config.js";
import { createStone, launchStone, stepStones, anyStoneMoving, scoreEnd,
  simulatePreview, classifyShot, inFreeGuardZone, stoneSpeed } from "./physics.js";
import { planAiShot } from "./ai.js";
import { RinkRenderer } from "./render.js";
import { SoundBank } from "./audio.js";
import { bindInput } from "./input.js";

const canvas = document.getElementById("rink");

export class CurlingMatch {
  constructor() {
    this.renderer = new RinkRenderer(canvas);
    this.sound = new SoundBank();
    this.difficulty = "skip";
    this.paused = false;
    this.showHelp = false;
    this.resetMatch();
    this.lastFrame = performance.now();
    bindInput(canvas, this);
    requestAnimationFrame((t) => this.frame(t));
  }

  resetMatch() {
    this.score = [0, 0];
    this.endScores = [];
    this.end = 1;
    this.totalEnds = MATCH_ENDS;
    this.extraEnd = false;
    this.hammer = 1; // rival holds first hammer; you throw the opening stone
    this.startEnd();
  }

  startEnd() {
    this.stones = [];
    this.thrown = [0, 0];
    this.particles = [];
    this.liveStone = null;
    this.sweeping = false;
    this.sweepSteer = 0;
    this.countingIds = new Set();
    this.banner = "";
    this.lastShotLabel = "";
    this.turnTeam = 1 - this.hammer;
    this.beginTurn();
  }

  beginTurn() {
    this.refreshCounting();
    if (this.thrown[0] >= STONES_PER_END && this.thrown[1] >= STONES_PER_END) {
      this.finishEnd();
      return;
    }
    if (this.turnTeam === 0) {
      this.phase = "aim";
      this.readyStone = createStone(0, SHEET.hackX, SHEET.centerY);
      this.aimAngle = 0;
      this.weight = 0.47;
      this.spin = 0.6;
      this.updatePreview();
      this.banner = this.thrown[0] === STONES_PER_END - 1 && this.hammer === 0
        ? "HAMMER TIME — last stone of the end, make it count"
        : "Your stone: aim, set weight + spin, SPACE to release";
    } else {
      this.phase = "aiAim";
      const plan = planAiShot(this);
      this.aiPlan = plan;
      this.aimAngle = plan.aimAngle;
      this.weight = plan.weight;
      this.spin = plan.spin;
      this.updatePreview();
      this.banner = `Rival skip calls ${plan.label}…`;
      this.aiTimer = 1.05;
    }
  }

  updatePreview() {
    this.preview = simulatePreview(this.stones, this.aimAngle, this.weight, this.spin);
  }

  refreshCounting() {
    const result = scoreEnd(this.stones);
    this.countingIds = new Set(result.counting.map((s) => s.id));
  }

  aimAt(x, y) {
    if (this.phase !== "aim" || this.paused) return;
    const dx = Math.max(60, x - SHEET.hackX);
    this.aimAngle = Math.max(-0.30, Math.min(0.30, Math.atan2(y - SHEET.centerY, dx)));
    this.updatePreview();
  }

  adjustWeight(delta) {
    if (this.phase !== "aim") return;
    this.weight = Math.max(0.05, Math.min(1, this.weight + delta));
    this.updatePreview();
  }

  adjustSpin(delta) {
    if (this.phase !== "aim") return;
    this.spin = Math.max(-1, Math.min(1, this.spin + delta));
    this.updatePreview();
  }

  primaryAction() {
    if (this.showHelp) { this.showHelp = false; return; }
    if (this.phase === "aim") this.releaseStone(0, this.aimAngle, this.weight, this.spin);
    else if (this.phase === "endResult" || this.phase === "matchResult") this.advance();
  }

  keyDown(key, repeat) {
    if (key === "p") this.paused = !this.paused;
    if (key === "h") this.showHelp = !this.showHelp;
    if (key === "m") this.sound.toggleMute();
    if (key === "r") this.resetMatch();
    if (key === "1") this.difficulty = "club";
    if (key === "2") this.difficulty = "skip";
    if (key === "3") this.difficulty = "champion";
    if (this.paused) return;
    if (key === "w" || key === "arrowup") this.adjustWeight(0.02);
    if (key === "s" || key === "arrowdown") this.adjustWeight(-0.02);
    if (key === "a" || key === "q" || key === "arrowleft") this.adjustSpin(-0.2);
    if (key === "d" || key === "e" || key === "arrowright") this.adjustSpin(0.2);
    if (key === " ") {
      if (this.phase === "aim" && !repeat) {
        this.releaseStone(0, this.aimAngle, this.weight, this.spin);
      } else if (this.phase === "sliding") {
        this.spaceSweep = true;
      } else if ((this.phase === "endResult" || this.phase === "matchResult") && !repeat) {
        this.advance();
      }
    }
    if (key === "enter" && (this.phase === "endResult" || this.phase === "matchResult")) {
      this.advance();
    }
  }

  keyUp(key) {
    if (key === " ") this.spaceSweep = false;
  }

  reportMouseSweep(speed, pos) {
    if (this.phase !== "sliding" || !this.liveStone) return;
    if (speed > 1.15) {
      this.mouseSweepUntil = performance.now() + 260;
      this.sweepSteer = Math.max(-1, Math.min(1, (pos.y - this.liveStone.y) / 90));
    }
  }

  releaseStone(team, aimAngle, weight, spin) {
    const stone = createStone(team, SHEET.hackX, SHEET.centerY);
    stone.isLive = true;
    this.guardSnapshot = this.stones
      .filter((s) => inFreeGuardZone(s) && s.team !== team)
      .map((s) => ({ stone: s, x: s.x, y: s.y }));
    this.totalThrownBefore = this.thrown[0] + this.thrown[1];
    this.stones.push(stone);
    this.liveStone = stone;
    this.thrown[team]++;
    launchStone(stone, aimAngle, weight, spin);
    const target = this.stones.find((s) => s !== stone && !s.removed && s.team !== team
      && Math.hypot(s.x - this.preview.restX, s.y - this.preview.restY) < 60);
    this.lastShotLabel = `${TEAMS[team].name}: ${classifyShot(weight, target)}`;
    this.banner = team === 0
      ? "Stone away — SWEEP with fast mouse wiggles or hold SPACE"
      : `Rival throws ${this.lastShotLabel.split(": ")[1]} — watch the curl`;
    this.phase = "sliding";
  }

  settleShot() {
    const stone = this.liveStone;
    if (stone) {
      stone.isLive = false;
      // Hog-line rule: a stone that never crosses is pulled from play.
      if (!stone.removed && stone.x < SHEET.hogX && stone.x > SHEET.hackX + 40) {
        stone.removed = true;
        this.banner = "Hog-line violation — stone pulled";
      }
      // Free-guard rule: early removal of a protected guard is undone.
      if (this.totalThrownBefore < 4 && this.guardSnapshot) {
        for (const guard of this.guardSnapshot) {
          if (guard.stone.removed || Math.hypot(guard.stone.x - guard.x, guard.stone.y - guard.y) > 90) {
            guard.stone.removed = false;
            guard.stone.x = guard.x; guard.stone.y = guard.y;
            guard.stone.vx = 0; guard.stone.vy = 0; guard.stone.moving = false;
            if (!stone.removed) stone.removed = true;
            this.banner = "Free-guard zone: guard restored, thrown stone removed";
          }
        }
      }
    }
    this.liveStone = null;
    this.sweeping = false;
    this.sound.setIceLevel(0, false);
    this.turnTeam = 1 - this.turnTeam;
    // Alternate strictly; hammer team throws last.
    const next = this.thrown[1 - this.hammer] <= this.thrown[this.hammer]
      ? 1 - this.hammer : this.hammer;
    this.turnTeam = next;
    this.beginTurn();
  }

  finishEnd() {
    const result = scoreEnd(this.stones);
    const points = [0, 0];
    if (result.team >= 0) points[result.team] = result.points;
    this.score[0] += points[0];
    this.score[1] += points[1];
    this.endScores.push(points);
    this.refreshCounting();
    const matchOver = this.end >= this.totalEnds && this.score[0] !== this.score[1];
    if (result.team >= 0) this.hammer = 1 - result.team;
    if (matchOver) {
      this.phase = "matchResult";
      const youWon = this.score[0] > this.score[1];
      this.resultTitle = youWon ? "HAMMERLIGHT WINS THE NIGHT" : "NORTHLIGHT TAKES THE NIGHT";
      this.resultLine = `Final ${this.score[0]} – ${this.score[1]} under the aurora`
        + (this.extraEnd ? " · decided in an extra end" : "");
      this.resultHint = "CLICK or SPACE for a fresh match · R restarts any time";
      this.sound.cheer(youWon);
    } else {
      this.phase = "endResult";
      this.resultTitle = result.team === -1 ? `END ${this.end}: BLANK END`
        : `END ${this.end}: ${TEAMS[result.team].name} +${result.points}`;
      this.resultLine = result.team === -1
        ? "No stone in the house — hammer stays put"
        : `${TEAMS[result.team].club} counts ${result.points}; hammer passes to `
          + `${TEAMS[this.hammer].name}`;
      this.resultHint = "CLICK or SPACE for the next end";
      if (result.team === 0) this.sound.cheer(result.points >= 3);
    }
    this.banner = "";
  }

  advance() {
    if (this.phase === "matchResult") { this.resetMatch(); return; }
    if (this.end >= this.totalEnds && this.score[0] === this.score[1]) {
      this.totalEnds++;
      this.extraEnd = true;
    }
    this.end++;
    this.startEnd();
  }

  spawnIceParticles(x, y, count, spread) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.3) * spread, vy: (Math.random() - 0.5) * spread,
        r: 1 + Math.random() * 2.6, life: 0.9,
      });
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (!this.paused && !this.frozen) {
      if (this.phase === "aiAim") {
        this.aiTimer -= dt;
        if (this.aiTimer <= 0) {
          this.releaseStone(1, this.aiPlan.aimAngle, this.aiPlan.weight, this.aiPlan.spin);
        }
      }
      if (this.phase === "sliding") {
        const mouseSweeping = performance.now() < (this.mouseSweepUntil || 0);
        this.sweeping = Boolean(this.spaceSweep || mouseSweeping)
          && this.liveStone && this.liveStone.team === 0;
        if (this.sweeping && this.liveStone) {
          this.spawnIceParticles(this.liveStone.x + 30, this.liveStone.y, 3, 130);
        }
        stepStones(this.stones, dt * 1.3, this.sweeping, this.sweepSteer,
          (strength, x, y) => {
            this.sound.clack(strength);
            this.spawnIceParticles(x, y, 10, 190);
            this.banner = strength > 150 ? "TAKE-OUT! Granite on granite" : "Stone kisses stone…";
          });
        if (this.liveStone) {
          this.sound.setIceLevel(stoneSpeed(this.liveStone) / 2600, this.sweeping);
        }
        if (!anyStoneMoving(this.stones)) this.settleShot();
      }
      for (const p of this.particles) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt * 1.5;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
    }
    this.renderer.draw(this, now);
    requestAnimationFrame((t) => this.frame(t));
  }

  // Deterministic staged states for the maker's screenshots (real renders).
  stageShot(kind) {
    this.frozen = true;
    const put = (team, x, y) => {
      const s = createStone(team, x, y);
      s.trail = [{ x: x - 130, y: y + 16 }, { x: x - 60, y: y + 6 }, { x, y }];
      this.stones.push(s);
      return s;
    };
    if (kind === 1) {
      this.score = [3, 2]; this.end = 3; this.hammer = 0;
      this.endScores = [[2, 0], [1, 2]];
      this.thrown = [6, 7];
      put(1, HOUSE.x - 46, HOUSE.y - 58);
      put(0, HOUSE.x + 18, HOUSE.y + 30);
      put(1, HOUSE.x + 74, HOUSE.y - 34);
      put(0, HOUSE.x - 8, HOUSE.y - 96);
      put(1, 884, 196);
      put(0, 806, 338);
      const live = put(0, 902, 282);
      live.vx = 300; live.vy = -26; live.spin = 0.8; live.moving = true; live.isLive = true;
      live.trail = [];
      for (let i = 0; i <= 12; i++) {
        live.trail.push({ x: 560 + i * 28, y: 330 - i * 4 - Math.sin(i / 2.4) * 9 });
      }
      this.liveStone = live;
      this.sweeping = true;
      this.phase = "sliding";
      this.lastShotLabel = "YOU: DRAW";
      this.banner = "Sweeping the draw home — hammer stone curling to the button";
      this.spawnIceParticles(940, 268, 26, 150);
    } else if (kind === 2) {
      this.score = [2, 2]; this.end = 2; this.hammer = 1;
      this.thrown = [3, 3];
      put(1, HOUSE.x - 30, HOUSE.y + 44);
      put(0, HOUSE.x + 52, HOUSE.y - 48);
      put(1, 862, 214);
      this.phase = "aim";
      this.readyStone = createStone(0, SHEET.hackX, SHEET.centerY);
      this.aimAngle = -0.19; this.weight = 0.50; this.spin = 0.9;
      this.updatePreview();
      this.lastShotLabel = "YOU: DRAW";
      this.banner = "Aim the curl line — weight + spin bend it around the guard";
    } else if (kind === 3) {
      this.score = [4, 3]; this.end = 4; this.hammer = 0;
      this.thrown = [7, 8];
      put(1, HOUSE.x - 16, HOUSE.y - 10);
      put(0, HOUSE.x + 64, HOUSE.y + 58);
      put(1, HOUSE.x + 88, HOUSE.y - 62);
      const live = put(0, HOUSE.x - 58, HOUSE.y - 22);
      live.vx = 430; live.vy = 40; live.moving = true; live.isLive = true;
      live.trail = [];
      for (let i = 0; i <= 12; i++) live.trail.push({ x: 640 + i * 30, y: 300 - i * 4.6 });
      this.liveStone = live;
      this.phase = "sliding";
      this.lastShotLabel = "YOU: TAKE-OUT";
      this.banner = "TAKE-OUT! Hammer stone removes the shot stone";
      this.spawnIceParticles(HOUSE.x - 36, HOUSE.y - 16, 34, 230);
    } else if (kind === 4) {
      this.score = [5, 3]; this.end = 4; this.hammer = 1;
      this.thrown = [8, 8];
      this.endScores = [[2, 0], [0, 2], [0, 1], [3, 0]];
      put(0, HOUSE.x - 22, HOUSE.y + 18);
      put(0, HOUSE.x + 40, HOUSE.y - 36);
      put(0, HOUSE.x - 52, HOUSE.y - 30);
      put(1, HOUSE.x + 78, HOUSE.y + 44);
      put(1, 872, 222);
      this.phase = "endResult";
      this.resultTitle = "END 4: YOU +3";
      this.resultLine = "Hammerlight counts 3; hammer passes to RIVAL";
      this.resultHint = "CLICK or SPACE for the next end";
      this.lastShotLabel = "YOU: DRAW";
      this.banner = "";
    }
    this.refreshCounting();
    this.renderer.draw(this, performance.now());
  }
}

const match = new CurlingMatch();
const shotParam = new URLSearchParams(location.search).get("shot");
if (shotParam) match.stageShot(Number(shotParam));
window.__hammerlight = match;
