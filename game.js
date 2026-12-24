(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const state = {
    width: 0,
    height: 0,
    lastTime: 0,
    keys: new Set(),
    player: {
      x: 0,
      y: 0,
      radius: 16,
      speed: 320,
    },
  };

  /**
   * Resize the canvas to match the browser window and device pixel ratio.
   */
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    state.width = window.innerWidth;
    state.height = window.innerHeight;

    canvas.width = Math.floor(state.width * dpr);
    canvas.height = Math.floor(state.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player inside bounds after resize
    if (state.player.x === 0 && state.player.y === 0) {
      state.player.x = state.width / 2;
      state.player.y = state.height / 2;
    } else {
      clampPlayer();
    }
  }

  function clampPlayer() {
    const r = state.player.radius;
    state.player.x = Math.max(r, Math.min(state.width - r, state.player.x));
    state.player.y = Math.max(r, Math.min(state.height - r, state.player.y));
  }

  function handleKeyDown(e) {
    state.keys.add(e.key.toLowerCase());
  }

  function handleKeyUp(e) {
    state.keys.delete(e.key.toLowerCase());
  }

  function update(dt) {
    let dx = 0;
    let dy = 0;

    if (state.keys.has("arrowleft") || state.keys.has("a")) dx -= 1;
    if (state.keys.has("arrowright") || state.keys.has("d")) dx += 1;
    if (state.keys.has("arrowup") || state.keys.has("w")) dy -= 1;
    if (state.keys.has("arrowdown") || state.keys.has("s")) dy += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    state.player.x += dx * state.player.speed * dt;
    state.player.y += dy * state.player.speed * dt;
    clampPlayer();
  }

  function drawGrid() {
    const gridSize = 48;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = 0; x <= state.width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, state.height);
    }
    for (let y = 0; y <= state.height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(state.width, y);
    }

    ctx.stroke();
  }

  function drawPlayer() {
    const { x, y, radius } = state.player;

    ctx.save();
    ctx.translate(x, y);

    // Outer glow
    ctx.beginPath();
    ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
    ctx.fill();

    // Player body
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#e0f2fe";
    ctx.stroke();

    ctx.restore();
  }

  function drawHUD() {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.fillText("DRONE AVOIDER", 20, 34);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText("Move: WASD / Arrow Keys", 20, 58);
  }

  function render() {
    ctx.fillStyle = "#0b0f19";
    ctx.fillRect(0, 0, state.width, state.height);

    drawGrid();
    drawPlayer();
    drawHUD();
  }

  function gameLoop(timestamp) {
    if (!state.lastTime) {
      state.lastTime = timestamp;
    }

    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.1);
    state.lastTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  function init() {
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    resizeCanvas();
    requestAnimationFrame(gameLoop);
  }

  init();
})();
