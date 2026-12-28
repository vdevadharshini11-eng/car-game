import * as THREE from 'three';
import { PHASES, sampleRoad } from './levels.js';
import { CARS, getCarSpec, createPlayerCar, disposeObjectTree } from './car.js';
import { CameraController } from './camera.js';
import { EnvironmentManager } from './environment.js';
import { EntityManager } from './obstacles.js';
import { checkCollisions } from './collision.js';
import { ScoringSystem } from './scoring.js';
import { AudioManager } from './audio.js';
import { StorageManager } from './storage.js';
import { Controls } from './controls.js';

export class RacingGame {
  constructor(uiCallbacks = {}) {
    this.ui = uiCallbacks;
    this.storage = new StorageManager();
    this.audio = new AudioManager(this.storage.isSoundEnabled());
    this.scoring = new ScoringSystem();

    this.canvas = document.getElementById('game-canvas');
    this.fxCanvas = document.getElementById('fx-canvas');
    this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext('2d') : null;
    this.confetti = [];

    // Three.js Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 950);
    this.camCtrl = new CameraController(this.camera);

    this.env = new EnvironmentManager(this.scene);
    this.entities = new EntityManager(this.scene);

    this.controls = new Controls({
      onUserInteract: () => this.audio.unlock(),
      onPause: () => this.togglePause(),
      onCamera: () => this.cycleCamera(),
      onMute: () => this.toggleSound()
    });

    this.state = 'loading';
    this.currentPhase = PHASES[0];
    this.carSpec = getCarSpec(this.storage.getSelectedCar());
    this.previewCarId = this.carSpec.id;
    this.playerCar = null;

    // Physics state
    this.d = 0;
    this.offsetX = 0;
    this.lateralVel = 0;
    this.speed = 0;
    this.y = 0;
    this.vy = 0;
    this.fallingOff = false;
    this.steerAngle = 0;
    this.driftSlip = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.bounce = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.timeRemaining = 60;
    this.elapsedTime = 0;
    this.countdownTimer = 0;
    this.lastCountdownBeep = -1;
    this.speedTargetMet = false;
    this.isAirborne = false;
    this.airTime = 0;
    this.closestPoliceDist = 999;
    this.hitFlash = 0;

    // Garage drag orbit
    this.isDragging = false;
    this.lastDragX = 0;
    this.lastDragY = 0;

    this.rafId = null;
    this.lastFrameTime = performance.now();
    this.totalTime = 0;

    this._bindEvents();
    this._resizeFX();
    this.controls.attach();
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());

    // Drag to spin car on menu/garage showroom
    const startDrag = (x, y) => {
      if (this.state !== 'menu' && this.state !== 'garage' && this.state !== 'victory') return;
      this.isDragging = true;
      this.lastDragX = x;
      this.lastDragY = y;
    };
    const moveDrag = (x, y) => {
      if (!this.isDragging) return;
      const dx = x - this.lastDragX;
      const dy = y - this.lastDragY;
      this.lastDragX = x;
      this.lastDragY = y;
      this.camCtrl.rotateOrbit(dx, dy);
    };
    const endDrag = () => {
      this.isDragging = false;
    };

