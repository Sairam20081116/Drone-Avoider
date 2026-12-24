(() => {
  "use strict";

  const WORLD_W = 1280;
  const WORLD_H = 720;
  const FENCE_PAD = 28;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI Elements
  const hudEl = document.getElementById("hud");
  const hudLevelEl = document.getElementById("hud-level");
  const hudScoreEl = document.getElementById("hud-score");
  const hudTimerEl = document.getElementById("hud-timer");
  const detectionFillEl = document.getElementById("detection-fill");
  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");

  const overlays = {
    menu: document.getElementById("menu-overlay"),
    instructions: document.getElementById("instructions-overlay"),
    pause: document.getElementById("pause-overlay"),
    victory: document.getElementById("victory-overlay"),
    gameover: document.getElementById("gameover-overlay"),
  };

  const victoryTitleEl = document.getElementById("victory-title");
  const victoryScoreEl = document.getElementById("victory-score");
  const btnNextLevel = document.getElementById("btn-next-level");
  const gameoverTitleEl = document.getElementById("gameover-title");
  const gameoverReasonEl = document.getElementById("gameover-reason");
  const gameoverScoreEl = document.getElementById("gameover-score");

  // Web Audio API Synthesizer (zero external assets)
  class AudioController {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastWarnTime = 0;
      this.bgInterval = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      btnMute.textContent = this.muted ? "🔇" : "🔊";
      return this.muted;
    }

    playTone(freq, duration, type = "sine", volume = 0.08) {
      if (this.muted || !this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    }

    playWarning(now) {
      if (now - this.lastWarnTime > 0.35) {
        this.playTone(660, 0.12, "triangle", 0.09);
        this.lastWarnTime = now;
      }
    }

    playVictory() {
      this.playTone(523.25, 0.15, "sine", 0.1);
      setTimeout(() => this.playTone(659.25, 0.15, "sine", 0.1), 120);
      setTimeout(() => this.playTone(783.99, 0.3, "sine", 0.12), 240);
    }

    playGameOver() {
      this.playTone(260, 0.2, "sawtooth", 0.08);
      setTimeout(() => this.playTone(180, 0.35, "sawtooth", 0.08), 180);
    }

    startAmbient() {
      this.stopAmbient();
      this.bgInterval = setInterval(() => {
        if (!this.muted && game.mode === "playing") {
          this.playTone(110, 0.25, "sine", 0.025);
        }
      }, 1800);
    }

    stopAmbient() {
      if (this.bgInterval) {
        clearInterval(this.bgInterval);
        this.bgInterval = null;
      }
    }
  }

  const audio = new AudioController();

  // Level Definitions
  const LEVELS = [
    {
      id: 1,
      name: "Training Grounds",
      timeLimit: 90,
      theme: {
        grass: "#1b3326",
        concrete: "#334155",
        building: "#1e293b",
        buildingTop: "#475569",
      },
      start: { x: 80, y: 360, w: 72, h: 120 },
      exit: { x: 1128, y: 300, w: 76, h: 120 },
      pathways: [
        { x: 60, y: 310, w: 1160, h: 100 },
        { x: 580, y: 120, w: 120, h: 480 },
      ],
      obstacles: [
        { x: 320, y: 160, w: 130, h: 110 },
        { x: 320, y: 450, w: 130, h: 110 },
        { x: 780, y: 160, w: 140, h: 110 },
        { x: 780, y: 450, w: 140, h: 110 },
      ],
      movingBlockers: [],
      drones: [
        {
          waypoints: [
            { x: 640, y: 150 },
            { x: 640, y: 570 },
          ],
          speed: 110,
          coneLength: 190,
          coneAngle: Math.PI / 4,
          detectRate: 55,
        },
      ],
    },
    {
      id: 2,
      name: "High Security Compound",
      timeLimit: 75,
      theme: {
        grass: "#172536",
        concrete: "#293548",
        building: "#0f172a",
        buildingTop: "#334155",
      },
      start: { x: 70, y: 560, w: 72, h: 100 },
      exit: { x: 1138, y: 90, w: 76, h: 100 },
      pathways: [
        { x: 60, y: 520, w: 1160, h: 90 },
        { x: 60, y: 100, w: 1160, h: 90 },
        { x: 260, y: 100, w: 90, h: 510 },
        { x: 620, y: 100, w: 90, h: 510 },
        { x: 960, y: 100, w: 90, h: 510 },
      ],
      obstacles: [
        { x: 130, y: 240, w: 100, h: 180 },
        { x: 400, y: 220, w: 150, h: 110 },
        { x: 400, y: 380, w: 150, h: 100 },
        { x: 760, y: 220, w: 140, h: 110 },
        { x: 760, y: 380, w: 140, h: 100 },
      ],
      movingBlockers: [
        { x: 360, y: 525, w: 28, h: 80, minX: 360, maxX: 580, speed: 120, dir: 1 },
        { x: 730, y: 105, w: 28, h: 80, minX: 730, maxX: 930, speed: 140, dir: 1 },
      ],
      drones: [
        {
          waypoints: [
            { x: 305, y: 140 },
            { x: 305, y: 560 },
          ],
          speed: 145,
          coneLength: 185,
          coneAngle: Math.PI / 4,
          detectRate: 75,
        },
        {
          waypoints: [
            { x: 665, y: 560 },
            { x: 665, y: 140 },
          ],
          speed: 155,
          coneLength: 195,
          coneAngle: Math.PI / 4,
          detectRate: 75,
        },
        {
          waypoints: [
            { x: 1005, y: 150 },
            { x: 1005, y: 550 },
            { x: 820, y: 550 },
            { x: 1005, y: 550 },
          ],
          speed: 150,
          coneLength: 190,
          coneAngle: Math.PI / 4.2,
          detectRate: 80,
        },
      ],
    },
  ];

  const game = {
    mode: "menu", // menu | instructions | playing | paused | victory | gameover
    levelIndex: 0,
    score: 0,
    timeLeft: 90,
    detection: 0,
    wasExposed: false,
    everDetectedWarning: false,
    keys: new Set(),
    lastTime: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    player: {
      x: 100,
      y: 360,
      radius: 14,
      speed: 235,
      dirX: 1,
      dirY: 0,
      animTime: 0,
      moving: false,
    },
    drones: [],
    movingBlockers: [],
  };

  function showOverlay(name) {
    Object.values(overlays).forEach((el) => el.classList.add("hidden"));
    if (name && overlays[name]) {
      overlays[name].classList.remove("hidden");
    }
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const winW = window.innerWidth;
    const winH = window.innerHeight;

    canvas.width = Math.floor(winW * dpr);
    canvas.height = Math.floor(winH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scaleX = winW / WORLD_W;
    const scaleY = winH / WORLD_H;
    game.scale = Math.min(scaleX, scaleY);
    game.offsetX = (winW - WORLD_W * game.scale) / 2;
    game.offsetY = (winH - WORLD_H * game.scale) / 2;
  }

  function loadLevel(index) {
    game.levelIndex = index;
    const lvl = LEVELS[index];
    game.timeLeft = lvl.timeLimit;
    game.detection = 0;
    game.wasExposed = false;
    game.everDetectedWarning = false;

    game.player.x = lvl.start.x + lvl.start.w / 2;
    game.player.y = lvl.start.y + lvl.start.h / 2;
    game.player.dirX = 1;
    game.player.dirY = 0;
    game.player.animTime = 0;
    game.player.moving = false;

    game.movingBlockers = lvl.movingBlockers.map((b) => ({ ...b }));
    game.drones = lvl.drones.map((d) => ({
      ...d,
      x: d.waypoints[0].x,
      y: d.waypoints[0].y,
      targetIdx: 1 % d.waypoints.length,
      angle: 0,
      rotorAngle: 0,
      alert: false,
    }));

    updateHUD();
  }

  function startLevel(index) {
    audio.init();
    if (index === 0) game.score = 0;
    loadLevel(index);
    game.mode = "playing";
    showOverlay(null);
    hudEl.classList.remove("hidden");
    audio.startAmbient();
  }

  function updateHUD() {
    const lvl = LEVELS[game.levelIndex];
    hudLevelEl.textContent = `LEVEL ${lvl.id}`;
    hudScoreEl.textContent = Math.floor(game.score);
    hudTimerEl.textContent = Math.ceil(game.timeLeft);
    detectionFillEl.style.width = `${Math.min(100, Math.max(0, game.detection))}%`;
  }

  function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
    if (denom === 0) return false;
    const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;
    return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
  }

  function lineIntersectsRect(x1, y1, x2, y2, r) {
    return (
      segmentsIntersect(x1, y1, x2, y2, r.x, r.y, r.x + r.w, r.y) ||
      segmentsIntersect(x1, y1, x2, y2, r.x + r.w, r.y, r.x + r.w, r.y + r.h) ||
      segmentsIntersect(x1, y1, x2, y2, r.x + r.w, r.y + r.h, r.x, r.y + r.h) ||
      segmentsIntersect(x1, y1, x2, y2, r.x, r.y + r.h, r.x, r.y)
    );
  }

  function isPlayerInCone(drone, obstacles) {
    const dx = game.player.x - drone.x;
    const dy = game.player.y - drone.y;
    const dist = Math.hypot(dx, dy);
    if (dist > drone.coneLength + game.player.radius) return false;

    const angleToPlayer = Math.atan2(dy, dx);
    let diff = angleToPlayer - drone.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    if (Math.abs(diff) > drone.coneAngle / 2) return false;

    for (const obs of obstacles) {
      if (lineIntersectsRect(drone.x, drone.y, game.player.x, game.player.y, obs)) {
        return false;
      }
    }
    return true;
  }

  function update(dt, now) {
    if (game.mode !== "playing") return;

    const lvl = LEVELS[game.levelIndex];

    // Timer
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      triggerGameOver("TIME EXPIRED", "You ran out of time before reaching the exit.");
      return;
    }

    // Moving blockers
    for (const b of game.movingBlockers) {
      b.x += b.speed * b.dir * dt;
      if (b.x >= b.maxX) {
        b.x = b.maxX;
        b.dir = -1;
      } else if (b.x <= b.minX) {
        b.x = b.minX;
        b.dir = 1;
      }
    }

    // Player movement
    let dx = 0;
    let dy = 0;
    if (game.keys.has("arrowleft") || game.keys.has("a")) dx -= 1;
    if (game.keys.has("arrowright") || game.keys.has("d")) dx += 1;
    if (game.keys.has("arrowup") || game.keys.has("w")) dy -= 1;
    if (game.keys.has("arrowdown") || game.keys.has("s")) dy += 1;

    game.player.moving = dx !== 0 || dy !== 0;
    if (game.player.moving) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      game.player.dirX = dx;
      game.player.dirY = dy;
      game.player.animTime += dt * 10;
      game.score += dt * 12;
    }

    const allSolids = [...lvl.obstacles, ...game.movingBlockers];

    // Move X
    const nextX = Math.max(
      FENCE_PAD + game.player.radius,
      Math.min(WORLD_W - FENCE_PAD - game.player.radius, game.player.x + dx * game.player.speed * dt)
    );
    let blockedX = false;
    for (const s of allSolids) {
      if (circleRectCollide(nextX, game.player.y, game.player.radius, s.x, s.y, s.w, s.h)) {
        blockedX = true;
        break;
      }
    }
    if (!blockedX) game.player.x = nextX;

    // Move Y
    const nextY = Math.max(
      FENCE_PAD + game.player.radius,
      Math.min(WORLD_H - FENCE_PAD - game.player.radius, game.player.y + dy * game.player.speed * dt)
    );
    let blockedY = false;
    for (const s of allSolids) {
      if (circleRectCollide(game.player.x, nextY, game.player.radius, s.x, s.y, s.w, s.h)) {
        blockedY = true;
        break;
      }
    }
    if (!blockedY) game.player.y = nextY;

    // Drones patrol & detection
    let exposed = false;
    let maxRate = 0;

    for (const d of game.drones) {
      d.rotorAngle += dt * 18;
      const target = d.waypoints[d.targetIdx];
      const vx = target.x - d.x;
      const vy = target.y - d.y;
      const dist = Math.hypot(vx, vy);

      if (dist < 4) {
        d.targetIdx = (d.targetIdx + 1) % d.waypoints.length;
      } else {
        const nx = vx / dist;
        const ny = vy / dist;
        d.x += nx * d.speed * dt;
        d.y += ny * d.speed * dt;
        d.angle = Math.atan2(ny, nx);
      }

      d.alert = isPlayerInCone(d, lvl.obstacles);
      if (d.alert) {
        exposed = true;
        maxRate = Math.max(maxRate, d.detectRate);
      }
    }

    if (exposed) {
      game.detection = Math.min(100, game.detection + maxRate * dt);
      game.everDetectedWarning = true;
      audio.playWarning(now);
      if (game.detection >= 100) {
        triggerGameOver("DETECTED!", "A surveillance drone locked onto your position.");
        return;
      }
    } else {
      game.detection = Math.max(0, game.detection - 35 * dt);
    }
    game.wasExposed = exposed;

    // Check Exit Zone
    const ex = lvl.exit;
    if (
      game.player.x >= ex.x &&
      game.player.x <= ex.x + ex.w &&
      game.player.y >= ex.y &&
      game.player.y <= ex.y + ex.h
    ) {
      triggerVictory();
      return;
    }

    updateHUD();
  }

  function triggerVictory() {
    game.mode = "victory";
    audio.stopAmbient();
    audio.playVictory();

    const timeBonus = Math.floor(game.timeLeft * 10);
    const stealthBonus = game.everDetectedWarning ? 0 : 250;
    game.score += 300 + timeBonus + stealthBonus;
    updateHUD();

    const isLast = game.levelIndex >= LEVELS.length - 1;
    victoryTitleEl.textContent = isLast ? "ALL LEVELS CLEARED!" : `LEVEL ${LEVELS[game.levelIndex].id} CLEARED!`;
    victoryScoreEl.textContent = `Score: ${Math.floor(game.score)} (Stealth Bonus: +${stealthBonus})`;
    btnNextLevel.classList.toggle("hidden", isLast);
    showOverlay("victory");
  }

  function triggerGameOver(title, reason) {
    game.mode = "gameover";
    audio.stopAmbient();
    audio.playGameOver();
    updateHUD();

    gameoverTitleEl.textContent = title;
    gameoverReasonEl.textContent = reason;
    gameoverScoreEl.textContent = `Score: ${Math.floor(game.score)}`;
    showOverlay("gameover");
  }

  function drawWorld() {
    const lvl = LEVELS[game.levelIndex];

    ctx.save();
    ctx.translate(game.offsetX, game.offsetY);
    ctx.scale(game.scale, game.scale);

    // Grass background
    ctx.fillStyle = lvl.theme.grass;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Concrete pathways
    ctx.fillStyle = lvl.theme.concrete;
    for (const p of lvl.pathways) {
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }

    // Perimeter security fence
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 4;
    ctx.strokeRect(FENCE_PAD, FENCE_PAD, WORLD_W - FENCE_PAD * 2, WORLD_H - FENCE_PAD * 2);

    // Start Zone
    ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
    ctx.fillRect(lvl.start.x, lvl.start.y, lvl.start.w, lvl.start.h);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.strokeRect(lvl.start.x, lvl.start.y, lvl.start.w, lvl.start.h);
    ctx.fillStyle = "#bae6fd";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillText("START", lvl.start.x + 16, lvl.start.y + 20);

    // Exit Zone
    const distToExit = Math.hypot(
      game.player.x - (lvl.exit.x + lvl.exit.w / 2),
      game.player.y - (lvl.exit.y + lvl.exit.h / 2)
    );
    const nearExit = distToExit < 220;
    ctx.fillStyle = nearExit ? "rgba(74, 222, 128, 0.32)" : "rgba(34, 197, 94, 0.18)";
    ctx.fillRect(lvl.exit.x, lvl.exit.y, lvl.exit.w, lvl.exit.h);
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = nearExit ? 3 : 2;
    ctx.strokeRect(lvl.exit.x, lvl.exit.y, lvl.exit.w, lvl.exit.h);
    ctx.fillStyle = "#bbf7d0";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillText("EXIT", lvl.exit.x + 22, lvl.exit.y + 22);

    // Buildings / Static Obstacles
    for (const o of lvl.obstacles) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
      ctx.fillStyle = lvl.theme.building;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = lvl.theme.buildingTop;
      ctx.fillRect(o.x + 6, o.y + 6, o.w - 12, o.h - 12);
    }

    // Moving Blockers
    for (const b of game.movingBlockers) {
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // Player
    drawPlayer();

    // Drones & Detection Cones
    for (const d of game.drones) {
      drawDrone(d);
    }

    ctx.restore();
  }

  function drawPlayer() {
    const p = game.player;
    const bob = p.moving ? Math.sin(p.animTime) * 2.5 : 0;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Shadow
    ctx.beginPath();
    ctx.ellipse(0, 8, p.radius * 0.9, p.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fill();

    // Body
    ctx.translate(0, bob);
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#e0f2fe";
    ctx.stroke();

    // Facing visor
    const angle = Math.atan2(p.dirY, p.dirX);
    ctx.rotate(angle);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(4, -5, 8, 10);

    ctx.restore();
  }

  function drawDrone(d) {
    // Detection Cone
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, d.coneLength, -d.coneAngle / 2, d.coneAngle / 2);
    ctx.closePath();
    ctx.fillStyle = d.alert ? "rgba(239, 68, 68, 0.34)" : "rgba(250, 204, 21, 0.18)";
    ctx.fill();
    ctx.strokeStyle = d.alert ? "rgba(248, 113, 113, 0.7)" : "rgba(250, 204, 21, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Drone Shadow
    ctx.beginPath();
    ctx.ellipse(d.x + 6, d.y + 18, 14, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fill();

    // Drone Body & Rotors
    ctx.save();
    ctx.translate(d.x, d.y);

    const rotorOffsets = [
      [-12, -12],
      [12, -12],
      [-12, 12],
      [12, 12],
    ];
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    for (const [rx, ry] of rotorOffsets) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(d.rotorAngle);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.restore();
    }

    // Core
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = d.alert ? "#ef4444" : "#1e293b";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = d.alert ? "#fecaca" : "#38bdf8";
    ctx.stroke();

    // Warning symbol
    if (d.alert) {
      ctx.fillStyle = "#fef08a";
      ctx.font = "800 16px system-ui, sans-serif";
      ctx.fillText("!", -3, -18);
    }

    ctx.restore();
  }

  function render() {
    ctx.fillStyle = "#070b14";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawWorld();
  }

  function gameLoop(timestamp) {
    if (!game.lastTime) game.lastTime = timestamp;
    const dt = Math.min((timestamp - game.lastTime) / 1000, 0.1);
    game.lastTime = timestamp;

    update(dt, timestamp / 1000);
    render();
    requestAnimationFrame(gameLoop);
  }

  // Event Listeners
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    game.keys.add(key);

    if ((key === "p" || key === "escape") && (game.mode === "playing" || game.mode === "paused")) {
      togglePause();
    }
  });
  window.addEventListener("keyup", (e) => {
    game.keys.delete(e.key.toLowerCase());
  });

  function togglePause() {
    if (game.mode === "playing") {
      game.mode = "paused";
      showOverlay("pause");
    } else if (game.mode === "paused") {
      game.mode = "playing";
      showOverlay(null);
    }
  }

  // Button Bindings
  document.getElementById("btn-play").addEventListener("click", () => startLevel(0));
  document.getElementById("btn-instructions").addEventListener("click", () => {
    game.mode = "instructions";
    showOverlay("instructions");
  });
  document.getElementById("btn-back").addEventListener("click", () => {
    game.mode = "menu";
    showOverlay("menu");
  });

  btnPause.addEventListener("click", togglePause);
  btnMute.addEventListener("click", () => {
    audio.init();
    audio.toggleMute();
  });

  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-restart-pause").addEventListener("click", () => startLevel(game.levelIndex));
  document.getElementById("btn-menu-pause").addEventListener("click", () => {
    game.mode = "menu";
    hudEl.classList.add("hidden");
    showOverlay("menu");
  });

  btnNextLevel.addEventListener("click", () => startLevel(game.levelIndex + 1));
  document.getElementById("btn-restart-victory").addEventListener("click", () => startLevel(0));
  document.getElementById("btn-menu-victory").addEventListener("click", () => {
    game.mode = "menu";
    hudEl.classList.add("hidden");
    showOverlay("menu");
  });

  document.getElementById("btn-restart-gameover").addEventListener("click", () => startLevel(game.levelIndex));
  document.getElementById("btn-menu-gameover").addEventListener("click", () => {
    game.mode = "menu";
    hudEl.classList.add("hidden");
    showOverlay("menu");
  });

  // Init
  resizeCanvas();
  loadLevel(0);
  requestAnimationFrame(gameLoop);
})();
