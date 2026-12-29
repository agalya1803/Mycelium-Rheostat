(() => {
  "use strict";

  // Game States
  const GameState = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
  };

  // DOM References
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const hud = document.getElementById("hud");
  const hintBar = document.getElementById("hint-bar");
  const statusDot = document.getElementById("status-dot");

  const metricResistance = document.getElementById("metric-resistance");
  const metricCurrent = document.getElementById("metric-current");
  const metricNodes = document.getElementById("metric-nodes");

  const btnStart = document.getElementById("btn-start");
  const btnPause = document.getElementById("btn-pause");
  const btnReset = document.getElementById("btn-reset");
  const btnMenu = document.getElementById("btn-menu");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseMenu = document.getElementById("btn-pause-menu");

  // Runtime state
  const game = {
    state: GameState.MENU,
    width: 0,
    height: 0,
    dpr: 1,
    time: 0,
    lastFrame: 0,
    rafId: null,

    // Rheostat parameters (Ohms: 10..100)
    voltage: 50,
    resistance: 50,
    minResistance: 10,
    maxResistance: 100,
    targetResistance: 50,
    isDraggingDial: false,

    // Network entities
    nodes: [],
    edges: [],
    spores: [],
    pulses: [],
    dial: { x: 0, y: 0, radius: 58 },

    // Input tracking
    keys: new Set(),
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function resizeCanvas() {
    game.dpr = Math.min(window.devicePixelRatio || 1, 2);
    game.width = window.innerWidth;
    game.height = window.innerHeight;

    canvas.width = Math.floor(game.width * game.dpr);
    canvas.height = Math.floor(game.height * game.dpr);
    canvas.style.width = `${game.width}px`;
    canvas.style.height = `${game.height}px`;

    ctx.setTransform(game.dpr, 0, 0, game.dpr, 0, 0);
    layoutNetwork();
  }

  function layoutNetwork() {
    const cx = game.width * 0.5;
    const cy = game.height * 0.5;
    const spanX = Math.min(game.width * 0.36, 360);
    const spanY = Math.min(game.height * 0.28, 220);

    game.dial = {
      x: cx,
      y: cy,
      radius: clamp(Math.min(game.width, game.height) * 0.085, 44, 62),
    };

    const nodeTemplates = [
      { id: 0, x: cx, y: cy, radius: 14, targetCurrent: 0, isCore: true, label: "HUB" },
      { id: 1, x: cx - spanX, y: cy - spanY * 0.38, radius: 16, targetCurrent: 0.72, label: "N1" },
      { id: 2, x: cx - spanX * 0.52, y: cy - spanY * 0.92, radius: 14, targetCurrent: 0.55, label: "N2" },
      { id: 3, x: cx + spanX * 0.54, y: cy - spanY * 0.85, radius: 15, targetCurrent: 0.88, label: "N3" },
      { id: 4, x: cx + spanX, y: cy - spanY * 0.22, radius: 16, targetCurrent: 1.05, label: "N4" },
      { id: 5, x: cx + spanX * 0.74, y: cy + spanY * 0.74, radius: 15, targetCurrent: 0.65, label: "N5" },
      { id: 6, x: cx - spanX * 0.14, y: cy + spanY * 0.92, radius: 14, targetCurrent: 0.95, label: "N6" },
      { id: 7, x: cx - spanX * 0.82, y: cy + spanY * 0.64, radius: 15, targetCurrent: 0.8, label: "N7" },
    ];

    // Preserve previous activation charge when resizing
    const prevById = new Map(game.nodes.map((n) => [n.id, n]));
    game.nodes = nodeTemplates.map((tpl) => {
      const prev = prevById.get(tpl.id);
      return {
        ...tpl,
        energy: prev ? prev.energy : 0,
        active: prev ? prev.active : false,
        pulsePhase: prev ? prev.pulsePhase : Math.random() * Math.PI * 2,
      };
    });

    game.edges = [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [0, 5],
      [0, 6],
      [0, 7],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 1],
    ].map(([a, b], idx) => ({
      from: a,
      to: b,
      curveOffset: (idx % 2 === 0 ? 1 : -1) * (18 + (idx % 3) * 10),
    }));
  }

  function initSpores() {
    game.spores = Array.from({ length: 46 }, () => ({
      x: Math.random() * game.width,
      y: Math.random() * game.height,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 10 - 3,
      size: 1 + Math.random() * 2.2,
      alpha: 0.14 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function resetSimulation() {
    game.resistance = 50;
    game.targetResistance = 50;
    game.pulses = [];
    for (const node of game.nodes) {
      node.energy = node.isCore ? 1 : 0;
      node.active = Boolean(node.isCore);
    }
    updateHud();
  }

  function setState(nextState) {
    game.state = nextState;

    const inMenu = nextState === GameState.MENU;
    const inPaused = nextState === GameState.PAUSED;
    const inPlay = nextState === GameState.PLAYING;

    menuOverlay.classList.toggle("hidden", !inMenu);
    pauseOverlay.classList.toggle("hidden", !inPaused);
    hud.classList.toggle("hidden", inMenu);
    hintBar.classList.toggle("hidden", !inPlay);

    statusDot.classList.toggle("paused", inPaused);
    btnPause.textContent = inPaused ? "Resume" : "Pause";
    updateHud();
  }

  function getCurrent() {
    return game.voltage / game.resistance;
  }

  function updateHud() {
    const current = getCurrent();
    const peripheral = game.nodes.filter((n) => !n.isCore);
    const awakened = peripheral.filter((n) => n.active).length;

    metricResistance.textContent = `${Math.round(game.resistance)} Ω`;
    metricCurrent.textContent = `${current.toFixed(2)} A`;
    metricNodes.textContent = `${awakened} / ${peripheral.length}`;
  }

  function spawnPulse(edge) {
    game.pulses.push({
      edge,
      t: 0,
      speed: 0.35 + getCurrent() * 0.25,
      reverse: Math.random() > 0.5 && edge.from !== 0,
    });
  }

  function update(dt) {
    game.time += dt;

    // Ambient floating spores always drift gently
    for (const s of game.spores) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < -10) s.x = game.width + 10;
      if (s.x > game.width + 10) s.x = -10;
      if (s.y < -10) s.y = game.height + 10;
      if (s.y > game.height + 10) s.y = -10;
    }

    if (game.state === GameState.PAUSED) {
      return;
    }

    // Keyboard rheostat tuning in PLAYING state
    if (game.state === GameState.PLAYING) {
      const rate = 42;
      if (game.keys.has("ArrowLeft") || game.keys.has("KeyA")) {
        game.targetResistance -= rate * dt;
      }
      if (game.keys.has("ArrowRight") || game.keys.has("KeyD")) {
        game.targetResistance += rate * dt;
      }
      game.targetResistance = clamp(
        game.targetResistance,
        game.minResistance,
        game.maxResistance
      );
      game.resistance += (game.targetResistance - game.resistance) * Math.min(1, dt * 12);
    } else if (game.state === GameState.MENU) {
      // Gentle breathing preview on title screen
      game.resistance = 50 + Math.sin(game.time * 0.7) * 20;
    }

    const current = getCurrent();

    // Update node activation based on current matching tolerance
    for (const node of game.nodes) {
      node.pulsePhase += dt * (1.6 + current * 1.4);
      if (node.isCore) {
        node.energy = 1;
        node.active = true;
        continue;
      }

      const diff = Math.abs(current - node.targetCurrent);
      const inBand = diff < 0.28;
      const chargeSpeed = inBand ? 1.8 : -0.9;
      node.energy = clamp(node.energy + chargeSpeed * dt, 0.12, 1);
      node.active = node.energy > 0.75;
    }

    // Spawn and advance bio-electric signal pulses
    if (game.pulses.length < 18 && Math.random() < dt * (2.5 + current * 2)) {
      const edge = game.edges[Math.floor(Math.random() * game.edges.length)];
      if (edge) spawnPulse(edge);
    }

    for (let i = game.pulses.length - 1; i >= 0; i--) {
      const p = game.pulses[i];
      p.t += p.speed * dt;
      if (p.t >= 1) {
        game.pulses.splice(i, 1);
      }
    }

    if (game.state === GameState.PLAYING) {
      updateHud();
    }
  }

  function getEdgeControlPoint(a, b, offset) {
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    return { x: mx + nx * offset, y: my + ny * offset };
  }

  function pointOnQuadratic(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y,
    };
  }

  function drawBackground() {
    const grad = ctx.createRadialGradient(
      game.width * 0.5,
      game.height * 0.5,
      40,
      game.width * 0.5,
      game.height * 0.5,
      Math.max(game.width, game.height) * 0.7
    );
    grad.addColorStop(0, "#112018");
    grad.addColorStop(0.55, "#09100c");
    grad.addColorStop(1, "#050806");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, game.width, game.height);

    // Subtle organic grid lines
    ctx.save();
    ctx.strokeStyle = "rgba(94, 234, 212, 0.035)";
    ctx.lineWidth = 1;
    const step = 64;
    for (let x = 0; x < game.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, game.height);
      ctx.stroke();
    }
    for (let y = 0; y < game.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(game.width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpores() {
    for (const s of game.spores) {
      const shimmer = 0.65 + 0.35 * Math.sin(game.time * 1.8 + s.phase);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(94, 234, 212, ${s.alpha * shimmer})`;
      ctx.fill();
    }
  }

  function drawEdges() {
    const current = getCurrent();
    for (const edge of game.edges) {
      const a = game.nodes[edge.from];
      const b = game.nodes[edge.to];
      if (!a || !b) continue;

      const cp = getEdgeControlPoint(a, b, edge.curveOffset);
      const glow = Math.min(1, (a.energy + b.energy) * 0.5) * (0.28 + current * 0.14);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cp.x, cp.y, b.x, b.y);
      ctx.strokeStyle = `rgba(45, 212, 191, ${clamp(glow, 0.12, 0.72)})`;
      ctx.lineWidth = a.active && b.active ? 2.4 : 1.5;
      ctx.stroke();
    }

    // Signal pulses traveling along hyphae
    for (const p of game.pulses) {
      const a = game.nodes[p.edge.from];
      const b = game.nodes[p.edge.to];
      if (!a || !b) continue;

      const cp = getEdgeControlPoint(a, b, p.edge.curveOffset);
      const t = p.reverse ? 1 - p.t : p.t;
      const pt = pointOnQuadratic(a, cp, b, t);

      const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 9);
      g.addColorStop(0, "rgba(187, 247, 208, 0.95)");
      g.addColorStop(0.45, "rgba(45, 212, 191, 0.5)");
      g.addColorStop(1, "rgba(45, 212, 191, 0)");

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawNodes() {
    for (const node of game.nodes) {
      if (node.isCore) continue;

      const pulse = 1 + Math.sin(node.pulsePhase) * 0.08;
      const r = node.radius * pulse;

      // Outer halo
      const halo = ctx.createRadialGradient(node.x, node.y, r * 0.2, node.x, node.y, r * 2.4);
      if (node.active) {
        halo.addColorStop(0, "rgba(74, 222, 128, 0.55)");
        halo.addColorStop(1, "rgba(74, 222, 128, 0)");
      } else {
        halo.addColorStop(0, "rgba(45, 212, 191, 0.22)");
        halo.addColorStop(1, "rgba(45, 212, 191, 0)");
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(node.x, node.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Node core
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.fillStyle = node.active ? "#133322" : "#0e1915";
      ctx.fill();
      ctx.lineWidth = node.active ? 2.5 : 1.5;
      ctx.strokeStyle = node.active ? "#4ade80" : "rgba(94, 234, 212, 0.48)";
      ctx.stroke();

      // Energy ring inside node
      ctx.beginPath();
      ctx.arc(
        node.x,
        node.y,
        r - 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * node.energy
      );
      ctx.strokeStyle = node.active ? "#86efac" : "#2dd4bf";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Target current label
      if (game.state !== GameState.MENU) {
        ctx.font = '600 10px "Cascadia Code", ui-monospace, monospace';
        ctx.textAlign = "center";
        ctx.fillStyle = node.active ? "#bbf7d0" : "rgba(152, 181, 166, 0.85)";
        ctx.fillText(`${node.targetCurrent.toFixed(2)}A`, node.x, node.y + r + 15);
      }
    }
  }

  function drawRheostatDial() {
    const { x, y, radius } = game.dial;
    const norm = (game.resistance - game.minResistance) / (game.maxResistance - game.minResistance);
    const startAngle = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    const knobAngle = startAngle + norm * sweep;

    // Outer glow
    const glow = ctx.createRadialGradient(x, y, radius * 0.4, x, y, radius * 1.9);
    glow.addColorStop(0, "rgba(45, 212, 191, 0.22)");
    glow.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Base disc
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#0d1612";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = game.isDraggingDial
      ? "#4ade80"
      : "rgba(94, 234, 212, 0.42)";
    ctx.stroke();

    // Track arc
    ctx.beginPath();
    ctx.arc(x, y, radius - 10, startAngle, startAngle + sweep);
    ctx.strokeStyle = "rgba(152, 181, 166, 0.22)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.stroke();

    // Active arc
    ctx.beginPath();
    ctx.arc(x, y, radius - 10, startAngle, knobAngle);
    const arcGrad = ctx.createLinearGradient(x - radius, y, x + radius, y);
    arcGrad.addColorStop(0, "#4ade80");
    arcGrad.addColorStop(1, "#2dd4bf");
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.stroke();

    // Indicator needle dot
    const ix = x + Math.cos(knobAngle) * (radius - 10);
    const iy = y + Math.sin(knobAngle) * (radius - 10);
    ctx.beginPath();
    ctx.arc(ix, iy, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#e7f6ef";
    ctx.fill();

    // Center readout
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 18px "Cascadia Code", ui-monospace, monospace';
    ctx.fillStyle = "#e7f6ef";
    ctx.fillText(`${Math.round(game.resistance)}Ω`, x, y - 4);

    ctx.font = '500 10px "Cascadia Code", ui-monospace, monospace';
    ctx.fillStyle = "rgba(152, 181, 166, 0.9)";
    ctx.fillText("RHEOSTAT", x, y + 14);
  }

  function render() {
    drawBackground();
    drawSpores();
    drawEdges();
    drawNodes();
    drawRheostatDial();
  }

  function loop(timestamp) {
    if (!game.lastFrame) game.lastFrame = timestamp;
    const dt = Math.min((timestamp - game.lastFrame) / 1000, 0.05);
    game.lastFrame = timestamp;

    update(dt);
    render();
    game.rafId = requestAnimationFrame(loop);
  }

  // Dial pointer interaction
  function setResistanceFromPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const dx = x - game.dial.x;
    const dy = y - game.dial.y;

    let angle = Math.atan2(dy, dx);
    if (angle < 0) angle += Math.PI * 2;

    const startAngle = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;

    let delta = angle - startAngle;
    if (delta < 0) delta += Math.PI * 2;
    if (delta > sweep) {
      delta = delta - sweep < (Math.PI * 2 - sweep) / 2 ? sweep : 0;
    }

    const norm = clamp(delta / sweep, 0, 1);
    game.targetResistance =
      game.minResistance + norm * (game.maxResistance - game.minResistance);
  }

  function isOverDial(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const dist = Math.hypot(x - game.dial.x, y - game.dial.y);
    return dist <= game.dial.radius + 14;
  }

  // Event listeners
  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);

    btnStart.addEventListener("click", () => {
      resetSimulation();
      setState(GameState.PLAYING);
    });

    btnPause.addEventListener("click", () => {
      if (game.state === GameState.PLAYING) setState(GameState.PAUSED);
      else if (game.state === GameState.PAUSED) setState(GameState.PLAYING);
    });

    btnResume.addEventListener("click", () => setState(GameState.PLAYING));
    btnReset.addEventListener("click", resetSimulation);

    btnMenu.addEventListener("click", () => setState(GameState.MENU));
    btnPauseMenu.addEventListener("click", () => setState(GameState.MENU));

    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyP" && game.state !== GameState.MENU) {
        setState(game.state === GameState.PLAYING ? GameState.PAUSED : GameState.PLAYING);
      } else if (e.code === "KeyR" && game.state === GameState.PLAYING) {
        resetSimulation();
      } else if (e.code === "Escape" && game.state === GameState.PLAYING) {
        setState(GameState.PAUSED);
      }
      game.keys.add(e.code);
    });

    window.addEventListener("keyup", (e) => {
      game.keys.delete(e.code);
    });

    canvas.addEventListener("pointerdown", (e) => {
      if (game.state !== GameState.PLAYING) return;
      if (isOverDial(e.clientX, e.clientY)) {
        game.isDraggingDial = true;
        canvas.setPointerCapture(e.pointerId);
        setResistanceFromPointer(e.clientX, e.clientY);
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (game.state !== GameState.PLAYING) {
        canvas.style.cursor = "default";
        return;
      }

      if (game.isDraggingDial) {
        canvas.style.cursor = "grabbing";
        setResistanceFromPointer(e.clientX, e.clientY);
      } else {
        canvas.style.cursor = isOverDial(e.clientX, e.clientY) ? "grab" : "default";
      }
    });

    const stopDrag = () => {
      game.isDraggingDial = false;
      canvas.style.cursor = "default";
    };
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    canvas.addEventListener(
      "wheel",
      (e) => {
        if (game.state !== GameState.PLAYING) return;
        e.preventDefault();
        const step = Math.sign(e.deltaY) * 4;
        game.targetResistance = clamp(
          game.targetResistance + step,
          game.minResistance,
          game.maxResistance
        );
      },
      { passive: false }
    );
  }

  function init() {
    resizeCanvas();
    initSpores();
    resetSimulation();
    bindEvents();
    setState(GameState.MENU);
    game.rafId = requestAnimationFrame(loop);
  }

  init();
})();