    this.canvas.addEventListener('pointerdown', (e) => startDrag(e.clientX, e.clientY));
    window.addEventListener('pointermove', (e) => moveDrag(e.clientX, e.clientY));
    window.addEventListener('pointerup', endDrag);
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this._resizeFX();
  }

  _resizeFX() {
    if (!this.fxCanvas) return;
    this.fxCanvas.width = window.innerWidth;
    this.fxCanvas.height = window.innerHeight;
  }

  startLoop() {
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.totalTime += dt;

      this._update(dt);
      this.renderer.render(this.scene, this.camera);
      this._renderFX(dt);

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _clearPlayerCar() {
    if (this.playerCar) {
      this.scene.remove(this.playerCar.root);
      disposeObjectTree(this.playerCar.root);
      this.playerCar = null;
    }
  }

  enterShowroom(state = 'menu', carId = null) {
    this.audio.stopEngine();
    this.audio.stopMusic();
    this.confetti = [];
    this.state = state;

    this.entities.clear();
    this.env.buildShowroom();

    const targetCarId = carId || this.storage.getSelectedCar();
    this.previewCarId = targetCarId;
    this._spawnShowroomCar(targetCarId);
    this.camCtrl.orbitAngle = state === 'garage' ? 0.8 : 0.6;
    this.camCtrl.orbitPitch = 0.25;
  }

  _spawnShowroomCar(carId) {
    this._clearPlayerCar();
    const spec = getCarSpec(carId);
    const color = this.storage.getCarColor(carId);
    this.playerCar = createPlayerCar(spec, color, false);
    this.playerCar.root.position.set(0, 0, 0);
    this.playerCar.setHeadlights(spec.style === 'neon');
    this.scene.add(this.playerCar.root);
  }

  previewCar(carId) {
    this.previewCarId = carId;
    if (this.state === 'garage' || this.state === 'menu') {
      this._spawnShowroomCar(carId);
    }
  }

  applyCarColor(carId, hex) {
    this.storage.setCarColor(carId, hex);
    if (this.playerCar && this.previewCarId === carId) {
      this.playerCar.setPaintColor(hex);
    }
  }

  startPhase(phaseId) {
    const phase = PHASES.find((p) => p.id === phaseId) || PHASES[0];
    this.audio.unlock();
    this.currentPhase = phase;
    this.carSpec = getCarSpec(this.storage.getSelectedCar());
    this.previewCarId = this.carSpec.id;
    this.confetti = [];

    // Build 3D environment & entities
    this.env.buildPhaseEnvironment(phase);
    this.entities.populate(phase);

    // Build player car
    this._clearPlayerCar();
    const paint = this.storage.getCarColor(this.carSpec.id);
    this.playerCar = createPlayerCar(this.carSpec, paint, phase.headlights);
    this.scene.add(this.playerCar.root);

    // Reset physics state
    this.d = 0;
    this.offsetX = 0;
    this.lateralVel = 0;
    this.speed = 0;
    this.y = 0;
    this.vy = 0;
    this.fallingOff = false;
    this.steerAngle = 0;
    this.driftSlip = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.bounce = 0;
    this.maxHealth = this.carSpec.maxHealth;
    this.health = this.maxHealth;
    this.timeRemaining = phase.timeLimit;
    this.elapsedTime = 0;
    this.speedTargetMet = false;
    this.isAirborne = false;
    this.airTime = 0;
    this.closestPoliceDist = 999;
    this.hitFlash = 0;

    this.scoring.reset();

    const startRoad = sampleRoad(phase, 0);
    this.y = startRoad.elevationY;
    this.playerCar.root.position.set(startRoad.centerX, this.y, 0);
    this.playerCar.root.rotation.set(0, -Math.atan(startRoad.tangentX), 0);
    this.camCtrl.snapBehind(this.playerCar.root.position, -Math.atan(startRoad.tangentX));

    // Begin 3-2-1-GO countdown
    this.state = 'countdown';
    this.countdownTimer = 3.0;
    this.lastCountdownBeep = 4;

    if (this.ui.onPhaseStart) this.ui.onPhaseStart(phase);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.stopEngine();
      this.audio.stopMusic();
      if (this.ui.onPauseChange) this.ui.onPauseChange(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.audio.startEngine();
      if (this.storage.isSoundEnabled()) {
        this.audio.startMusic(this.currentPhase.id >= 16 ? 132 : 122);
      }
      if (this.ui.onPauseChange) this.ui.onPauseChange(false);
    }
  }

  cycleCamera() {
    if (this.state !== 'playing' && this.state !== 'countdown') return;
    this.camCtrl.cycleMode();
    if (this.ui.onPopup) this.ui.onPopup(`CAMERA: ${this.camCtrl.getModeName()}`, '#00e5ff');
  }

  toggleSound() {
    const enabled = this.storage.toggleSound();
    this.audio.setEnabled(enabled);
    if (enabled && this.state === 'playing') {
      this.audio.startMusic(this.currentPhase.id >= 16 ? 132 : 122);
    }
    if (this.ui.onSoundChange) this.ui.onSoundChange(enabled);
    return enabled;
  }

  _spawnConfetti(count = 140) {
    const colors = ['#ffd54f', '#00e5ff', '#ff2cdf', '#00e676', '#ff5252', '#ffffff'];
    const w = this.fxCanvas.width || window.innerWidth;
    for (let i = 0; i < count; i++) {
      this.confetti.push({
        x: Math.random() * w,
        y: -20 - Math.random() * 260,
        vx: (Math.random() - 0.5) * 140,
        vy: 120 + Math.random() * 220,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        color: colors[i % colors.length]
      });
    }
  }

  _renderFX(dt) {
    if (!this.fxCtx) return;
    const w = this.fxCanvas.width;
    const h = this.fxCanvas.height;
    this.fxCtx.clearRect(0, 0, w, h);

    if (this.confetti.length === 0) return;
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.y > h + 30) {
        if (this.state === 'victory') {
          p.y = -20;
          p.x = Math.random() * w;
        } else {
          this.confetti.splice(i, 1);
          continue;
        }
      }
      this.fxCtx.save();
      this.fxCtx.translate(p.x, p.y);
      this.fxCtx.rotate(p.rot);
      this.fxCtx.fillStyle = p.color;
      this.fxCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      this.fxCtx.restore();
    }
  }

  _triggerGameOver(reason) {
    if (this.state !== 'playing') return;
    this.state = 'gameover';
    this.audio.stopEngine();
    this.audio.stopMusic();
    this.audio.playGameOver();

    if (this.ui.onGameOver) {
      this.ui.onGameOver({
        reason,
        distance: Math.round(this.d),
        score: this.scoring.liveScore,
        coins: this.scoring.coinsCollected,
        topSpeed: this.scoring.topSpeedKmh
      });
    }
  }

  _triggerPhaseComplete() {
    if (this.state !== 'playing') return;
    const phase = this.currentPhase;

    // Verify phase-specific completion objectives!
    if (phase.missionType === 'coins' && this.scoring.coinsCollected < phase.targetCoins) {
      this._triggerGameOver(`Needed ${phase.targetCoins} coins (collected ${this.scoring.coinsCollected}).`);
      return;
    }
    if (phase.missionType === 'speed' && !this.speedTargetMet) {
      this._triggerGameOver(`You didn't reach ${phase.targetSpeedKmh} KM/H!`);
      return;
    }
    if (phase.missionType === 'stunts' && this.scoring.stuntCount < phase.targetStunts) {
      this._triggerGameOver(`Needed ${phase.targetStunts} stunt jumps (landed ${this.scoring.stuntCount}).`);
      return;
    }

    const raceInfo = this.entities.getRacePosition(this.d);
    if (phase.missionType === 'race' && raceInfo.position > 3) {
      this._triggerGameOver(`Finished #${raceInfo.position} — reach Top 3 to advance!`);
      return;
    }

    this.audio.stopEngine();
    this.audio.stopMusic();

    const healthPct = (this.health / this.maxHealth) * 100;
    const result = this.scoring.finalize(phase, {
      timeRemaining: this.timeRemaining,
      healthPercent: healthPct,
      racePosition: raceInfo.position
    });

    const saved = this.storage.recordPhaseComplete(phase.id, {
      score: result.totalScore,
      stars: result.stars,
      time: this.elapsedTime,
      coinsEarned: result.coinsEarned
    });

    if (phase.isFinale) {
      this.state = 'victory';
      this.audio.playVictory(true);
      this._spawnConfetti(200);
      this.camCtrl.orbitAngle = 0.2;
      if (this.ui.onVictory) {
        this.ui.onVictory({
          score: result.totalScore,
          totalStars: this.storage.getTotalStars(),
          coins: this.storage.getCoins(),
          phaseCoins: result.coinsEarned
        });
      }
    } else {
      this.state = 'complete';
      this.audio.playVictory(false);
      this._spawnConfetti(90);
      if (this.ui.onComplete) {
        this.ui.onComplete({
          phase,
          ...result,
          isNewBest: saved.isNewBest,
          racePosition: raceInfo.position
        });
      }
    }
  }

  _applyDamage(amount, popupText) {
    if (this.state !== 'playing') return;
    this.health = Math.max(0, this.health - amount);
    this.hitFlash = 1.0;
    this.scoring.addCollision(110);
    this.camCtrl.addShake(Math.min(0.85, 0.28 + amount * 0.025), 0.32);
    this.audio.playCollision(Math.min(1, amount / 22));
    if (this.ui.onDamage) this.ui.onDamage(amount, popupText);

    if (this.health <= 0) {
      this._triggerGameOver(
        this.currentPhase.missionType === 'police'
          ? 'Busted! The police wrecked your car.'
          : 'Your car sustained critical damage.'
      );
    }
  }

  _update(dt) {
    if (this.state === 'menu' || this.state === 'garage' || this.state === 'phases' || this.state === 'loading') {
      if (this.playerCar) {
        const target = this.playerCar.root.position;
        this.camCtrl.updateOrbit(target, dt, !this.isDragging, this.state === 'garage' ? 6.6 : 7.8, 1.0);
        // Subtle idle showroom headlight shimmer
        this.playerCar.updateVisuals({
          speed: 0,
          steer: Math.sin(this.totalTime * 0.6) * 0.25,
          braking: false,
          accelerating: false,
          roll: 0,
          pitch: 0,
          bounce: Math.sin(this.totalTime * 2.1) * 0.012,
          dt
        });
      }
      return;
    }

    if (this.state === 'victory') {
      if (this.playerCar) {
        this.camCtrl.updateOrbit(this.playerCar.root.position, dt, !this.isDragging, 8.0, 1.2);
        this.playerCar.updateVisuals({
          speed: 0,
          steer: 0.25,
          braking: false,
          accelerating: true,
          roll: 0,
          pitch: 0,
          bounce: Math.sin(this.totalTime * 5) * 0.025,
          dt
        });
      }
      return;
    }

    if (this.state === 'paused' || this.state === 'gameover' || this.state === 'complete') {
      return;
    }

    const phase = this.currentPhase;

    // 3-2-1-GO countdown
    if (this.state === 'countdown') {
      this.countdownTimer -= dt;
      const ceilVal = Math.ceil(this.countdownTimer);
      if (ceilVal !== this.lastCountdownBeep && ceilVal >= 1 && ceilVal <= 3) {
        this.lastCountdownBeep = ceilVal;
        this.audio.playBeep(false);
        if (this.ui.onCountdown) this.ui.onCountdown(String(ceilVal), false);
      }
      if (this.countdownTimer <= 0) {
        this.audio.playBeep(true);
        if (this.ui.onCountdown) this.ui.onCountdown('GO!', true);
        this.state = 'playing';
        this.audio.startEngine();
        if (this.storage.isSoundEnabled()) {
          this.audio.startMusic(phase.id >= 16 ? 132 : 122);
        }
      }
      const road = sampleRoad(phase, 0);
      this.env.update(this.playerCar.root.position, dt);
      this.camCtrl.updateGameplay({
        carPos: this.playerCar.root.position,
        roadYaw: -Math.atan(road.tangentX),
        steer: 0,
        speedRatio: 0,
        airborneHeight: 0,
        dt
      });
      return;
    }

    // =============== ACTIVE GAMEPLAY ===============
    const input = this.controls.getState();
    this.elapsedTime += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this._triggerGameOver('Time ran out before reaching the finish line!');
      return;
    }

    const road = sampleRoad(phase, Math.max(0, Math.min(phase.length, this.d)));
    const grip = phase.grip || 1.0;

    // Longitudinal Speed
    const effectiveMaxSpeed = this.carSpec.maxSpeed * (phase.envType === 'snow' ? 0.9 : 1.0);
    if (input.accelerate && !this.fallingOff) {
      this.speed += this.carSpec.accelRate * dt;
    } else if (input.brake && !this.fallingOff) {
      if (this.speed > 0.5) {
        this.speed -= this.carSpec.brakeRate * (0.7 + grip * 0.3) * dt;
      } else {
        this.speed -= 14 * dt; // Reverse
      }
    } else {
      // Natural drag & coasting
      this.speed *= Math.pow(0.55, dt);
    }

    if (input.handbrake && this.speed > 5) {
      this.speed -= 26 * dt;
    }

    this.speed = THREE.MathUtils.clamp(this.speed, -12, effectiveMaxSpeed);

    // Steering & Drift Physics
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, steerInput, Math.min(1, dt * 10));

    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 14, 0.2, 1.0);
    const turnPower = 18.5 * this.carSpec.handling * (input.handbrake ? 1.4 : 1.0) * speedFactor;
    const targetLatVel = this.steerAngle * turnPower * (this.speed >= 0 ? 1 : -1);
    const latResponse = input.handbrake ? 4.2 : 10.5 * grip;
    this.lateralVel = THREE.MathUtils.lerp(this.lateralVel, targetLatVel, Math.min(1, dt * latResponse));

    // Gentle centrifugal pull on curves so curves genuinely feel exciting!
    const curvePull = -road.tangentX * this.speed * 0.28;
    this.offsetX += (this.lateralVel + curvePull) * dt;

    const isDrifting = Math.abs(this.lateralVel - targetLatVel) > 3.6 || (input.handbrake && Math.abs(steerInput) > 0 && this.speed > 14);
    this.driftSlip = THREE.MathUtils.lerp(this.driftSlip, isDrifting ? -steerInput * 0.2 : 0, Math.min(1, dt * 7));

    // Advance forward along road
    this.d += this.speed * dt;
    this.d = Math.max(0, this.d);

    const newRoad = sampleRoad(phase, Math.min(phase.length, this.d));
    const halfW = newRoad.width / 2;

    // Road edge handling: bridge fall vs guardrail bounce/off-road scrub
    if (this.fallingOff) {
      this.vy -= 28 * dt;
      this.y += this.vy * dt;
      this.playerCar.root.rotation.z += steerInput * 1.2 * dt;
      if (this.y < newRoad.elevationY - 14) {
        this._triggerGameOver('You plunged off the narrow bridge into the ocean!');
        return;
      }
    } else if (phase.fallOffEdges && newRoad.isNarrow && Math.abs(this.offsetX) > halfW + 0.35) {
      // Falling off narrow bridge!
      this.fallingOff = true;
      this.vy = -1.5;
      if (this.ui.onPopup) this.ui.onPopup('OFF THE EDGE!', '#ff3d57');
    } else {
      const hardLimit = halfW - 0.85;
      if (Math.abs(this.offsetX) > hardLimit) {
        if (phase.envType === 'mountain' || phase.envType === 'neon' || phase.envType === 'championship' || (phase.envType === 'bridge' && !newRoad.isNarrow)) {
          this.offsetX = Math.sign(this.offsetX) * hardLimit;
          this.lateralVel *= -0.25;
          this.speed *= 0.92;
        } else {
          const softLimit = halfW + 3.2;
          this.offsetX = THREE.MathUtils.clamp(this.offsetX, -softLimit, softLimit);
          // Off-road shoulder slows car gently
          if (Math.abs(this.offsetX) > halfW + 0.2) {
            this.speed *= Math.pow(0.45, dt);
          }
        }
      }
    }

    // Vertical Jump / Stunt Physics
    if (!this.fallingOff) {
      if (this.isAirborne || this.y > newRoad.elevationY + 0.05) {
        this.isAirborne = true;
        this.airTime += dt;
        this.vy -= 26 * dt;
        this.y += this.vy * dt;
        if (this.y <= newRoad.elevationY) {
          this.y = newRoad.elevationY;
          if (this.airTime > 0.35) {
            this.bounce = -0.18;
            this.camCtrl.addShake(0.28, 0.22);
            this.scoring.addStunt(350);
            if (this.ui.onPopup) this.ui.onPopup('STUNT LANDING +350!', '#ffd54f');
          }
          this.vy = 0;
          this.isAirborne = false;
          this.airTime = 0;
        }
      } else {
        this.y = THREE.MathUtils.lerp(this.y, newRoad.elevationY, Math.min(1, dt * 16));
      }
    }

    // Position player car in 3D space
    const playerX = newRoad.centerX + this.offsetX;
    const playerZ = -this.d;
    const roadYaw = -Math.atan(newRoad.tangentX);
    const roadPitch = Math.atan(newRoad.tangentY * 0.65);

    this.playerCar.root.position.set(playerX, this.y, playerZ);
    this.playerCar.root.rotation.y = roadYaw - this.steerAngle * 0.14 + this.driftSlip;
    if (!this.fallingOff) {
      this.playerCar.root.rotation.x = this.isAirborne ? THREE.MathUtils.clamp(this.vy * 0.025, -0.25, 0.32) : roadPitch;
      this.playerCar.root.rotation.z = 0;
    }

    // Dynamic chassis body roll, pitch & bounce
    this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, this.steerAngle * 0.065 * speedFactor, Math.min(1, dt * 10));
    const targetPitch = input.accelerate ? 0.028 : input.brake ? -0.045 : 0;
    this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetPitch, Math.min(1, dt * 8));
    this.bounce = THREE.MathUtils.lerp(this.bounce, Math.sin(this.totalTime * 22) * Math.min(0.014, this.speed * 0.0002), Math.min(1, dt * 12));

    this.playerCar.updateVisuals({
      speed: this.speed,
      steer: this.steerAngle,
      braking: input.brake || input.handbrake,
      accelerating: input.accelerate && !this.fallingOff,
      roll: this.bodyRoll,
      pitch: this.bodyPitch,
      bounce: this.bounce,
      dt
    });

    // Update entities & AI
    this.closestPoliceDist = this.entities.update(phase, this.d, this.offsetX, this.speed, dt, this.totalTime);

    // Collision Checks
    if (!this.fallingOff) {
      checkCollisions({
        playerX,
        playerY: this.y,
        playerZ,
        playerD: this.d,
        playerRoadY: newRoad.elevationY,
        entities: this.entities,
        onCoin: () => {
          this.scoring.addCoin();
          this.audio.playCoin();
          if (this.ui.onPopup) this.ui.onPopup('+120 COIN', '#ffd54f');
        },
        onRamp: () => {
          this.vy = Math.max(12.5, Math.min(18.5, this.speed * 0.34));
          this.isAirborne = true;
          this.airTime = 0;
          this.audio.playJump();
          if (this.ui.onPopup) this.ui.onPopup('🚀 LAUNCH!', '#00e5ff');
        },
        onObstacleHit: (obs) => {
          if (!obs.isCone) {
            this.speed *= 0.62;
          } else {
            this.speed *= 0.88;
            obs.group.rotation.x = Math.PI * 0.45;
            obs.group.position.y += 0.25;
          }
          this._applyDamage(obs.damage, obs.isCone ? 'CONE HIT!' : 'CRASH!');
        },
        onVehicleHit: (veh, kind, dmg) => {
          this.speed *= kind === 'ai' ? 0.82 : 0.56;
          // Push slightly sideways away from vehicle center
          const vx = kind === 'ai' ? veh.root.position.x : veh.group.position.x;
          this.lateralVel += (playerX >= vx ? 10 : -10);
          this._applyDamage(dmg, kind === 'police' ? 'RAMMED BY POLICE!' : kind === 'ai' ? 'BUMP!' : 'COLLISION!');
        }
      });
    }

    // Score & Speed Tracking
    const kmh = Math.max(0, Math.round(this.speed * 3.6));
    this.scoring.updateDistance(this.d);
    this.scoring.updateTopSpeed(kmh);
    if (phase.missionType === 'speed' && kmh >= phase.targetSpeedKmh && !this.speedTargetMet) {
      this.speedTargetMet = true;
      if (this.ui.onPopup) this.ui.onPopup(`TARGET ${phase.targetSpeedKmh} KM/H HIT!`, '#00e676');
    }

    // Update environment & camera
    this.env.update(this.playerCar.root.position, dt);
    this.camCtrl.updateGameplay({
      carPos: this.playerCar.root.position,
      roadYaw,
      steer: this.steerAngle,
      speedRatio: Math.max(0, this.speed) / effectiveMaxSpeed,
      airborneHeight: Math.max(0, this.y - newRoad.elevationY),
      dt
    });

    // Update audio engine
    const sirenLevel = phase.policeCount ? THREE.MathUtils.clamp(1 - this.closestPoliceDist / 48, 0.2, 1.0) : 0;
    this.audio.updateEngine(
      Math.max(0, this.speed) / effectiveMaxSpeed,
      input.brake,
      isDrifting,
      input.accelerate,
      sirenLevel,
      dt
    );

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);

    // Push live HUD state
    if (this.ui.onHUDUpdate) {
      const raceInfo = this.entities.getRacePosition(this.d);
      this.ui.onHUDUpdate({
        phase,
        kmh,
        speedRatio: Math.max(0, this.speed) / effectiveMaxSpeed,
        gear: Math.min(6, Math.max(1, Math.ceil((kmh + 1) / 48))),
        distance: Math.round(this.d),
        length: phase.length,
        timeRemaining: this.timeRemaining,
        score: this.scoring.liveScore,
        coins: this.scoring.coinsCollected,
        stunts: this.scoring.stuntCount,
        topSpeed: this.scoring.topSpeedKmh,
        speedTargetMet: this.speedTargetMet,
        healthPct: (this.health / this.maxHealth) * 100,
        isDrifting,
        hitFlash: this.hitFlash,
        raceInfo,
        aiProgress: this.entities.aiRacers.map((r) => ({
          pct: THREE.MathUtils.clamp((r.d / phase.length) * 100, 0, 100),
          color: r.color
        })),
        policeWarning: phase.policeCount && this.closestPoliceDist < 12,
        bridgeWarning: Boolean(phase.fallOffEdges && newRoad.isNarrow)
      });
    }

    // Check Finish Line!
    if (this.d >= phase.length && !this.fallingOff) {
      this._triggerPhaseComplete();
    }
  }
}
