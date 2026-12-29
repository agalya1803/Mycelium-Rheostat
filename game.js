/**
 * Mycelium Rheostat — Game Initialization & Main Canvas Environment
 */

(() => {
  "use strict";

  const GAME_STATE = {
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAME_OVER: "game_over",
  };

  class MyceliumRheostat {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");

      // UI references
      this.ui = {
        mainMenu: document.getElementById("main-menu"),
        pauseOverlay: document.getElementById("pause-overlay"),
        levelCompleteOverlay: document.getElementById("level-complete-overlay"),
        lcTitle: document.getElementById("lc-title"),
        lcMessage: document.getElementById("lc-message"),
        lcScore: document.getElementById("lc-score"),
        lcStability: document.getElementById("lc-stability"),
        btnNextLevel: document.getElementById("btn-next-level"),
        btnLcReplay: document.getElementById("btn-lc-replay"),
        btnLcMenu: document.getElementById("btn-lc-menu"),
        gameOverOverlay: document.getElementById("game-over-overlay"),
        goLevel: document.getElementById("go-level"),
        goScore: document.getElementById("go-score"),
        btnRetry: document.getElementById("btn-retry"),
        btnGoMenu: document.getElementById("btn-go-menu"),
        hud: document.getElementById("hud"),
        rheostatBar: document.getElementById("rheostat-bar"),
        howPanel: document.getElementById("how-panel"),
        btnStart: document.getElementById("btn-start"),
        btnHow: document.getElementById("btn-how"),
        btnPause: document.getElementById("btn-pause"),
        btnRestart: document.getElementById("btn-restart"),
        btnMenu: document.getElementById("btn-menu"),
        btnResume: document.getElementById("btn-resume"),
        btnQuit: document.getElementById("btn-quit"),
        slider: document.getElementById("rheostat-slider"),
        readout: document.getElementById("rheostat-readout"),
        hudLevel: document.getElementById("hud-level"),
        hudScore: document.getElementById("hud-score"),
        hudCurrent: document.getElementById("hud-current"),
        hudResistance: document.getElementById("hud-resistance"),
        hudStability: document.getElementById("hud-stability"),
        hudRhythm: document.getElementById("hud-rhythm"),
        hudWarning: document.getElementById("hud-warning"),
        statusPill: document.getElementById("rheostat-status"),
        statusText: document.getElementById("rheostat-status-text"),
        barrierChips: [
          document.getElementById("ind-b0"),
          document.getElementById("ind-b1"),
          document.getElementById("ind-b2"),
        ],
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
      this.level = 1;
      this.score = 0;
      this.resistance = 50; // Ohms (10 - 100)
      this.voltage = 1200; // mV source
      this.current = this.voltage / this.resistance; // mA
      this.stability = 100;

      // Pointer tracking for subtle interactive glow & rheostat coil selection/dragging
      this.pointer = { x: -999, y: -999, active: false, draggingArray: null, hoveredArray: null };
      this.selectedArrayId = null;

      // Held keyboard keys for smooth continuous rheostat control
      this.keys = new Set();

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

      // Core gameplay structures
      this.conveyor = { y: 0, left: 0, right: 0, height: 42, beltOffset: 0, speed: 30, carriers: [] };
      this.rheostatArrays = [];
      this.barriers = [];
      this.deadEnds = [];

      // Level 1 tutorial objectives
      this.objectives = {
        cleanPasses: 0,
        targetPasses: 3,
        phasesMatched: 0,
        targetPhases: 2,
        level1Done: false,
      };

      // Collision effects & feedback
      this.collisionSparks = [];
      this.collisionTexts = [];
      this.screenShake = 0;
      // Rhythm-based gameplay system (also drives automatic barrier color cycling)
      this.rhythmPhases = [
        { label: "CYAN PHASE", short: "CYAN", targetOhm: 30, color: "#48d6ce", rgb: "72, 214, 206" },
        { label: "AMBER PHASE", short: "AMBER", targetOhm: 55, color: "#f5b961", rgb: "245, 185, 97" },
        { label: "RED PHASE", short: "RED", targetOhm: 80, color: "#f06e6e", rgb: "240, 110, 110" },
      ];
      this.rhythm = {
        phaseIndex: 0,
        phaseTimer: 0,
        phaseDuration: 6.0,
        beatTimer: 0,
        beatInterval: 0.75,
        beatPulse: 0,
        syncTime: 0,
        streak: 0,
        feedbackText: "",
        feedbackColor: "#5eeab5",
        feedbackAlpha: 0,
      };

      this.bindEvents();
      this.resize();
      this.buildGrove();
      this.buildSystems();
      this.buildNetwork();
      this.seedAmbientSpores();
      this.updateHUD();
      this.startLoop();
    }

    bindEvents() {
      window.addEventListener("resize", () => {
        this.resize();
        this.buildGrove();
        this.buildSystems();
        this.buildNetwork();
      });

      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        this.pointer.active = true;

        if (this.pointer.draggingArray && this.state === GAME_STATE.PLAYING) {
          this.updateCoilFromPointer(this.pointer.draggingArray, this.pointer.x);
        } else if (this.state === GAME_STATE.PLAYING) {
          this.pointer.hoveredArray = this.hitTestRheostatArray(this.pointer.x, this.pointer.y);
          this.canvas.style.cursor = this.pointer.hoveredArray ? "ew-resize" : "crosshair";
        } else {
          this.pointer.hoveredArray = null;
          this.canvas.style.cursor = "crosshair";
        }
      });

      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.state !== GAME_STATE.PLAYING) return;
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hit = this.hitTestRheostatArray(px, py);
        if (hit) {
          this.selectedArrayId = hit.id;
          this.pointer.draggingArray = hit;
          this.updateCoilFromPointer(hit, px);
          this.canvas.setPointerCapture(e.pointerId);
        } else {
          this.selectedArrayId = null;
        }
      });

      this.canvas.addEventListener(
        "wheel",
        (e) => {
          if (this.state !== GAME_STATE.PLAYING) return;
          const rect = this.canvas.getBoundingClientRect();
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          const hit =
            this.hitTestRheostatArray(px, py) ||
            this.rheostatArrays.find((a) => a.id === this.selectedArrayId);
          if (!hit) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 3 : -3;
          hit.resistance = Math.max(10, Math.min(100, (hit.resistance ?? this.resistance) + delta));
          this.selectedArrayId = hit.id;
          this.recalcNetworkResistance();
        },
        { passive: false }
      );

      this.canvas.addEventListener("pointerup", () => {
        this.pointer.draggingArray = null;
      });

      this.canvas.addEventListener("pointerleave", () => {
        this.pointer.active = false;
        this.pointer.hoveredArray = null;
        this.pointer.draggingArray = null;
      });

      this.ui.btnStart.addEventListener("click", () => this.startGame());
      this.ui.btnHow.addEventListener("click", () => {
        this.ui.howPanel.classList.toggle("hidden");
      });
      this.ui.btnPause.addEventListener("click", () => this.togglePause());
      if (this.ui.btnRestart) {
        this.ui.btnRestart.addEventListener("click", () => this.startGame());
      }
      this.ui.btnResume.addEventListener("click", () => this.togglePause());
      this.ui.btnMenu.addEventListener("click", () => this.returnToMenu());
      this.ui.btnQuit.addEventListener("click", () => this.returnToMenu());
      if (this.ui.btnNextLevel) {
        this.ui.btnNextLevel.addEventListener("click", () => this.startLevel2());
      }
      if (this.ui.btnLcReplay) {
        this.ui.btnLcReplay.addEventListener("click", () => this.startGame());
      }
      if (this.ui.btnLcMenu) {
        this.ui.btnLcMenu.addEventListener("click", () => this.returnToMenu());
      }
      if (this.ui.btnRetry) {
        this.ui.btnRetry.addEventListener("click", () => this.startGame());
      }
      if (this.ui.btnGoMenu) {
        this.ui.btnGoMenu.addEventListener("click", () => this.returnToMenu());
      }

      this.ui.slider.addEventListener("input", (e) => {
        this.setResistance(Number(e.target.value));
      });

      window.addEventListener("keydown", (e) => {
        const key = e.key.toLowerCase();
        if (this.state === GAME_STATE.PLAYING) {
          if (["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) {
            e.preventDefault();
          }
          if (key === "p" || key === "escape") {
            if (!e.repeat) this.togglePause();
            return;
          }
          if (key === "r" && !e.repeat) {
            this.startGame();
            return;
          }
          this.keys.add(key);
        } else if (this.state === GAME_STATE.PAUSED) {
          if ((key === "p" || key === "escape") && !e.repeat) {
            this.togglePause();
          }
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.key.toLowerCase());
      });

      window.addEventListener("blur", () => {
        this.keys.clear();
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
      const clamped = Math.max(10, Math.min(100, Math.round(value)));
      for (const arr of this.rheostatArrays) {
        arr.resistance = clamped;
      }
      this.resistance = clamped;
      this.ui.slider.value = String(this.resistance);
      this.ui.readout.innerHTML = `${this.resistance} &Omega;`;
      this.current = this.voltage / this.resistance;
      this.updateHUD();
    }

    setResistanceSmooth(value) {
      const clamped = Math.max(10, Math.min(100, value));
      for (const arr of this.rheostatArrays) {
        arr.resistance = clamped;
      }
      this.resistance = clamped;
      const rounded = Math.round(clamped);
      this.ui.slider.value = String(rounded);
      this.ui.readout.innerHTML = `${rounded} &Omega;`;
      this.current = this.voltage / this.resistance;
      this.updateHUD();
    }

    hitTestRheostatArray(px, py) {
      for (const arr of this.rheostatArrays) {
        const left = arr.x - arr.width / 2 - 6;
        const right = arr.x + arr.width / 2 + 6;
        const top = arr.y - 6;
        const bottom = arr.y + arr.height + 6;
        if (px >= left && px <= right && py >= top && py <= bottom) {
          return arr;
        }
      }
      return null;
    }

    updateCoilFromPointer(arr, px) {
      const padX = 10;
      const startX = arr.x - arr.width / 2 + padX;
      const innerW = arr.width - padX * 2;
      const ratio = Math.max(0, Math.min(1, (px - startX) / innerW));
      arr.resistance = Math.round(10 + ratio * 90);
      this.recalcNetworkResistance();
    }

    recalcNetworkResistance() {
      if (!this.rheostatArrays.length) return;
      const total = this.rheostatArrays.reduce((sum, arr) => sum + arr.resistance, 0);
      this.resistance = Math.round(total / this.rheostatArrays.length);
      this.ui.slider.value = String(this.resistance);
      this.ui.readout.innerHTML = `${this.resistance} &Omega;`;
      this.current = this.voltage / this.resistance;
      this.updateHUD();
    }

    startGame() {
      this.state = GAME_STATE.PLAYING;
      this.level = 1;
      this.score = 0;
      this.stability = 100;
      this.selectedArrayId = null;
      this.pointer.draggingArray = null;
      this.pointer.hoveredArray = null;
      this.keys.clear();
      this.collisionSparks = [];
      this.collisionTexts = [];
      this.screenShake = 0;
      this.objectives = {
        cleanPasses: 0,
        targetPasses: 3,
        phasesMatched: 0,
        targetPhases: 2,
        level1Done: false,
      };
      this.rhythm.phaseIndex = 0;
      this.rhythm.phaseTimer = 0;
      this.rhythm.beatTimer = 0;
      this.rhythm.beatPulse = 0;
      this.rhythm.syncTime = 0;
      this.rhythm.streak = 0;
      this.rhythm.feedbackText = "";
      this.rhythm.feedbackAlpha = 0;
      this.buildSystems();
      this.setResistance(50);
      this.ui.mainMenu.classList.add("hidden");
      this.ui.pauseOverlay.classList.add("hidden");
      if (this.ui.levelCompleteOverlay) this.ui.levelCompleteOverlay.classList.add("hidden");
      if (this.ui.gameOverOverlay) this.ui.gameOverOverlay.classList.add("hidden");
      this.ui.hud.classList.remove("hidden");
      this.ui.rheostatBar.classList.remove("hidden");
    }

    startLevel2() {
      this.level = 2;
      this.objectives.level1Done = true;
      this.rhythm.phaseTimer = 0;
      this.rhythm.syncTime = 0;
      this.state = GAME_STATE.PLAYING;

      // Add an extra bio-charge carrier on Level 2+ for higher throughput
      if (this.conveyor.carriers.length < 7) {
        this.conveyor.carriers.push({
          t: 0.12,
          color: "#f5b961",
          size: 9,
          phase: Math.random() * Math.PI * 2,
          cooldown: 0,
        });
      }

      if (this.ui.levelCompleteOverlay) this.ui.levelCompleteOverlay.classList.add("hidden");
      this.updateHUD();
    }

    completeLevel1() {
      this.objectives.level1Done = true;
      this.state = GAME_STATE.LEVEL_COMPLETE;
      if (this.ui.lcScore) this.ui.lcScore.textContent = `Score: ${Math.floor(this.score)}`;
      if (this.ui.lcStability) this.ui.lcStability.textContent = `Stability: ${Math.round(this.stability)}%`;
      if (this.ui.levelCompleteOverlay) this.ui.levelCompleteOverlay.classList.remove("hidden");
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

    triggerGameOver() {
      this.state = GAME_STATE.GAME_OVER;
      if (this.ui.goLevel) this.ui.goLevel.textContent = `Level: ${this.level}`;
      if (this.ui.goScore) this.ui.goScore.textContent = `Score: ${Math.floor(this.score)}`;
      if (this.ui.gameOverOverlay) this.ui.gameOverOverlay.classList.remove("hidden");
    }

    returnToMenu() {
      this.state = GAME_STATE.MENU;
      this.ui.hud.classList.add("hidden");
      this.ui.rheostatBar.classList.add("hidden");
      this.ui.pauseOverlay.classList.add("hidden");
      this.ui.mainMenu.classList.remove("hidden");
      if (this.ui.levelCompleteOverlay) this.ui.levelCompleteOverlay.classList.add("hidden");
      if (this.ui.gameOverOverlay) this.ui.gameOverOverlay.classList.add("hidden");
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

    buildSystems() {
      const w = this.width;
      const h = this.height;
      const cy = Math.round(h * 0.56);
      const left = Math.max(48, Math.round(w * 0.08));
      const right = Math.min(w - 48, Math.round(w * 0.92));
      const span = right - left;

      // 1. Main Conveyor System
      const carriers = [];
      const carrierCount = Math.max(4, Math.floor(span / 160));
      const carrierColors = ["#5eeab5", "#f5b961", "#48d6ce", "#5eeab5"];
      for (let i = 0; i < carrierCount; i++) {
        carriers.push({
          t: i / carrierCount,
          color: carrierColors[i % carrierColors.length],
          size: 8 + (i % 2) * 2,
          phase: Math.random() * Math.PI * 2,
          cooldown: 0,
        });
      }

      this.conveyor = {
        y: cy,
        left,
        right,
        height: 40,
        beltOffset: 0,
        carriers,
      };

      // 2. Hyphae-Network Rheostat Arrays (anchored along the conveyor)
      this.rheostatArrays = [];
      const arrayFractions = [0.22, 0.5, 0.78];
      arrayFractions.forEach((frac, idx) => {
        const ax = left + span * frac;
        this.rheostatArrays.push({
          id: idx,
          x: ax,
          y: cy - 92,
          width: 78,
          height: 54,
          coils: 6,
          resistance: this.resistance,
          label: `R-${idx + 1}`,
          phase: idx * 1.1,
        });
      });

      // 3. Color-Coded Barrier Objects (positioned along the conveyor)
      const barrierSpecs = [
        { frac: 0.36, color: "#48d6ce", rgb: "72, 214, 206", targetOhm: 30, label: "30 Ω" },
        { frac: 0.64, color: "#f5b961", rgb: "245, 185, 97", targetOhm: 55, label: "55 Ω" },
        { frac: 0.88, color: "#f06e6e", rgb: "240, 110, 110", targetOhm: 80, label: "80 Ω" },
      ];
      this.barriers = barrierSpecs.map((spec, idx) => ({
        id: idx,
        x: left + span * spec.frac,
        y: cy,
        color: spec.color,
        rgb: spec.rgb,
        targetOhm: spec.targetOhm,
        label: spec.label,
        open: false,
        openAmount: 0,
      }));

      // 4. Dormant Spore Dead-End Objects (branching spurs off the conveyor)
      const deadEndSpecs = [
        { frac: 0.14, dir: 1, len: 74, pattern: "pendulum" },
        { frac: 0.5, dir: 1, len: 86, pattern: "bob" },
        { frac: 0.82, dir: 1, len: 68, pattern: "orbit" },
      ];
      this.deadEnds = deadEndSpecs.map((spec, idx) => {
        const sx = left + span * spec.frac;
        const ex = sx + (idx % 2 === 0 ? -36 : 36);
        const ey = cy + 20 + spec.len;
        return {
          id: idx,
          pattern: spec.pattern,
          baseStartX: sx,
          baseEndX: ex,
          baseEndY: ey,
          startX: sx,
          startY: cy + 20,
          endX: ex,
          endY: ey,
          radius: 17 + (idx % 2) * 3,
          phase: idx * 1.7,
        };
      });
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
      if (this.state === GAME_STATE.PAUSED || this.state === GAME_STATE.GAME_OVER || this.state === GAME_STATE.LEVEL_COMPLETE) return;

      this.time += dt;

      // Smooth continuous keyboard rheostat adjustment
      if (this.state === GAME_STATE.PLAYING && this.keys.size > 0) {
        const dec = this.keys.has("arrowleft") || this.keys.has("a");
        const inc = this.keys.has("arrowright") || this.keys.has("d");
        const dir = (inc ? 1 : 0) - (dec ? 1 : 0);
        if (dir !== 0) {
          const rate = this.keys.has("shift") ? 18 : 52; // Ohms per second
          const selected = this.rheostatArrays.find((a) => a.id === this.selectedArrayId);
          if (selected) {
            selected.resistance = Math.max(
              10,
              Math.min(100, (selected.resistance ?? this.resistance) + dir * rate * dt)
            );
            this.recalcNetworkResistance();
          } else {
            const next = Math.max(10, Math.min(100, this.resistance + dir * rate * dt));
            this.setResistanceSmooth(next);
          }
        }
      }

      // Rhythm phase & beat clock (beginner-friendly on Level 1, speeds up with level)
      if (this.state === GAME_STATE.PLAYING) {
        const r = this.rhythm;
        const phase = this.rhythmPhases[r.phaseIndex];
        r.phaseDuration = this.level === 1 ? 8.0 : Math.max(3.2, 4.5 - (this.level - 2) * 0.25);
        r.beatInterval = this.level === 1 ? 0.9 : Math.max(0.42, 0.6 - (this.level - 2) * 0.03);
        r.phaseTimer += dt;
        r.beatTimer += dt;
        r.beatPulse = Math.max(0, r.beatPulse - dt * 3.2);
        r.feedbackAlpha = Math.max(0, r.feedbackAlpha - dt * 0.9);

        if (r.beatTimer >= r.beatInterval) {
          r.beatTimer -= r.beatInterval;
          r.beatPulse = 1;
        }

        const tolerance = this.level === 1 ? 16 : 12;
        const inPhase = Math.abs(this.resistance - phase.targetOhm) <= tolerance;
        if (inPhase) {
          r.syncTime += dt;
        }

        if (r.phaseTimer >= r.phaseDuration) {
          const accuracy = r.syncTime / r.phaseDuration;
          if (accuracy >= 0.55) {
            r.streak += 1;
            const mult = Math.min(4, 1 + Math.floor(r.streak / 2));
            const bonus = 120 * mult;
            this.score += bonus;
            this.stability = Math.min(100, this.stability + 8);
            if (this.level === 1 && !this.objectives.level1Done) {
              this.objectives.phasesMatched = Math.min(
                this.objectives.targetPhases,
                this.objectives.phasesMatched + 1
              );
              this.checkLevel1Complete();
            }
            r.feedbackText = `PERFECT! +${bonus} (${mult}x)`;
            r.feedbackColor = "#5eeab5";
          } else if (accuracy >= 0.28) {
            const bonus = 50;
            this.score += bonus;
            if (this.level === 1 && !this.objectives.level1Done) {
              this.objectives.phasesMatched = Math.min(
                this.objectives.targetPhases,
                this.objectives.phasesMatched + 1
              );
              this.checkLevel1Complete();
            }
            r.feedbackText = `GOOD +${bonus}`;
            r.feedbackColor = "#f5b961";
          } else {
            r.streak = 0;
            this.stability = Math.max(0, this.stability - 8);
            r.feedbackText = "MISS — TUNE FASTER";
            r.feedbackColor = "#f06e6e";
          }
          r.feedbackAlpha = 1;
          r.phaseTimer = 0;
          r.syncTime = 0;
          r.phaseIndex = (r.phaseIndex + 1) % this.rhythmPhases.length;
        }
      }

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

      // Animate main conveyor belt and carriers (speed directly modulated by resistance)
      const normRes = (this.resistance - 10) / 90; // 0 (fast) -> 1 (slow)
      const baseSpeed = this.state === GAME_STATE.PLAYING ? 140 - normRes * 115 : 46;
      // Level 2+ introduces rhythmic conveyor surge modulation
      const surge =
        this.state === GAME_STATE.PLAYING && this.level >= 2
          ? Math.sin(this.time * (1.2 + Math.min(1.4, (this.level - 2) * 0.2))) *
            (18 + Math.min(20, (this.level - 2) * 5))
          : 0;
      const targetSpeed = Math.max(18, baseSpeed + surge);
      this.conveyor.speed += (targetSpeed - (this.conveyor.speed ?? targetSpeed)) * Math.min(1, dt * 8);
      const speedPx = this.conveyor.speed;
      const span = Math.max(1, this.conveyor.right - this.conveyor.left);

      this.conveyor.beltOffset = (this.conveyor.beltOffset + speedPx * dt) % 28;
      for (const carrier of this.conveyor.carriers) {
        carrier.t += (speedPx / span) * dt;
        if (carrier.t > 1) carrier.t -= 1;
        carrier.cooldown = Math.max(0, (carrier.cooldown ?? 0) - dt);

        // Collision detection against conveyor barriers during play
        if (this.state === GAME_STATE.PLAYING && carrier.cooldown <= 0) {
          const cx = this.conveyor.left + 18 + carrier.t * Math.max(1, span - 36);
          for (const barrier of this.barriers) {
            if (Math.abs(cx - barrier.x) < carrier.size + 4) {
              carrier.cooldown = 0.55;
              if (!barrier.open) {
                this.handleBarrierCollision(barrier, cx, this.conveyor.y);
              } else {
                this.score += 15;
                if (this.level === 1 && !this.objectives.level1Done) {
                  this.objectives.cleanPasses = Math.min(
                    this.objectives.targetPasses,
                    this.objectives.cleanPasses + 1
                  );
                  this.checkLevel1Complete();
                }
                this.spawnCollisionText("+15", "#5eeab5", barrier.x, this.conveyor.y - 34);
              }
              break;
            }
          }
        }
        // Dormant spore dead-end contact check when network is overloaded
        if (this.state === GAME_STATE.PLAYING && this.current > 36 && carrier.cooldown <= 0) {
          const cx = this.conveyor.left + 18 + carrier.t * Math.max(1, span - 36);
          for (const de of this.deadEnds) {
            if (Math.abs(cx - de.startX) < carrier.size + 12) {
              carrier.cooldown = 0.7;
              this.stability = Math.max(0, this.stability - 4);
              this.score = Math.max(0, this.score - 15);
              this.screenShake = Math.max(this.screenShake, 4);
              de.alertTimer = 0.8;
              this.spawnCollisionText("SPORE HAZARD -15", "#c89eff", de.startX, this.conveyor.y - 38);
              break;
            }
          }
        }
      }

      for (const de of this.deadEnds) {
        de.alertTimer = Math.max(0, (de.alertTimer ?? 0) - dt);
        if (this.level >= 2 && this.state === GAME_STATE.PLAYING) {
          const speed = 1.15 + Math.min(0.8, (this.level - 2) * 0.15);
          const t = this.time * speed + de.phase;
          if (de.pattern === "pendulum") {
            const dx = Math.sin(t) * 28;
            de.startX = de.baseStartX + dx * 0.5;
            de.endX = de.baseEndX + dx;
            de.endY = de.baseEndY;
          } else if (de.pattern === "bob") {
            de.startX = de.baseStartX;
            de.endX = de.baseEndX;
            de.endY = de.baseEndY + Math.sin(t * 1.3) * 18;
          } else {
            // orbit
            de.startX = de.baseStartX + Math.cos(t) * 14;
            de.endX = de.baseEndX + Math.cos(t) * 20;
            de.endY = de.baseEndY + Math.sin(t) * 14;
          }
        } else {
          de.startX = de.baseStartX;
          de.endX = de.baseEndX;
          de.endY = de.baseEndY;
        }
      }
      // Decay screen shake & update collision sparks / texts
      this.screenShake = Math.max(0, this.screenShake - dt * 22);
      for (let i = this.collisionSparks.length - 1; i >= 0; i--) {
        const s = this.collisionSparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) this.collisionSparks.splice(i, 1);
      }
      for (let i = this.collisionTexts.length - 1; i >= 0; i--) {
        const t = this.collisionTexts[i];
        t.y -= 28 * dt;
        t.life -= dt;
        if (t.life <= 0) this.collisionTexts.splice(i, 1);
      }

      // Smoothly update & cycle color-coded barrier gates with rhythm phases
      for (const barrier of this.barriers) {
        const phase = this.rhythmPhases[(this.rhythm.phaseIndex + barrier.id) % this.rhythmPhases.length];
        barrier.color = phase.color;
        barrier.rgb = phase.rgb;
        barrier.targetOhm = phase.targetOhm;
        barrier.phaseName = phase.short;
        barrier.label = `${phase.short} · ${phase.targetOhm} Ω`;

        const diff = Math.abs(this.resistance - barrier.targetOhm);
        barrier.open = diff <= (this.level === 1 ? 16 : 12);
        const target = barrier.open ? 1 : 0;
        barrier.openAmount += (target - barrier.openAmount) * Math.min(1, dt * 6);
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
        // Gentle stability drift when current is outside the sweet spot (16 - 36 mA)
        const inSweetSpot = this.current >= 16 && this.current <= 36;
        const targetDelta = inSweetSpot ? 4 * dt : -6 * dt;
        this.stability = Math.max(0, Math.min(100, this.stability + targetDelta));

        if (this.stability <= 0) {
          this.updateHUD();
          this.triggerGameOver();
          return;
        }

        // Accrue score while stable; bonus for open barriers
        const openCount = this.barriers.filter((b) => b.open).length;
        if (inSweetSpot) {
          this.score += (12 + openCount * 10) * dt;
          this.level = 1 + Math.floor(this.score / 500);
        }
        this.updateHUD();
      }
    }

    updateHUD() {
      if (this.ui.hudLevel) this.ui.hudLevel.textContent = String(this.level);
      if (this.ui.hudScore) this.ui.hudScore.textContent = String(Math.floor(this.score));
      this.ui.hudCurrent.textContent = `${this.current.toFixed(1)} mA`;
      this.ui.hudResistance.innerHTML = `${Math.round(this.resistance)} &Omega;`;
      this.ui.hudStability.textContent = `${Math.round(this.stability)}%`;

      // Continuous rhythm timing readout
      if (this.ui.hudRhythm) {
        const phase = this.rhythmPhases[this.rhythm.phaseIndex];
        const tol = this.level === 1 ? 16 : 12;
        const inSync = Math.abs(this.resistance - phase.targetOhm) <= tol;
        const mult = Math.min(4, 1 + Math.floor(this.rhythm.streak / 2));
        this.ui.hudRhythm.textContent = inSync ? `SYNC ${mult}x` : `AIM ${phase.targetOhm} Ω`;
        this.ui.hudRhythm.style.color = inSync ? "#5eeab5" : phase.color;
      }

      // Continuous collision & obstacle warning readout
      if (this.ui.hudWarning) {
        const sporeAlert = this.deadEnds.some((d) => (d.alertTimer ?? 0) > 0);
        const recentCollision = this.collisionTexts.some((t) => t.color === "#f06e6e");
        if (sporeAlert) {
          this.ui.hudWarning.textContent = "SPORE!";
          this.ui.hudWarning.style.color = "#c89eff";
        } else if (recentCollision) {
          this.ui.hudWarning.textContent = "HIT!";
          this.ui.hudWarning.style.color = "#f06e6e";
        } else if (this.current > 36) {
          this.ui.hudWarning.textContent = "OVERLOAD";
          this.ui.hudWarning.style.color = "#f06e6e";
        } else if (this.current < 16) {
          this.ui.hudWarning.textContent = "LOW FLOW";
          this.ui.hudWarning.style.color = "#f5b961";
        } else {
          this.ui.hudWarning.textContent = "CLEAR";
          this.ui.hudWarning.style.color = "#5eeab5";
        }
      }

      if (this.current > 36) {
        this.ui.hudCurrent.style.color = "#f06e6e";
        if (this.ui.statusPill) this.ui.statusPill.className = "status-pill status-overload";
        if (this.ui.statusText) this.ui.statusText.textContent = "OVERLOAD";
      } else if (this.current < 16) {
        this.ui.hudCurrent.style.color = "#f5b961";
        if (this.ui.statusPill) this.ui.statusPill.className = "status-pill status-low";
        if (this.ui.statusText) this.ui.statusText.textContent = "LOW FLOW";
      } else {
        this.ui.hudCurrent.style.color = "#5eeab5";
        if (this.ui.statusPill) this.ui.statusPill.className = "status-pill status-stable";
        if (this.ui.statusText) this.ui.statusText.textContent = "STABLE";
      }

      this.barriers.forEach((b, idx) => {
        const chip = this.ui.barrierChips[idx];
        if (!chip) return;
        chip.classList.toggle("active", b.open);
      });
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      ctx.save();
      if (this.screenShake > 0.2) {
        const sx = (Math.random() - 0.5) * this.screenShake;
        const sy = (Math.random() - 0.5) * this.screenShake;
        ctx.translate(sx, sy);
      }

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

      // Core gameplay structures: spurs/dead-ends, conveyor, rheostat arrays, barriers
      this.drawDeadEnds(ctx);
      this.drawConveyor(ctx);
      this.drawRheostatArrays(ctx);
      this.drawBarriers(ctx);

      if (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.PAUSED) {
        this.drawRhythmBar(ctx);
      }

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

      // Draw collision sparks & feedback pop-ups
      this.drawCollisionEffects(ctx);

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
      ctx.restore();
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
      // Animate main conveyor belt and carriers (speed directly modulated by resistance)
      const normRes = (this.resistance - 10) / 90; // 0 (fast) -> 1 (slow)
      const baseSpeed = this.state === GAME_STATE.PLAYING ? 140 - normRes * 115 : 46;
      // Level 2+ introduces rhythmic conveyor surge modulation
      const surge =
        this.state === GAME_STATE.PLAYING && this.level >= 2
          ? Math.sin(this.time * (1.2 + Math.min(1.4, (this.level - 2) * 0.2))) *
            (18 + Math.min(20, (this.level - 2) * 5))
          : 0;
      const targetSpeed = Math.max(18, baseSpeed + surge);
      this.conveyor.speed += (targetSpeed - (this.conveyor.speed ?? targetSpeed)) * Math.min(1, dt * 8);
      const speedPx = this.conveyor.speed;
      const span = Math.max(1, this.conveyor.right - this.conveyor.left);

      this.conveyor.beltOffset = (this.conveyor.beltOffset + speedPx * dt) % 28;
      for (const carrier of this.conveyor.carriers) {
        carrier.t += (speedPx / span) * dt;
        if (carrier.t > 1) carrier.t -= 1;
        carrier.cooldown = Math.max(0, (carrier.cooldown ?? 0) - dt);

        // Collision detection against conveyor barriers during play
        if (this.state === GAME_STATE.PLAYING && carrier.cooldown <= 0) {
          const cx = this.conveyor.left + 18 + carrier.t * Math.max(1, span - 36);
          for (const barrier of this.barriers) {
            if (Math.abs(cx - barrier.x) < carrier.size + 4) {
              carrier.cooldown = 0.55;
              if (!barrier.open) {
                this.handleBarrierCollision(barrier, cx, this.conveyor.y);
              } else {
                this.score += 15;
                if (this.level === 1 && !this.objectives.level1Done) {
                  this.objectives.cleanPasses = Math.min(
                    this.objectives.targetPasses,
                    this.objectives.cleanPasses + 1
                  );
                  this.checkLevel1Complete();
                }
                this.spawnCollisionText("+15", "#5eeab5", barrier.x, this.conveyor.y - 34);
              }
              break;
            }
          }
        }
        // Dormant spore dead-end contact check when network is overloaded
        if (this.state === GAME_STATE.PLAYING && this.current > 36 && carrier.cooldown <= 0) {
          const cx = this.conveyor.left + 18 + carrier.t * Math.max(1, span - 36);
          for (const de of this.deadEnds) {
            if (Math.abs(cx - de.startX) < carrier.size + 12) {
              carrier.cooldown = 0.7;
              this.stability = Math.max(0, this.stability - 4);
              this.score = Math.max(0, this.score - 15);
              this.screenShake = Math.max(this.screenShake, 4);
              de.alertTimer = 0.8;
              this.spawnCollisionText("SPORE HAZARD -15", "#c89eff", de.startX, this.conveyor.y - 38);
              break;
            }
          }
        }
      }

      for (const de of this.deadEnds) {
        de.alertTimer = Math.max(0, (de.alertTimer ?? 0) - dt);
        if (this.level >= 2 && this.state === GAME_STATE.PLAYING) {
          const speed = 1.15 + Math.min(0.8, (this.level - 2) * 0.15);
          const t = this.time * speed + de.phase;
          if (de.pattern === "pendulum") {
            const dx = Math.sin(t) * 28;
            de.startX = de.baseStartX + dx * 0.5;
            de.endX = de.baseEndX + dx;
            de.endY = de.baseEndY;
          } else if (de.pattern === "bob") {
            de.startX = de.baseStartX;
            de.endX = de.baseEndX;
            de.endY = de.baseEndY + Math.sin(t * 1.3) * 18;
          } else {
            // orbit
            de.startX = de.baseStartX + Math.cos(t) * 14;
            de.endX = de.baseEndX + Math.cos(t) * 20;
            de.endY = de.baseEndY + Math.sin(t) * 14;
          }
        } else {
          de.startX = de.baseStartX;
          de.endX = de.baseEndX;
          de.endY = de.baseEndY;
        }
      }
      // Decay screen shake & update collision sparks / texts
      this.screenShake = Math.max(0, this.screenShake - dt * 22);
      for (let i = this.collisionSparks.length - 1; i >= 0; i--) {
        const s = this.collisionSparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) this.collisionSparks.splice(i, 1);
      }
      for (let i = this.collisionTexts.length - 1; i >= 0; i--) {
        const t = this.collisionTexts[i];
        t.y -= 28 * dt;
        t.life -= dt;
        if (t.life <= 0) this.collisionTexts.splice(i, 1);
      }

      // Smoothly update & cycle color-coded barrier gates with rhythm phases
      for (const barrier of this.barriers) {
        const phase = this.rhythmPhases[(this.rhythm.phaseIndex + barrier.id) % this.rhythmPhases.length];
        barrier.color = phase.color;
        barrier.rgb = phase.rgb;
        barrier.targetOhm = phase.targetOhm;
        barrier.phaseName = phase.short;
        barrier.label = `${phase.short} · ${phase.targetOhm} Ω`;

        const diff = Math.abs(this.resistance - barrier.targetOhm);
        barrier.open = diff <= (this.level === 1 ? 16 : 12);
        const target = barrier.open ? 1 : 0;
        barrier.openAmount += (target - barrier.openAmount) * Math.min(1, dt * 6);
      }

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

    drawDeadEnds(ctx) {
      for (const de of this.deadEnds) {
        const pulse = 0.65 + 0.35 * Math.sin(this.time * 1.1 + de.phase);

        // Branching spur track leading into the dead-end pod
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(de.startX, de.startY);
        ctx.quadraticCurveTo(de.startX, de.endY - 18, de.endX, de.endY);
        ctx.strokeStyle = "rgba(38, 46, 44, 0.9)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(de.startX, de.startY);
        ctx.quadraticCurveTo(de.startX, de.endY - 18, de.endX, de.endY);
        ctx.strokeStyle = "rgba(130, 108, 150, 0.28)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Dormant spore pod outer halo
        const glow = ctx.createRadialGradient(de.endX, de.endY, 2, de.endX, de.endY, de.radius * 2.1);
        glow.addColorStop(0, `rgba(148, 114, 178, ${0.22 * pulse})`);
        glow.addColorStop(1, "rgba(148, 114, 178, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(de.endX, de.endY, de.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();

        // Pod body
        ctx.beginPath();
        ctx.arc(de.endX, de.endY, de.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#1a1722";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = `rgba(168, 132, 198, ${0.45 + 0.2 * pulse})`;
        ctx.stroke();

        // Inner dormant ring + X seal
        ctx.beginPath();
        ctx.arc(de.endX, de.endY, de.radius * 0.48, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(116, 86, 146, ${0.45 * pulse})`;
        ctx.fill();

        ctx.strokeStyle = "rgba(220, 196, 240, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(de.endX - 4, de.endY - 4);
        ctx.lineTo(de.endX + 4, de.endY + 4);
        ctx.moveTo(de.endX + 4, de.endY - 4);
        ctx.lineTo(de.endX - 4, de.endY + 4);
        ctx.stroke();

        // Pulsing danger warning near active/overloaded dead-end junctions
        const isDanger = this.state === GAME_STATE.PLAYING && (this.current > 36 || (de.alertTimer ?? 0) > 0);
        if (isDanger) {
          ctx.beginPath();
          ctx.arc(de.endX, de.endY, de.radius + 6 + pulse * 4, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(240, 110, 110, ${0.55 * pulse})`;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.font = "700 8.5px ui-monospace, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.fillStyle = `rgba(255, 190, 190, ${0.75 + 0.25 * pulse})`;
          ctx.fillText("⚠ SPORE HAZARD", de.endX, de.endY + de.radius + 14);
        } else {
          ctx.font = "600 8px ui-monospace, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.fillStyle = "rgba(186, 156, 214, 0.65)";
          ctx.fillText("DEAD END", de.endX, de.endY + de.radius + 13);
        }
        ctx.restore();
      }
    }

    drawConveyor(ctx) {
      const c = this.conveyor;
      const top = c.y - c.height / 2;
      const span = c.right - c.left;

      ctx.save();
      // Subtle glow under conveyor track
      ctx.fillStyle = "rgba(94, 234, 181, 0.06)";
      ctx.fillRect(c.left - 8, top - 6, span + 16, c.height + 12);

      // Conveyor housing / rails
      ctx.fillStyle = "rgba(8, 18, 16, 0.9)";
      ctx.strokeStyle = "rgba(94, 234, 181, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(c.left, top, span, c.height, 14);
      ctx.fill();
      ctx.stroke();

      // Clip interior for moving slats & directional chevrons
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(c.left + 4, top + 4, span - 8, c.height - 8, 10);
      ctx.clip();

      // Moving belt slats
      ctx.strokeStyle = "rgba(94, 234, 181, 0.16)";
      ctx.lineWidth = 1.5;
      for (let x = c.left - 28 + c.beltOffset; x < c.right + 28; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x - 14, top + 5);
        ctx.lineTo(x - 14, top + c.height - 5);
        ctx.stroke();
      }

      // Brighter directional chevrons
      ctx.strokeStyle = c.speed > 95 ? "rgba(240, 110, 110, 0.48)" : "rgba(94, 234, 181, 0.42)";
      ctx.lineWidth = 2.2;
      for (let x = c.left - 28 + c.beltOffset; x < c.right + 28; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x - 6, top + 10);
        ctx.lineTo(x + 5, c.y);
        ctx.lineTo(x - 6, top + c.height - 10);
        ctx.stroke();
      }
      ctx.restore();

      // Rotating end rollers with spokes synced to belt offset
      const rollerAngle = (c.beltOffset / 28) * Math.PI * 2;
      for (const rx of [c.left + 12, c.right - 12]) {
        ctx.beginPath();
        ctx.arc(rx, c.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = "#142b25";
        ctx.fill();
        ctx.strokeStyle = "rgba(94, 234, 181, 0.58)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.strokeStyle = "rgba(94, 234, 181, 0.5)";
        ctx.lineWidth = 1.4;
        for (let s = 0; s < 2; s++) {
          const a = rollerAngle + s * (Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(rx - Math.cos(a) * 6, c.y - Math.sin(a) * 6);
          ctx.lineTo(rx + Math.cos(a) * 6, c.y + Math.sin(a) * 6);
          ctx.stroke();
        }
      }

      // Moving bio-charge carriers along the conveyor with speed-scaled motion trails
      const trailLen = Math.min(34, Math.max(8, c.speed * 0.24));
      for (const carrier of c.carriers) {
        const cx = c.left + 18 + carrier.t * (span - 36);
        const bob = Math.sin(this.time * 3 + carrier.phase) * 1.5;

        const trail = ctx.createLinearGradient(cx - trailLen, c.y + bob, cx, c.y + bob);
        trail.addColorStop(0, "rgba(94, 234, 181, 0)");
        trail.addColorStop(1, carrier.color);
        ctx.globalAlpha = 0.38;
        ctx.strokeStyle = trail;
        ctx.lineWidth = carrier.size * 0.9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(Math.max(c.left + 18, cx - trailLen), c.y + bob);
        ctx.lineTo(cx, c.y + bob);
        ctx.stroke();

        const glow = ctx.createRadialGradient(cx, c.y + bob, 1, cx, c.y + bob, carrier.size * 2.1);
        glow.addColorStop(0, carrier.color);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.48;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, c.y + bob, carrier.size * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = carrier.color;
        ctx.beginPath();
        ctx.arc(cx, c.y + bob, carrier.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live conveyor speed readout badge below track center
      ctx.font = "600 10px ui-monospace, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = c.speed > 95 ? "#f06e6e" : c.speed < 45 ? "#f5b961" : "#5eeab5";
      ctx.fillText(`BELT SPEED · ${Math.round(c.speed)} u/s`, (c.left + c.right) / 2, top + c.height + 16);

      ctx.restore();
    }

    drawRheostatArrays(ctx) {
      for (const arr of this.rheostatArrays) {
        const ratio = ((arr.resistance ?? this.resistance) - 10) / 90;
        const isDragging = this.pointer.draggingArray === arr;
        const isHovered = this.pointer.hoveredArray === arr;
        const isSelected = this.selectedArrayId === arr.id;
        const isActive = isDragging || isHovered || isSelected;
        const x = arr.x - arr.width / 2;
        const y = arr.y;
        const connY = this.conveyor.y - this.conveyor.height / 2;

        ctx.save();
        // Selection halo behind active/selected array
        if (isSelected || isDragging) {
          const halo = ctx.createRadialGradient(
            arr.x,
            y + arr.height / 2,
            6,
            arr.x,
            y + arr.height / 2,
            arr.width * 0.85
          );
          halo.addColorStop(0, "rgba(245, 185, 97, 0.24)");
          halo.addColorStop(1, "rgba(245, 185, 97, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(arr.x, y + arr.height / 2, arr.width * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tether filaments down to the conveyor
        ctx.strokeStyle = isActive
          ? "rgba(245, 185, 97, 0.72)"
          : "rgba(94, 234, 181, 0.35)";
        ctx.lineWidth = isSelected ? 2.5 : 2;
        ctx.beginPath();
        ctx.moveTo(arr.x - 14, y + arr.height);
        ctx.lineTo(arr.x - 14, connY);
        ctx.moveTo(arr.x + 14, y + arr.height);
        ctx.lineTo(arr.x + 14, connY);
        ctx.stroke();

        // Array casing
        ctx.fillStyle = isSelected ? "rgba(18, 28, 24, 0.96)" : "rgba(10, 22, 19, 0.92)";
        ctx.strokeStyle = isSelected
          ? "rgba(245, 185, 97, 0.95)"
          : isHovered
          ? "rgba(94, 234, 181, 0.88)"
          : "rgba(94, 234, 181, 0.42)";
        ctx.lineWidth = isSelected ? 2.4 : isHovered ? 2 : 1.6;
        ctx.beginPath();
        ctx.roundRect(x, y, arr.width, arr.height, 8);
        ctx.fill();
        ctx.stroke();

        // Hyphae resistance coil zig-zag
        const padX = 10;
        const innerW = arr.width - padX * 2;
        const midY = y + arr.height * 0.56;
        ctx.beginPath();
        ctx.moveTo(x + padX, midY);
        for (let i = 0; i < arr.coils; i++) {
          const sx = x + padX + ((i + 0.5) / arr.coils) * innerW;
          const sy = midY + (i % 2 === 0 ? -9 : 9);
          ctx.lineTo(sx, sy);
        }
        ctx.lineTo(x + arr.width - padX, midY);
        ctx.strokeStyle = isSelected ? "rgba(245, 185, 97, 0.8)" : "rgba(94, 234, 181, 0.72)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Active wiper indicator synced to this coil's resistance
        const wiperX = x + padX + ratio * innerW;
        ctx.beginPath();
        ctx.moveTo(wiperX, y + 10);
        ctx.lineTo(wiperX, midY + 12);
        ctx.strokeStyle = "#f5b961";
        ctx.lineWidth = isDragging ? 2.6 : 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(wiperX, y + 12, isDragging ? 5.2 : isActive ? 4.4 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "#f5b961";
        ctx.fill();

        // Label + live resistance value
        ctx.font = "600 9.5px ui-monospace, Menlo, monospace";
        ctx.fillStyle = isSelected ? "#f5b961" : isHovered ? "#6ef2c0" : "rgba(182, 232, 214, 0.9)";
        ctx.textAlign = "center";
        ctx.fillText(`${arr.label} · ${Math.round(arr.resistance ?? this.resistance)} Ω`, arr.x, y - 7);

        if (isSelected) {
          ctx.font = "700 7.5px ui-monospace, Menlo, monospace";
          ctx.fillStyle = "rgba(245, 185, 97, 0.88)";
          ctx.fillText("SELECTED", arr.x, y - 18);
        }
        ctx.restore();
      }
    }

    drawBarriers(ctx) {
      const halfH = this.conveyor.height / 2 + 12;

      for (const b of this.barriers) {
        const closedAlpha = 1 - b.openAmount * 0.72;
        const gateOffset = b.openAmount * 18;

        ctx.save();
        // Forcefield beam across the conveyor
        ctx.strokeStyle = `rgba(${b.rgb}, ${0.75 * closedAlpha})`;
        ctx.lineWidth = b.open ? 2 : 5;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - halfH);
        ctx.lineTo(b.x, b.y - gateOffset);
        ctx.moveTo(b.x, b.y + gateOffset);
        ctx.lineTo(b.x, b.y + halfH);
        ctx.stroke();

        // Soft barrier glow
        const bg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 28);
        bg.addColorStop(0, `rgba(${b.rgb}, ${0.28 * closedAlpha})`);
        bg.addColorStop(1, `rgba(${b.rgb}, 0)`);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 28, 0, Math.PI * 2);
        ctx.fill();

        // Top & bottom barrier pylons
        for (const py of [b.y - halfH, b.y + halfH]) {
          ctx.beginPath();
          ctx.arc(b.x, py, 5, 0, Math.PI * 2);
          ctx.fillStyle = b.color;
          ctx.fill();
        }

        // Phase badge above barrier
        const statusText = b.open ? `${b.label} · OPEN` : b.label;
        ctx.font = "700 9.5px ui-monospace, Menlo, monospace";
        const tw = ctx.measureText(statusText).width + 12;
        ctx.fillStyle = "rgba(8, 16, 14, 0.88)";
        ctx.strokeStyle = b.open ? "rgba(94, 234, 181, 0.65)" : `rgba(${b.rgb}, 0.55)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(b.x - tw / 2, b.y - halfH - 25, tw, 16, 5);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = b.open ? "#5eeab5" : b.color;
        ctx.fillText(statusText, b.x, b.y - halfH - 13.5);
        ctx.restore();
      }
    }

    drawRhythmBar(ctx) {
      const r = this.rhythm;
      const phase = this.rhythmPhases[r.phaseIndex];
      const progress = Math.min(1, r.phaseTimer / r.phaseDuration);
      const inSync = Math.abs(this.resistance - phase.targetOhm) <= 12;

      const barW = Math.min(340, this.width * 0.42);
      const barH = 10;
      const cx = this.width * 0.5;
      const y = Math.max(88, this.conveyor.y - 148);
      const left = cx - barW / 2;

      ctx.save();
      // Phase label + target resistance
      ctx.font = "700 10.5px ui-monospace, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = inSync ? "#5eeab5" : phase.color;
      const streakLabel = r.streak > 0 ? ` · ${r.streak} STREAK` : "";
      ctx.fillText(
        `RHYTHM: ${phase.label} · TARGET ${phase.targetOhm} Ω${streakLabel}`,
        cx,
        y - 9
      );

      // Bar background
      ctx.fillStyle = "rgba(8, 18, 16, 0.85)";
      ctx.strokeStyle = `rgba(${phase.rgb}, ${0.35 + r.beatPulse * 0.5})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(left, y, barW, barH, 6);
      ctx.fill();
      ctx.stroke();

      // Progress fill
      const fillW = Math.max(4, barW * (1 - progress));
      ctx.fillStyle = inSync ? "#5eeab5" : phase.color;
      ctx.beginPath();
      ctx.roundRect(left + 1, y + 1, Math.max(2, fillW - 2), barH - 2, 5);
      ctx.fill();

      // Beat pulse pip at right end
      const pipR = 4 + r.beatPulse * 3.5;
      ctx.beginPath();
      ctx.arc(left + barW, y + barH / 2, pipR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${phase.rgb}, ${0.45 + r.beatPulse * 0.5})`;
      ctx.fill();

      // Floating timing feedback pop-up
      if (r.feedbackAlpha > 0.02 && r.feedbackText) {
        ctx.globalAlpha = r.feedbackAlpha;
        ctx.font = "700 13px ui-monospace, Menlo, monospace";
        ctx.fillStyle = r.feedbackColor;
        ctx.fillText(r.feedbackText, cx, y - 26 - (1 - r.feedbackAlpha) * 14);
        ctx.globalAlpha = 1;
      }

      // Beginner-friendly Level 1 tutorial guidance strip
      if (this.level === 1 && this.state === GAME_STATE.PLAYING) {
        const tip = inSync
          ? `GREAT ALIGNMENT! Hold near ${phase.targetOhm} Ω until the phase completes.`
          : `TUTORIAL · Tune the Rheostat (← / → or drag R-1..R-3) toward ${phase.targetOhm} Ω`;
        const tipY = this.conveyor.y + this.conveyor.height / 2 + 40;
        ctx.font = "600 10.5px ui-monospace, Menlo, monospace";
        const tw = ctx.measureText(tip).width + 20;
        ctx.fillStyle = "rgba(8, 18, 16, 0.84)";
        ctx.strokeStyle = inSync ? "rgba(94, 234, 181, 0.5)" : `rgba(${phase.rgb}, 0.5)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(cx - tw / 2, tipY - 12, tw, 22, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = inSync ? "#5eeab5" : phase.color;
        ctx.fillText(tip, cx, tipY + 2.5);

        // Compact objectives checklist card on the left during Level 1
        const obj = this.objectives;
        const ox = 16;
        const oy = 84;
        ctx.fillStyle = "rgba(8, 18, 16, 0.84)";
        ctx.strokeStyle = "rgba(94, 234, 181, 0.3)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(ox, oy, 224, 58, 10);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.font = "700 9.5px ui-monospace, Menlo, monospace";
        ctx.fillStyle = "#f5b961";
        ctx.fillText("LEVEL 1 OBJECTIVES", ox + 12, oy + 17);

        ctx.font = "600 9.5px ui-monospace, Menlo, monospace";
        const passDone = obj.cleanPasses >= obj.targetPasses;
        ctx.fillStyle = passDone ? "#5eeab5" : "#d8ebe3";
        ctx.fillText(
          `${passDone ? "✓" : "○"} Clean barrier passes: ${obj.cleanPasses}/${obj.targetPasses}`,
          ox + 12,
          oy + 34
        );
        const phaseDone = obj.phasesMatched >= obj.targetPhases;
        ctx.fillStyle = phaseDone ? "#5eeab5" : "#d8ebe3";
        ctx.fillText(
          `${phaseDone ? "✓" : "○"} Rhythm phases synced: ${obj.phasesMatched}/${obj.targetPhases}`,
          ox + 12,
          oy + 49
        );
      } else if (this.level >= 2 && this.state === GAME_STATE.PLAYING) {
        const badge = `LEVEL ${this.level} · SURGE ACTIVE · FAST BARRIER CYCLE`;
        const badgeY = this.conveyor.y + this.conveyor.height / 2 + 40;
        ctx.font = "700 9.5px ui-monospace, Menlo, monospace";
        const tw = ctx.measureText(badge).width + 18;
        ctx.fillStyle = "rgba(22, 16, 18, 0.85)";
        ctx.strokeStyle = "rgba(245, 185, 97, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(cx - tw / 2, badgeY - 11, tw, 20, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f5b961";
        ctx.fillText(badge, cx, badgeY + 2.5);
      }
      ctx.restore();
    }

    checkLevel1Complete() {
      if (
        this.level === 1 &&
        !this.objectives.level1Done &&
        this.objectives.cleanPasses >= this.objectives.targetPasses &&
        this.objectives.phasesMatched >= this.objectives.targetPhases
      ) {
        this.completeLevel1();
      }
    }

    handleBarrierCollision(barrier, x, y) {
      this.stability = Math.max(0, this.stability - 6);
      this.score = Math.max(0, this.score - 25);
      this.rhythm.streak = 0;
      this.screenShake = 6;
      this.spawnCollisionText("-25 COLLISION!", "#f06e6e", x, y - 34);

      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
        const speed = 45 + Math.random() * 85;
        this.collisionSparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: barrier.color,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          radius: 2 + Math.random() * 2,
        });
      }
    }

    spawnCollisionText(text, color, x, y) {
      this.collisionTexts.push({ text, color, x, y, life: 0.9, maxLife: 0.9 });
    }

    drawCollisionEffects(ctx) {
      ctx.save();
      for (const s of this.collisionSparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.textAlign = "center";
      ctx.font = "700 11px ui-monospace, Menlo, monospace";
      for (const t of this.collisionTexts) {
        ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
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
