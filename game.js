/**
 * Mycelium Rheostat — Game Initialization & Main Canvas Environment
 */

(() => {
  "use strict";

  const GAME_STATE = {
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
  };

  class MyceliumRheostat {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");

      // UI references
      this.ui = {
        mainMenu: document.getElementById("main-menu"),
        pauseOverlay: document.getElementById("pause-overlay"),
        hud: document.getElementById("hud"),
        rheostatBar: document.getElementById("rheostat-bar"),
        howPanel: document.getElementById("how-panel"),
        btnStart: document.getElementById("btn-start"),
        btnHow: document.getElementById("btn-how"),
        btnPause: document.getElementById("btn-pause"),
        btnMenu: document.getElementById("btn-menu"),
        btnResume: document.getElementById("btn-resume"),
        btnQuit: document.getElementById("btn-quit"),
        slider: document.getElementById("rheostat-slider"),
        readout: document.getElementById("rheostat-readout"),
        hudCurrent: document.getElementById("hud-current"),
        hudResistance: document.getElementById("hud-resistance"),
        hudStability: document.getElementById("hud-stability"),
      };

      // Viewport metrics
      this.width = 0;
      this.height = 0;
      this.dpr = 1;

      // Simulation state
      this.state = GAME_STATE.MENU;
      this.time = 0;
      this.lastTimestamp = 0;
      this.rafId = null;

      // Core game parameters
      this.resistance = 50; // Ohms (10 - 100)
      this.voltage = 1200; // mV source
      this.current = this.voltage / this.resistance; // mA
      this.stability = 100;

      // Pointer tracking for subtle interactive glow
      this.pointer = { x: -999, y: -999, active: false };

      // Living mycelium network
      this.nodes = [];
      this.edges = [];
      this.pulses = [];
      this.spores = [];

      // Subterranean fungal grove scenery
      this.stalactites = [];
      this.roots = [];
      this.mushrooms = [];
      this.midHills = [];
      this.foreHills = [];
      this.mistBands = [];

      this.bindEvents();
      this.resize();
      this.buildGrove();
      this.buildNetwork();
      this.seedAmbientSpores();
      this.updateHUD();
      this.startLoop();
    }

    bindEvents() {
      window.addEventListener("resize", () => {
        this.resize();
        this.buildGrove();
        this.buildNetwork();
      });

      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        this.pointer.active = true;
      });

      this.canvas.addEventListener("pointerleave", () => {
        this.pointer.active = false;
      });

      this.ui.btnStart.addEventListener("click", () => this.startGame());
      this.ui.btnHow.addEventListener("click", () => {
        this.ui.howPanel.classList.toggle("hidden");
      });
      this.ui.btnPause.addEventListener("click", () => this.togglePause());
      this.ui.btnResume.addEventListener("click", () => this.togglePause());
      this.ui.btnMenu.addEventListener("click", () => this.returnToMenu());
      this.ui.btnQuit.addEventListener("click", () => this.returnToMenu());

      this.ui.slider.addEventListener("input", (e) => {
        this.setResistance(Number(e.target.value));
      });

      window.addEventListener("keydown", (e) => {
        if (this.state === GAME_STATE.PLAYING) {
          if (e.key === "ArrowLeft") {
            this.setResistance(this.resistance - 2);
          } else if (e.key === "ArrowRight") {
            this.setResistance(this.resistance + 2);
          } else if (e.key.toLowerCase() === "p" || e.key === "Escape") {
            this.togglePause();
          }
        } else if (this.state === GAME_STATE.PAUSED) {
          if (e.key.toLowerCase() === "p" || e.key === "Escape") {
            this.togglePause();
          }
        }
      });
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    setResistance(value) {
      this.resistance = Math.max(10, Math.min(100, Math.round(value)));
      this.ui.slider.value = String(this.resistance);
      this.ui.readout.innerHTML = `${this.resistance} &Omega;`;
      this.current = this.voltage / this.resistance;
      this.updateHUD();
    }

    startGame() {
      this.state = GAME_STATE.PLAYING;
      this.stability = 100;
      this.setResistance(50);
      this.ui.mainMenu.classList.add("hidden");
      this.ui.pauseOverlay.classList.add("hidden");
      this.ui.hud.classList.remove("hidden");
      this.ui.rheostatBar.classList.remove("hidden");
    }

    togglePause() {
      if (this.state === GAME_STATE.PLAYING) {
        this.state = GAME_STATE.PAUSED;
        this.ui.pauseOverlay.classList.remove("hidden");
      } else if (this.state === GAME_STATE.PAUSED) {
        this.state = GAME_STATE.PLAYING;
        this.ui.pauseOverlay.classList.add("hidden");
      }
    }

    returnToMenu() {
      this.state = GAME_STATE.MENU;
      this.ui.hud.classList.add("hidden");
      this.ui.rheostatBar.classList.add("hidden");
      this.ui.pauseOverlay.classList.add("hidden");
      this.ui.mainMenu.classList.remove("hidden");
    }

    buildGrove() {
      const w = this.width;
      const h = this.height;

      // Upper cavern stalactites
      this.stalactites = [];
      const stalCount = Math.max(10, Math.floor(w / 95));
      for (let i = 0; i <= stalCount; i++) {
        const x = (i / stalCount) * w + (Math.random() - 0.5) * 40;
        const baseW = 45 + Math.random() * 85;
        const drop = 42 + Math.random() * Math.min(130, h * 0.19);
        this.stalactites.push({ x, baseW, drop });
      }

      // Hanging subterranean root tendrils
      this.roots = [];
      const rootCount = Math.max(7, Math.floor(w / 140));
      for (let i = 0; i < rootCount; i++) {
        const x = Math.random() * w;
        const len = 70 + Math.random() * Math.min(170, h * 0.25);
        const sway = (Math.random() - 0.5) * 46;
        const hasBulb = Math.random() > 0.35;
        this.roots.push({
          x,
          len,
          sway,
          width: 1.4 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          hasBulb,
          hue: Math.random() > 0.3 ? "94, 234, 181" : "245, 185, 97",
        });
      }

      // Midground & foreground rolling soil hills
      this.midHills = this.createHillPoints(w, h * 0.84, 34, 9);
      this.foreHills = this.createHillPoints(w, h * 0.91, 24, 11);

      // Soft bioluminescent mist bands
      this.mistBands = [];
      for (let i = 0; i < 4; i++) {
        this.mistBands.push({
          x: Math.random() * w,
          y: h * (0.64 + i * 0.08),
          rx: w * (0.28 + Math.random() * 0.18),
          ry: 38 + Math.random() * 42,
          speed: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 7),
          alpha: 0.035 + Math.random() * 0.03,
        });
      }

      // Glowing mushrooms clustered along the grove floor
      this.mushrooms = [];
      const mushCount = Math.max(12, Math.min(26, Math.floor(w / 62)));
      const palettes = [
        { cap: "#2cd9a2", glow: "94, 234, 181", gill: "#b6ffe4" },
        { cap: "#22a8a1", glow: "72, 214, 206", gill: "#b8f7f3" },
        { cap: "#e2a24b", glow: "245, 185, 97", gill: "#ffe7be" },
      ];

      for (let i = 0; i < mushCount; i++) {
        const layer = i < mushCount * 0.48 ? "mid" : "fore";
        const x = 28 + Math.random() * (w - 56);
        const groundY =
          layer === "mid"
            ? this.sampleHillY(this.midHills, x)
            : this.sampleHillY(this.foreHills, x);

        const scale = layer === "mid" ? 0.55 + Math.random() * 0.4 : 0.8 + Math.random() * 0.65;
        const palette = palettes[Math.floor(Math.random() * palettes.length)];
        const spotCount = 2 + Math.floor(Math.random() * 4);
        const spots = [];
        for (let s = 0; s < spotCount; s++) {
          spots.push({
            ox: (Math.random() - 0.5) * 1.15,
            oy: -0.18 - Math.random() * 0.52,
            r: 0.08 + Math.random() * 0.09,
          });
        }

        this.mushrooms.push({
          x,
          y: groundY + 6,
          stemH: (34 + Math.random() * 38) * scale,
          stemW: (5 + Math.random() * 5) * scale,
          capW: (26 + Math.random() * 26) * scale,
          capH: (16 + Math.random() * 14) * scale,
          lean: (Math.random() - 0.5) * 18 * scale,
          phase: Math.random() * Math.PI * 2,
          palette,
          layer,
          spots,
        });
      }

      this.mushrooms.sort((a, b) => (a.layer === b.layer ? a.y - b.y : a.layer === "mid" ? -1 : 1));
    }

    createHillPoints(width, baseY, amplitude, segments) {
      const pts = [];
      for (let i = 0; i <= segments; i++) {
        const x = (i / segments) * width;
        const y = baseY + Math.sin(i * 1.35 + Math.random() * 0.9) * amplitude;
        pts.push({ x, y });
      }
      return pts;
    }

    sampleHillY(points, x) {
      if (!points.length) return this.height * 0.9;
      for (let i = 0; i < points.length - 1; i++) {
        const p1 = points[i];
        const p2 = points[i + 1];
        if (x >= p1.x && x <= p2.x) {
          const t = (x - p1.x) / (p2.x - p1.x || 1);
          return p1.y + (p2.y - p1.y) * t;
        }
      }
      return points[points.length - 1].y;
    }

    buildNetwork() {
      this.nodes = [];
      this.edges = [];
      this.pulses = [];

      const count = Math.max(16, Math.min(34, Math.floor((this.width * this.height) / 36000)));
      const marginX = Math.max(50, this.width * 0.08);
      const marginY = Math.max(70, this.height * 0.12);

      // Deterministic-feeling spread with organic jitter
      for (let i = 0; i < count; i++) {
        const isCore = i === 0;
        const x = isCore
          ? this.width * 0.5
          : marginX + Math.random() * (this.width - marginX * 2);
        const y = isCore
          ? this.height * 0.48
          : marginY + Math.random() * (this.height - marginY * 2);

        this.nodes.push({
          id: i,
          x,
          y,
          radius: isCore ? 9 : 3.5 + Math.random() * 4,
          phase: Math.random() * Math.PI * 2,
          isCore,
          charge: isCore ? 1 : 0.3 + Math.random() * 0.4,
        });
      }

      // Connect each node to its nearest neighbors to form organic hyphae
      const maxDist = Math.min(this.width, this.height) * 0.34;
      const seen = new Set();

      for (let i = 0; i < this.nodes.length; i++) {
        const a = this.nodes[i];
        const neighbors = this.nodes
          .filter((b) => b.id !== a.id)
          .map((b) => ({ node: b, dist: Math.hypot(b.x - a.x, b.y - a.y) }))
          .sort((p, q) => p.dist - q.dist)
          .slice(0, 3);

        for (const { node: b, dist } of neighbors) {
          if (dist > maxDist && !a.isCore) continue;
          const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
          if (seen.has(key)) continue;
          seen.add(key);

          // Control point for a gentle organic curve
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const nx = -(b.y - a.y) / (dist || 1);
          const ny = (b.x - a.x) / (dist || 1);
          const bend = (Math.random() - 0.5) * dist * 0.28;

          this.edges.push({
            a,
            b,
            cx: mx + nx * bend,
            cy: my + ny * bend,
            thickness: 1 + Math.random() * 1.4,
          });
        }
      }

      // Spawn initial bio-current pulses
      const pulseCount = Math.max(12, Math.floor(this.edges.length * 0.65));
      for (let i = 0; i < pulseCount; i++) {
        const edge = this.edges[i % this.edges.length];
        if (!edge) break;
        this.pulses.push({
          edge,
          t: Math.random(),
          speed: 0.12 + Math.random() * 0.22,
          dir: Math.random() > 0.5 ? 1 : -1,
          size: 2 + Math.random() * 2,
        });
      }
    }

    seedAmbientSpores() {
      this.spores = [];
      for (let i = 0; i < 42; i++) {
        this.spores.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 10,
          vy: -4 - Math.random() * 10,
          radius: 0.8 + Math.random() * 1.8,
          alpha: 0.15 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    startLoop() {
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        const dt = Math.min((now - this.lastTimestamp) / 1000, 0.05);
        this.lastTimestamp = now;

        this.update(dt);
        this.render();

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    update(dt) {
      if (this.state === GAME_STATE.PAUSED) return;

      this.time += dt;

      // Flow speed scales with current (inversely with resistance)
      const flowFactor = this.state === GAME_STATE.PLAYING ? this.current / 24 : 0.75;

      for (const pulse of this.pulses) {
        pulse.t += pulse.dir * pulse.speed * flowFactor * dt;
        if (pulse.t > 1) {
          pulse.t = 0;
          pulse.edge = this.edges[Math.floor(Math.random() * this.edges.length)];
        } else if (pulse.t < 0) {
          pulse.t = 1;
          pulse.edge = this.edges[Math.floor(Math.random() * this.edges.length)];
        }
      }

      for (const band of this.mistBands) {
        band.x += band.speed * dt;
        if (band.x - band.rx > this.width) band.x = -band.rx;
        if (band.x + band.rx < 0) band.x = this.width + band.rx;
      }

      for (const spore of this.spores) {
        spore.x += spore.vx * dt;
        spore.y += spore.vy * dt;
        if (spore.y < -10) {
          spore.y = this.height + 10;
          spore.x = Math.random() * this.width;
        }
        if (spore.x < -10) spore.x = this.width + 10;
        if (spore.x > this.width + 10) spore.x = -10;
      }

      if (this.state === GAME_STATE.PLAYING) {
        // Gentle stability drift when current is outside the sweet spot (18 - 32 mA)
        const targetDelta =
          this.current > 36 || this.current < 16 ? -6 * dt : 4 * dt;
        this.stability = Math.max(0, Math.min(100, this.stability + targetDelta));
        this.updateHUD();
      }
    }

    updateHUD() {
      this.ui.hudCurrent.textContent = `${this.current.toFixed(1)} mA`;
      this.ui.hudResistance.innerHTML = `${this.resistance} &Omega;`;
      this.ui.hudStability.textContent = `${Math.round(this.stability)}%`;

      if (this.current > 36) {
        this.ui.hudCurrent.style.color = "#f06e6e";
      } else if (this.current < 16) {
        this.ui.hudCurrent.style.color = "#f5b961";
      } else {
        this.ui.hudCurrent.style.color = "#5eeab5";
      }
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Deep subterranean cavern backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
      bgGrad.addColorStop(0, "#040807");
      bgGrad.addColorStop(0.42, "#0a1613");
      bgGrad.addColorStop(0.78, "#0d1f1a");
      bgGrad.addColorStop(1, "#050b09");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Soft bioluminescent cavern light shafts
      this.drawCavernGlow(ctx);

      // Distant hanging roots & cavern stalactites
      this.drawHangingRoots(ctx);
      this.drawStalactites(ctx);

      // Midground soil hill and mid-layer glowing mushrooms
      this.drawHill(ctx, this.midHills, "#091411", "rgba(94, 234, 181, 0.08)");
      this.drawMushrooms(ctx, "mid");

      // Drifting underground mist
      this.drawMist(ctx);

      // Draw hyphae edges
      ctx.lineCap = "round";
      for (const edge of this.edges) {
        ctx.beginPath();
        ctx.moveTo(edge.a.x, edge.a.y);
        ctx.quadraticCurveTo(edge.cx, edge.cy, edge.b.x, edge.b.y);
        ctx.strokeStyle = "rgba(94, 234, 181, 0.16)";
        ctx.lineWidth = edge.thickness;
        ctx.stroke();
      }

      // Draw traveling bio-current pulses
      const isOverload = this.state === GAME_STATE.PLAYING && this.current > 36;
      const pulseColor = isOverload ? "240, 110, 110" : "94, 234, 181";

      for (const p of this.pulses) {
        const { a, b, cx, cy } = p.edge;
        const u = 1 - p.t;
        const x = u * u * a.x + 2 * u * p.t * cx + p.t * p.t * b.x;
        const y = u * u * a.y + 2 * u * p.t * cy + p.t * p.t * b.y;

        ctx.beginPath();
        ctx.arc(x, y, p.size * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${pulseColor}, 0.18)`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${pulseColor}, 0.92)`;
        ctx.fill();
      }

      // Draw mycelium nodes
      for (const node of this.nodes) {
        const breathe = Math.sin(this.time * 1.8 + node.phase) * 0.2 + 1;
        const distToPointer = this.pointer.active
          ? Math.hypot(node.x - this.pointer.x, node.y - this.pointer.y)
          : Infinity;
        const hoverBoost = distToPointer < 110 ? 1 + (1 - distToPointer / 110) * 0.6 : 1;
        const r = node.radius * breathe * hoverBoost;

        // Outer halo
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 3.1, 0, Math.PI * 2);
        ctx.fillStyle = node.isCore
          ? "rgba(245, 185, 97, 0.18)"
          : `rgba(${pulseColor}, ${0.09 * hoverBoost})`;
        ctx.fill();

        // Core body
        ctx.beginPath();
        ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
        ctx.fillStyle = node.isCore ? "#f5b961" : "#6ef2c0";
        ctx.fill();
      }

      // Foreground soil hill & glowing mushrooms
      this.drawHill(ctx, this.foreHills, "#050c0a", "rgba(94, 234, 181, 0.14)");
      this.drawMushrooms(ctx, "fore");

      // Draw floating ambient spores
      for (const spore of this.spores) {
        const twinkle = 0.6 + 0.4 * Math.sin(this.time * 1.4 + spore.phase);
        ctx.beginPath();
        ctx.arc(spore.x, spore.y, spore.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(180, 250, 224, ${spore.alpha * twinkle})`;
        ctx.fill();
      }

      // Subtle pointer glow
      if (this.pointer.active) {
        const pg = ctx.createRadialGradient(
          this.pointer.x,
          this.pointer.y,
          2,
          this.pointer.x,
          this.pointer.y,
          90
        );
        pg.addColorStop(0, "rgba(94, 234, 181, 0.14)");
        pg.addColorStop(1, "rgba(94, 234, 181, 0)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(this.pointer.x, this.pointer.y, 90, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft dark cavern vignette for depth
      const vig = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        Math.min(this.width, this.height) * 0.28,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.72
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(2, 5, 4, 0.62)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    drawCavernGlow(ctx) {
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.46,
        12,
        this.width * 0.5,
        this.height * 0.46,
        Math.max(this.width, this.height) * 0.56
      );
      grad.addColorStop(0, "rgba(94, 234, 181, 0.11)");
      grad.addColorStop(0.5, "rgba(20, 56, 46, 0.06)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle diagonal ambient light shafts from upper crevices
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const startX = this.width * (0.2 + i * 0.3);
        const beamGrad = ctx.createLinearGradient(startX, 0, startX + 90, this.height * 0.8);
        beamGrad.addColorStop(0, "rgba(94, 234, 181, 0.045)");
        beamGrad.addColorStop(1, "rgba(94, 234, 181, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(startX - 40, 0);
        ctx.lineTo(startX + 45, 0);
        ctx.lineTo(startX + 185, this.height * 0.88);
        ctx.lineTo(startX - 20, this.height * 0.88);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    drawStalactites(ctx) {
      ctx.fillStyle = "#040807";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(this.width, 0);
      ctx.lineTo(this.width, 28);
      for (let i = this.stalactites.length - 1; i >= 0; i--) {
        const s = this.stalactites[i];
        ctx.lineTo(s.x + s.baseW * 0.5, 14);
        ctx.lineTo(s.x, s.drop);
        ctx.lineTo(s.x - s.baseW * 0.5, 14);
      }
      ctx.lineTo(0, 28);
      ctx.closePath();
      ctx.fill();
    }

    drawHangingRoots(ctx) {
      for (const r of this.roots) {
        const sway = Math.sin(this.time * 0.65 + r.phase) * 8;
        const tipX = r.x + r.sway + sway;
        const tipY = r.len;

        ctx.beginPath();
        ctx.moveTo(r.x, 0);
        ctx.quadraticCurveTo(r.x + r.sway * 0.45, r.len * 0.55, tipX, tipY);
        ctx.strokeStyle = "rgba(42, 74, 62, 0.55)";
        ctx.lineWidth = r.width;
        ctx.stroke();

        if (r.hasBulb) {
          const pulse = 0.7 + 0.3 * Math.sin(this.time * 1.6 + r.phase);
          const bg = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 16);
          bg.addColorStop(0, `rgba(${r.hue}, ${0.55 * pulse})`);
          bg.addColorStop(1, `rgba(${r.hue}, 0)`);
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 16, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(${r.hue}, 0.9)`;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawHill(ctx, points, fillColor, rimColor) {
      if (points.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(0, this.height);
      ctx.lineTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const mx = (prev.x + curr.x) * 0.5;
        const my = (prev.y + curr.y) * 0.5;
        ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.lineTo(this.width, this.height);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      // Subtle bioluminescent moss rim
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const mx = (prev.x + curr.x) * 0.5;
        const my = (prev.y + curr.y) * 0.5;
        ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
      }
      ctx.lineTo(last.x, last.y);
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    drawMist(ctx) {
      for (const band of this.mistBands) {
        const grad = ctx.createRadialGradient(band.x, band.y, 4, band.x, band.y, band.rx);
        grad.addColorStop(0, `rgba(94, 234, 181, ${band.alpha})`);
        grad.addColorStop(1, "rgba(94, 234, 181, 0)");
        ctx.save();
        ctx.translate(band.x, band.y);
        ctx.scale(1, band.ry / band.rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, band.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawMushrooms(ctx, layer) {
      for (const m of this.mushrooms) {
        if (m.layer !== layer) continue;

        const breathe = 0.8 + 0.2 * Math.sin(this.time * 1.4 + m.phase);
        const capX = m.x + m.lean;
        const capY = m.y - m.stemH;

        // Soft halo behind the glowing cap
        const glowRadius = m.capW * 1.9;
        const halo = ctx.createRadialGradient(capX, capY - m.capH * 0.15, 2, capX, capY, glowRadius);
        halo.addColorStop(0, `rgba(${m.palette.glow}, ${(layer === "fore" ? 0.26 : 0.16) * breathe})`);
        halo.addColorStop(1, `rgba(${m.palette.glow}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(capX, capY, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // Stem
        ctx.beginPath();
        ctx.moveTo(m.x - m.stemW * 0.65, m.y + 4);
        ctx.quadraticCurveTo(m.x + m.lean * 0.35 - m.stemW * 0.35, m.y - m.stemH * 0.5, capX - m.stemW * 0.35, capY);
        ctx.lineTo(capX + m.stemW * 0.35, capY);
        ctx.quadraticCurveTo(m.x + m.lean * 0.35 + m.stemW * 0.35, m.y - m.stemH * 0.5, m.x + m.stemW * 0.65, m.y + 4);
        ctx.closePath();
        ctx.fillStyle = layer === "fore" ? "#1d332d" : "#142621";
        ctx.fill();

        // Glowing underside gills
        ctx.beginPath();
        ctx.ellipse(capX, capY + 1, m.capW * 0.5, m.capH * 0.24, 0, 0, Math.PI * 2);
        ctx.fillStyle = m.palette.gill;
        ctx.globalAlpha = 0.55 * breathe;
        ctx.fill();
        ctx.globalAlpha = 1;

        // Mushroom cap
        ctx.beginPath();
        ctx.moveTo(capX - m.capW * 0.55, capY + 2);
        ctx.bezierCurveTo(
          capX - m.capW * 0.45,
          capY - m.capH * 1.15,
          capX + m.capW * 0.45,
          capY - m.capH * 1.15,
          capX + m.capW * 0.55,
          capY + 2
        );
        ctx.quadraticCurveTo(capX, capY + m.capH * 0.14, capX - m.capW * 0.55, capY + 2);
        ctx.closePath();
        ctx.fillStyle = m.palette.cap;
        ctx.fill();

        // Bioluminescent cap spots
        ctx.fillStyle = `rgba(235, 255, 248, ${0.55 * breathe})`;
        for (const s of m.spots) {
          ctx.beginPath();
          ctx.arc(
            capX + s.ox * m.capW * 0.38,
            capY + s.oy * m.capH,
            Math.max(1.2, s.r * m.capW * 0.45),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return;
    window.myceliumRheostat = new MyceliumRheostat(canvas);
  });
})();
