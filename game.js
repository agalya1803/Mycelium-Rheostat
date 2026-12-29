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

      this.bindEvents();
      this.resize();
      this.buildNetwork();
      this.seedAmbientSpores();
      this.updateHUD();
      this.startLoop();
    }

    bindEvents() {
      window.addEventListener("resize", () => {
        this.resize();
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

      // Subtle bioluminescent ambient glow around center
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.48,
        10,
        this.width * 0.5,
        this.height * 0.48,
        Math.max(this.width, this.height) * 0.55
      );
      grad.addColorStop(0, "rgba(94, 234, 181, 0.08)");
      grad.addColorStop(0.55, "rgba(18, 42, 34, 0.04)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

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
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return;
    window.myceliumRheostat = new MyceliumRheostat(canvas);
  });
})();
