// Painterly 2.5D rink renderer: aurora ice, lantern boards, big house hero,
// brush trails, sweep particles and a light scoreboard strip.
import { VIEW, SHEET, HOUSE, STONE_RADIUS, TEAMS, STONES_PER_END, weightLabel } from "./config.js";
import { scoreEnd, distanceToButton } from "./physics.js";

function seededRandom(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

export class RinkRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.iceStrokes = [];
    const rnd = seededRandom(20261228);
    for (let i = 0; i < 340; i++) {
      this.iceStrokes.push({
        x: SHEET.left + rnd() * (SHEET.right - SHEET.left),
        y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top),
        len: 26 + rnd() * 90, bend: (rnd() - 0.5) * 14,
        alpha: 0.04 + rnd() * 0.10, warm: rnd() > 0.82,
      });
    }
    this.crowd = [];
    for (let i = 0; i < 64; i++) {
      this.crowd.push({ x: 46 + i * 18.6 + rnd() * 6, h: 13 + rnd() * 9,
        scarf: ["#c62f3b", "#e8a51c", "#2e7f86", "#e8e2d2"][i % 4], bob: rnd() * 6.28 });
    }
    this.snow = [];
    for (let i = 0; i < 90; i++) {
      this.snow.push({ x: rnd() * VIEW.width, y: rnd() * VIEW.height,
        r: 0.8 + rnd() * 1.9, drift: 4 + rnd() * 10, phase: rnd() * 6.28 });
    }
  }

  draw(state, time) {
    const c = this.ctx;
    this.drawNightBackdrop(c, time);
    this.drawIceSheet(c, time);
    this.drawHouse(c);
    this.drawSheetLines(c);
    this.drawTrails(c, state);
    if (state.phase === "aim" || state.phase === "aiAim") this.drawAimPreview(c, state);
    for (const stone of state.stones) if (!stone.removed) this.drawStone(c, stone, state);
    if (state.phase === "aim") this.drawStone(c, state.readyStone, state);
    if (state.sweeping && state.liveStone) this.drawSweepBrush(c, state, time);
    this.drawParticles(c, state);
    this.drawBoardsAndCrowd(c, time);
    this.drawSnow(c, time);
    this.drawScoreboard(c, state);
    if (state.phase === "aim") this.drawWeightMeter(c, state);
    if (state.banner) this.drawBanner(c, state);
    if (state.phase === "endResult" || state.phase === "matchResult") this.drawResultCard(c, state);
    if (state.showHelp) this.drawHelpCard(c);
    if (state.paused) this.drawPausedCard(c);
  }

  drawNightBackdrop(c, time) {
    const g = c.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, "#12283e"); g.addColorStop(0.55, "#1b3a52"); g.addColorStop(1, "#0d1f31");
    c.fillStyle = g; c.fillRect(0, 0, VIEW.width, VIEW.height);
    // Aurora ribbons over the frozen lake.
    for (let band = 0; band < 3; band++) {
      c.beginPath();
      for (let x = 0; x <= VIEW.width; x += 32) {
        const y = 16 + band * 13 + Math.sin(x / 210 + time / 2400 + band) * 9;
        x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.strokeStyle = ["rgba(72,230,190,0.30)", "rgba(96,190,255,0.22)", "rgba(178,120,255,0.16)"][band];
      c.lineWidth = 11 - band * 2.5; c.lineCap = "round"; c.stroke();
    }
    const rnd = seededRandom(777);
    c.fillStyle = "rgba(255,255,255,0.8)";
    for (let i = 0; i < 70; i++) c.fillRect(rnd() * VIEW.width, rnd() * 58, 1.6, 1.6);
  }

  drawIceSheet(c, time) {
    const { left, right, top, bottom } = SHEET;
    const g = c.createLinearGradient(left, top, right, bottom);
    g.addColorStop(0, "#b9d9e8"); g.addColorStop(0.45, "#dcedf2");
    g.addColorStop(0.78, "#bcdcee"); g.addColorStop(1, "#a9cfe2");
    c.fillStyle = g;
    c.beginPath(); c.roundRect(left, top, right - left, bottom - top, 18); c.fill();
    // Aurora reflections smeared across the ice.
    for (let i = 0; i < 4; i++) {
      const grad = c.createLinearGradient(200 + i * 260, top, 520 + i * 260, bottom);
      const hue = ["rgba(72,230,190,", "rgba(96,190,255,", "rgba(178,120,255,", "rgba(255,190,110,"][i];
      grad.addColorStop(0, hue + "0)"); grad.addColorStop(0.5, hue + "0.24)"); grad.addColorStop(1, hue + "0)");
      c.fillStyle = grad;
      c.beginPath(); c.roundRect(left, top, right - left, bottom - top, 18); c.fill();
    }
    // Hand-scraped pebble strokes.
    c.lineCap = "round";
    for (const s of this.iceStrokes) {
      c.strokeStyle = s.warm ? `rgba(255,214,160,${s.alpha})` : `rgba(120,170,200,${s.alpha})`;
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(s.x, s.y);
      c.quadraticCurveTo(s.x + s.len / 2, s.y + s.bend, s.x + s.len, s.y + s.bend * 0.4);
      c.stroke();
    }
    // Lantern light pools.
    for (const x of [190, 470, 750, 1030]) {
      const pool = c.createRadialGradient(x, SHEET.centerY, 10, x, SHEET.centerY, 240);
      pool.addColorStop(0, "rgba(255,205,130,0.16)"); pool.addColorStop(1, "rgba(255,205,130,0)");
      c.fillStyle = pool; c.fillRect(x - 240, top, 480, bottom - top);
    }
    void time;
  }

  drawHouse(c) {
    const rings = ["#2b5ea8", "#f4f1e6", "#c62f3b", "#f4f1e6"];
    HOUSE.radii.forEach((r, i) => {
      c.beginPath(); c.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
      c.fillStyle = rings[i]; c.fill();
      c.strokeStyle = "rgba(20,40,60,0.25)"; c.lineWidth = 2; c.stroke();
    });
    c.beginPath(); c.arc(HOUSE.x, HOUSE.y, 7, 0, Math.PI * 2);
    c.fillStyle = "#c62f3b"; c.fill();
    c.fillStyle = "rgba(20,40,60,0.55)";
    c.font = "700 13px Georgia, serif"; c.textAlign = "center";
    c.fillText("THE HOUSE", HOUSE.x, HOUSE.y + HOUSE.radii[0] + 22);
  }

  drawSheetLines(c) {
    c.strokeStyle = "rgba(43,94,168,0.55)"; c.lineWidth = 3;
    c.setLineDash([10, 8]);
    c.beginPath(); c.moveTo(SHEET.left + 26, SHEET.centerY);
    c.lineTo(SHEET.right - 20, SHEET.centerY); c.stroke();
    c.setLineDash([]);
    // Hog line + free-guard zone shading.
    c.fillStyle = "rgba(232,165,28,0.10)";
    c.fillRect(SHEET.hogX, SHEET.top + 8, HOUSE.x - HOUSE.radii[0] - SHEET.hogX, SHEET.bottom - SHEET.top - 16);
    c.strokeStyle = "#c62f3b"; c.lineWidth = 5;
    c.beginPath(); c.moveTo(SHEET.hogX, SHEET.top + 8); c.lineTo(SHEET.hogX, SHEET.bottom - 8); c.stroke();
    c.fillStyle = "#8a2430"; c.font = "700 12px Georgia, serif"; c.textAlign = "center";
    c.save(); c.translate(SHEET.hogX - 12, SHEET.centerY); c.rotate(-Math.PI / 2);
    c.fillText("HOG LINE · FREE-GUARD ZONE", 0, 0); c.restore();
    // Hack.
    c.fillStyle = "#5a4632";
    c.beginPath(); c.roundRect(SHEET.hackX - 26, SHEET.centerY - 30, 16, 60, 5); c.fill();
    c.fillStyle = "rgba(20,40,60,0.6)"; c.font = "700 12px Georgia, serif";
    c.fillText("HACK", SHEET.hackX - 18, SHEET.centerY + 52);
    // Tee line through the house.
    c.strokeStyle = "rgba(43,94,168,0.4)"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(HOUSE.x, SHEET.top + 8); c.lineTo(HOUSE.x, SHEET.bottom - 8); c.stroke();
  }

  drawTrails(c, state) {
    for (const stone of state.stones) {
      if (stone.trail.length < 2) continue;
      c.beginPath();
      stone.trail.forEach((p, i) => i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y));
      c.strokeStyle = stone === state.liveStone
        ? "rgba(255,255,255,0.85)" : "rgba(150,190,215,0.35)";
      c.lineWidth = stone === state.liveStone ? 13 : 7;
      c.lineCap = "round"; c.lineJoin = "round"; c.stroke();
    }
  }

  drawAimPreview(c, state) {
    const pts = state.preview.points;
    pts.forEach((p, i) => {
      c.beginPath(); c.arc(p.x, p.y, 4.6 - i * 0.05, 0, Math.PI * 2);
      c.fillStyle = `rgba(198,47,59,${0.9 - i * 0.02})`; c.fill();
    });
    // Rest marker where the model says the stone stops.
    c.beginPath(); c.arc(state.preview.restX, state.preview.restY, STONE_RADIUS, 0, Math.PI * 2);
    c.strokeStyle = "rgba(198,47,59,0.75)"; c.lineWidth = 3; c.setLineDash([6, 5]); c.stroke();
    c.setLineDash([]);
    // Curl direction arrow at the hack.
    const spin = state.spin;
    if (spin !== 0) {
      c.strokeStyle = "#2b5ea8"; c.lineWidth = 4; c.lineCap = "round";
      c.beginPath();
      c.arc(SHEET.hackX + 44, SHEET.centerY, 24,
        spin > 0 ? -2.4 : 2.4, spin > 0 ? -0.5 : 0.5, spin < 0);
      c.stroke();
      c.fillStyle = "#2b5ea8"; c.font = "800 13px Georgia, serif"; c.textAlign = "center";
      c.fillText(spin > 0 ? "CURL ↷" : "↶ CURL", SHEET.hackX + 44, SHEET.centerY - 38);
    }
  }

  drawStone(c, stone, state) {
    const team = TEAMS[stone.team];
    const counting = state.countingIds && state.countingIds.has(stone.id);
    c.beginPath();
    c.ellipse(stone.x + 4, stone.y + 7, STONE_RADIUS + 2, STONE_RADIUS * 0.62, 0, 0, Math.PI * 2);
    c.fillStyle = "rgba(30,60,90,0.28)"; c.fill();
    const body = c.createRadialGradient(
      stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_RADIUS + 2);
    body.addColorStop(0, "#7d939f"); body.addColorStop(0.55, "#42586a"); body.addColorStop(1, "#1f2f3d");
    c.beginPath(); c.arc(stone.x, stone.y, STONE_RADIUS, 0, Math.PI * 2);
    c.fillStyle = body; c.fill();
    c.strokeStyle = "rgba(15,30,45,0.5)"; c.lineWidth = 1.6; c.stroke();
    // Coloured running band + handle that rotates with spin.
    c.beginPath(); c.arc(stone.x, stone.y, STONE_RADIUS - 4.5, 0, Math.PI * 2);
    c.strokeStyle = team.stone; c.lineWidth = 6; c.stroke();
    c.save(); c.translate(stone.x, stone.y); c.rotate(stone.angle);
    c.beginPath(); c.roundRect(-10, -4, 20, 8, 4);
    c.fillStyle = team.dark; c.fill();
    c.beginPath(); c.roundRect(-10, -4, 20, 3.4, 2);
    c.fillStyle = team.light; c.fill();
    c.restore();
    c.beginPath(); c.arc(stone.x - 6, stone.y - 8, 4, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.55)"; c.fill();
    if (counting) {
      c.beginPath(); c.arc(stone.x, stone.y, STONE_RADIUS + 6, 0, Math.PI * 2);
      c.strokeStyle = "#ffb703"; c.lineWidth = 3.4; c.stroke();
    }
  }

  drawSweepBrush(c, state, time) {
    const s = state.liveStone;
    const speed = Math.hypot(s.vx, s.vy) || 1;
    const ux = s.vx / speed, uy = s.vy / speed;
    const wobble = Math.sin(time / 38) * 15;
    const bx = s.x + ux * 34 - uy * wobble;
    const by = s.y + uy * 34 + ux * wobble;
    // Swept shiny path ahead of the stone.
    c.beginPath(); c.moveTo(s.x + ux * 22, s.y + uy * 22);
    c.lineTo(s.x + ux * 128, s.y + uy * 128);
    c.strokeStyle = "rgba(255,255,255,0.32)"; c.lineWidth = 26; c.lineCap = "round"; c.stroke();
    // Brush head with bristles.
    c.save(); c.translate(bx, by); c.rotate(Math.atan2(uy, ux));
    c.fillStyle = "#8a5a2b";
    c.beginPath(); c.roundRect(-7, -24, 14, 48, 5); c.fill();
    c.strokeStyle = "#e8c87a"; c.lineWidth = 2.4;
    for (let i = -20; i <= 20; i += 5) {
      c.beginPath(); c.moveTo(6, i); c.lineTo(17, i + Math.sin(time / 30 + i) * 2.4); c.stroke();
    }
    c.strokeStyle = "#6b4423"; c.lineWidth = 6; c.lineCap = "round";
    c.beginPath(); c.moveTo(-6, 0); c.lineTo(-58, -34); c.stroke();
    c.restore();
    c.fillStyle = "#14532d"; c.font = "900 17px Georgia, serif"; c.textAlign = "center";
    c.fillText("SWEEP! SWEEP!", s.x, s.y - 44);
  }

  drawParticles(c, state) {
    for (const p of state.particles) {
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fillStyle = `rgba(255,255,255,${Math.max(0, p.life)})`; c.fill();
    }
  }

  drawBoardsAndCrowd(c, time) {
    for (const y of [SHEET.top - 12, SHEET.bottom + 2]) {
      const g = c.createLinearGradient(0, y, 0, y + 12);
      g.addColorStop(0, "#8a6238"); g.addColorStop(1, "#5f4023");
      c.fillStyle = g; c.fillRect(SHEET.left - 8, y, SHEET.right - SHEET.left + 16, 12);
      c.strokeStyle = "rgba(40,24,10,0.5)"; c.lineWidth = 1.4;
      for (let x = SHEET.left + 40; x < SHEET.right; x += 84) {
        c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 12); c.stroke();
      }
    }
    // Lanterns along both boards.
    for (const x of [190, 470, 750, 1030]) {
      for (const y of [SHEET.top - 6, SHEET.bottom + 8]) {
        const glow = c.createRadialGradient(x, y, 2, x, y, 34);
        glow.addColorStop(0, "rgba(255,196,96,0.85)"); glow.addColorStop(1, "rgba(255,196,96,0)");
        c.fillStyle = glow; c.beginPath(); c.arc(x, y, 34, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#3b2a16"; c.fillRect(x - 5, y - 8, 10, 16);
        c.fillStyle = "#ffd98a"; c.fillRect(x - 3, y - 5, 6, 10);
      }
    }
    // Bundled-up spectators behind the far board.
    for (const fan of this.crowd) {
      const bob = Math.sin(time / 620 + fan.bob) * 1.6;
      c.fillStyle = "#20384e";
      c.beginPath(); c.arc(fan.x, SHEET.top - 20 + bob, 6.4, 0, Math.PI * 2); c.fill();
      c.fillStyle = fan.scarf;
      c.fillRect(fan.x - 6, SHEET.top - 15 + bob, 12, 4.4);
    }
  }

  drawSnow(c, time) {
    c.fillStyle = "rgba(255,255,255,0.75)";
    for (const flake of this.snow) {
      const y = (flake.y + time / 46) % VIEW.height;
      const x = flake.x + Math.sin(time / 900 + flake.phase) * flake.drift;
      c.beginPath(); c.arc(x, y, flake.r, 0, Math.PI * 2); c.fill();
    }
  }

  drawScoreboard(c, state) {
    // Light club scoreboard strip: title, score, end, hammer, stones left.
    c.fillStyle = "#f6efdd";
    c.beginPath(); c.roundRect(10, 6, VIEW.width - 20, 54, 12); c.fill();
    c.strokeStyle = "#8a6238"; c.lineWidth = 2.4; c.stroke();
    c.textAlign = "left";
    c.fillStyle = "#243b53"; c.font = "900 21px Georgia, serif";
    c.fillText("HAMMERLIGHT CURLING CLUB", 26, 31);
    c.font = "700 12.5px Georgia, serif"; c.fillStyle = "#627d98";
    c.fillText("aurora lake rink · draw · guard · take-out · sweep the line home", 27, 50);

    const standing = scoreEnd(state.stones);
    const cells = [
      { x: 560, label: "YOU", value: String(state.score[0]), color: TEAMS[0].stone,
        hammer: state.hammer === 0 },
      { x: 650, label: "RIVAL", value: String(state.score[1]), color: TEAMS[1].dark,
        hammer: state.hammer === 1 },
      { x: 752, label: state.extraEnd ? "EXTRA END" : "END",
        value: `${state.end} / ${state.totalEnds}`, color: "#243b53" },
      { x: 868, label: "HAMMER", value: state.hammer === 0 ? "YOU" : "RIVAL",
        color: "#8a5a08" },
    ];
    for (const cell of cells) {
      c.fillStyle = "#fffdf4";
      c.beginPath(); c.roundRect(cell.x, 12, cell.label === "HAMMER" ? 118 : 82, 42, 8); c.fill();
      c.strokeStyle = cell.hammer ? "#e8a51c" : "rgba(138,98,56,0.55)";
      c.lineWidth = cell.hammer ? 3.2 : 1.6; c.stroke();
      c.textAlign = "center"; c.fillStyle = "#627d98";
      c.font = "800 10.5px Georgia, serif";
      c.fillText(cell.label, cell.x + (cell.label === "HAMMER" ? 59 : 41), 26);
      c.fillStyle = cell.color; c.font = "900 21px Georgia, serif";
      c.fillText(cell.value, cell.x + 41, 49);
      // Gold border marks the hammer team; the HAMMER cell names it too.
    }
    // Stones remaining as granite dots, counting stones glow.
    c.textAlign = "left"; c.fillStyle = "#627d98"; c.font = "800 10.5px Georgia, serif";
    c.fillText("STONES LEFT", 1004, 22);
    for (let team = 0; team < 2; team++) {
      for (let i = 0; i < STONES_PER_END; i++) {
        const x = 1010 + i * 24, y = 34 + team * 15;
        c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2);
        c.fillStyle = i < STONES_PER_END - state.thrown[team] ? TEAMS[team].stone : "#d9d2bd";
        c.fill(); c.strokeStyle = "rgba(36,59,83,0.4)"; c.lineWidth = 1.2; c.stroke();
      }
    }
    if (standing.team >= 0) {
      c.fillStyle = TEAMS[standing.team].dark; c.font = "900 13px Georgia, serif";
      c.textAlign = "right";
      c.fillText(`COUNTING: ${TEAMS[standing.team].name} +${standing.points}`, 1262, 22);
    }
    if (state.lastShotLabel) {
      c.fillStyle = "#243b53"; c.font = "900 14px Georgia, serif"; c.textAlign = "right";
      c.fillText(state.lastShotLabel, 1262, 52);
    }
  }

  drawWeightMeter(c, state) {
    // Horizontal weight bar bottom-left, clear of the hack and the house.
    const x = 44, y = 404, w = 300, h = 24;
    c.fillStyle = "rgba(246,239,221,0.95)";
    c.beginPath(); c.roundRect(x - 16, y - 36, w + 32, 92, 12); c.fill();
    c.strokeStyle = "#8a6238"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#243b53"; c.font = "900 14px Georgia, serif"; c.textAlign = "left";
    c.fillText("WEIGHT — " + weightLabel(state.weight), x, y - 14);
    const grad = c.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, "#2e7f86"); grad.addColorStop(0.55, "#e8a51c"); grad.addColorStop(1, "#c62f3b");
    c.fillStyle = "#e5ddc8"; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill();
    c.fillStyle = grad;
    c.beginPath(); c.roundRect(x, y, w * state.weight, h, 8); c.fill();
    c.strokeStyle = "#243b53"; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(x + w * state.weight, y - 5);
    c.lineTo(x + w * state.weight, y + h + 5); c.stroke();
    c.font = "800 13px Georgia, serif"; c.fillStyle = "#486581";
    c.fillText(state.spin > 0 ? "SPIN ↷ in-turn — curls right as it slows"
      : state.spin < 0 ? "SPIN ↶ out-turn — curls left as it slows" : "SPIN: straight",
      x, y + h + 22);
  }

  drawBanner(c, state) {
    c.fillStyle = "rgba(246,239,221,0.96)";
    const w = 540;
    c.beginPath(); c.roundRect((VIEW.width - w) / 2 + 30, 388, w, 52, 14); c.fill();
    c.strokeStyle = "#8a6238"; c.lineWidth = 2.4; c.stroke();
    c.fillStyle = "#243b53"; c.font = "900 18px Georgia, serif"; c.textAlign = "center";
    c.fillText(state.banner, VIEW.width / 2 + 30, 421);
  }

  drawResultCard(c, state) {
    const w = 620, h = state.phase === "matchResult" ? 300 : 252;
    const x = (VIEW.width - w) / 2, y = 104;
    c.fillStyle = "rgba(246,239,221,0.97)";
    c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill();
    c.strokeStyle = "#8a6238"; c.lineWidth = 3; c.stroke();
    c.textAlign = "center"; c.fillStyle = "#243b53";
    c.font = "900 30px Georgia, serif";
    c.fillText(state.resultTitle, VIEW.width / 2, y + 46);
    c.font = "700 16px Georgia, serif"; c.fillStyle = "#627d98";
    c.fillText(state.resultLine, VIEW.width / 2, y + 74);
    // Per-end scoreboard in the sport's own spirit.
    const colW = 62, tableX = VIEW.width / 2 - (state.endScores.length + 2) * colW / 2;
    const rows = [["", ...state.endScores.map((_, i) => String(i + 1)), "TOTAL"],
      ["YOU", ...state.endScores.map((e) => String(e[0])), String(state.score[0])],
      ["RIVAL", ...state.endScores.map((e) => String(e[1])), String(state.score[1])]];
    rows.forEach((row, r) => {
      row.forEach((cell, col) => {
        const cx = tableX + col * colW, cy = y + 96 + r * 38;
        c.fillStyle = r === 0 ? "#243b53" : "#fffdf4";
        c.beginPath(); c.roundRect(cx + 2, cy, colW - 4, 34, 7); c.fill();
        c.fillStyle = r === 0 ? "#f6efdd" : r === 1 ? TEAMS[0].dark : TEAMS[1].dark;
        c.font = "900 17px Georgia, serif";
        c.fillText(cell, cx + colW / 2, cy + 23);
      });
    });
    c.fillStyle = "#243b53"; c.font = "800 16px Georgia, serif";
    c.fillText(state.resultHint, VIEW.width / 2, y + h - 24);
    void distanceToButton;
  }

  drawHelpCard(c) {
    const w = 760, x = (VIEW.width - w) / 2, y = 92;
    c.fillStyle = "rgba(246,239,221,0.97)";
    c.beginPath(); c.roundRect(x, y, w, 308, 18); c.fill();
    c.strokeStyle = "#8a6238"; c.lineWidth = 3; c.stroke();
    c.textAlign = "left"; c.fillStyle = "#243b53";
    c.font = "900 26px Georgia, serif";
    c.fillText("HOW TO CURL AT HAMMERLIGHT", x + 36, y + 44);
    c.font = "700 16.5px Georgia, serif";
    const lines = [
      "MOUSE — aim the dotted curl line; the ring shows where the stone stops.",
      "W / S or ↑ / ↓ — set the WEIGHT: guard light, draw medium, take-out heavy.",
      "A / D — spin: the stone curls sideways, more as it slows down.",
      "SPACE or CLICK — release the stone from the hack.",
      "SWEEP — wiggle the mouse fast or hold SPACE: less friction, straighter line,",
      "            a longer slide. Sweeping visibly bends the shot home.",
      "Only the closest stone scores; every stone beating the rival counts one.",
      "Last stone of the end is the HAMMER. Win an end, hand the hammer over.",
      "Guards in the free-guard zone are protected early. Hog-line stones are pulled.",
      "1/2/3 difficulty · P pause · M mute · R restart · H help",
    ];
    lines.forEach((line, i) => c.fillText(line, x + 36, y + 84 + i * 24));
  }

  drawPausedCard(c) {
    c.fillStyle = "rgba(18,40,62,0.45)"; c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.fillStyle = "#f6efdd";
    c.beginPath(); c.roundRect(VIEW.width / 2 - 190, 196, 380, 92, 16); c.fill();
    c.fillStyle = "#243b53"; c.font = "900 30px Georgia, serif"; c.textAlign = "center";
    c.fillText("PAUSED", VIEW.width / 2, 238);
    c.font = "700 15px Georgia, serif";
    c.fillText("press P to slide again", VIEW.width / 2, 264);
  }
}
