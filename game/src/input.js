// Mouse + keyboard controls: aim, weight, spin, release, active sweeping.
export function bindInput(canvas, game) {
  let lastMouse = null;
  let lastMoveAt = 0;

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener("mousemove", (event) => {
    const pos = toGameCoords(event);
    const now = performance.now();
    if (lastMouse && now > lastMoveAt) {
      const dist = Math.hypot(pos.x - lastMouse.x, pos.y - lastMouse.y);
      const speed = dist / Math.max(1, now - lastMoveAt);
      game.reportMouseSweep(speed, pos);
    }
    lastMouse = pos;
    lastMoveAt = now;
    game.aimAt(pos.x, pos.y);
  });

  canvas.addEventListener("mousedown", (event) => {
    game.sound.unlock();
    const pos = toGameCoords(event);
    game.primaryAction(pos.x, pos.y);
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }
    game.sound.unlock();
    game.keyDown(key, event.repeat);
  });

  window.addEventListener("keyup", (event) => {
    game.keyUp(event.key.toLowerCase());
  });

  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    game.adjustWeight(event.deltaY < 0 ? 0.025 : -0.025);
  }, { passive: false });
}
