import * as THREE from 'three';
import { sampleRoad } from './levels.js';
import { createTrafficVehicle, createPoliceCar, createAIRacer, disposeObjectTree } from './car.js';

export class EntityManager {
  constructor(scene) {
    this.scene = scene;
    this.root = null;
    this.coins = [];
    this.obstacles = [];
    this.ramps = [];
    this.traffic = [];
    this.police = [];
    this.aiRacers = [];
  }

  clear() {
    if (this.root) {
      this.scene.remove(this.root);
      disposeObjectTree(this.root);
      this.root = null;
    }
    this.coins = [];
    this.obstacles = [];
    this.ramps = [];
    this.traffic = [];
    this.police = [];
    this.aiRacers = [];
  }

  populate(phase) {
    this.clear();
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this._spawnCoins(phase);
    this._spawnRamps(phase);
    this._spawnObstacles(phase);
    this._spawnTraffic(phase);
    this._spawnPolice(phase);
    this._spawnAIRacers(phase);
  }

  _spawnCoins(phase) {
    const coinGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.18, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      emissive: 0xff9800,
      emissiveIntensity: 0.72,
      metalness: 0.85,
      roughness: 0.2
    });

    const count = phase.coinCount || 24;
    const spacing = (phase.length - 120) / count;
    let lane = 0;

    for (let i = 0; i < count; i++) {
      const d = 70 + i * spacing;
      const s = sampleRoad(phase, d);
      if (i % 4 === 0) {
        lane = (Math.random() - 0.5) * (s.width - 5.2);
      }
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.set(s.centerX + lane, s.elevationY + 1.25, -d);
      mesh.rotation.y = i * 0.4;
      this.root.add(mesh);

      this.coins.push({
        mesh,
        d,
        baseY: s.elevationY + 1.25,
        collected: false,
        radius: 1.5
      });
    }

    // Extra floating coin arcs above jump ramps!
    if (phase.ramps) {
      for (const rd of phase.ramps) {
        for (let k = 1; k <= 3; k++) {
          const cd = rd + k * 11;
          const s = sampleRoad(phase, cd);
          const cy = s.elevationY + 3.2 + Math.sin((k / 4) * Math.PI) * 3.0;
          const mesh = new THREE.Mesh(coinGeo, coinMat);
          mesh.position.set(s.centerX, cy, -cd);
          this.root.add(mesh);
          this.coins.push({
            mesh,
            d: cd,
            baseY: cy,
            collected: false,
            radius: 2.2
          });
        }
      }
    }
  }

  _spawnRamps(phase) {
    if (!phase.ramps || !phase.ramps.length) return;

    const rampMat = new THREE.MeshStandardMaterial({
      color: 0xffb300,
      emissive: 0x995500,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.55
    });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x11161f });

    for (const d of phase.ramps) {
      const s = sampleRoad(phase, d);
      const group = new THREE.Group();
      const width = 5.2;
      const length = 9.0;
      const height = 2.0;

      // Wedge ramp mesh
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(length, 0);
      shape.lineTo(0, height);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
      geo.rotateY(-Math.PI / 2);
      geo.translate(width / 2, 0, -length / 2);

      const wedge = new THREE.Mesh(geo, rampMat);
      wedge.castShadow = true;
      wedge.receiveShadow = true;
      group.add(wedge);

      // Glowing launch chevrons on top surface
      const chev = new THREE.Mesh(new THREE.BoxGeometry(width - 0.6, 0.08, 0.65), stripeMat);
      chev.position.set(0, height * 0.55, 0);
      chev.rotation.x = Math.atan2(height, length);
      group.add(chev);

      group.position.set(s.centerX, s.elevationY, -d);
      this.root.add(group);

      this.ramps.push({
        group,
        d,
        offsetX: 0,
        width,
        length,
        height,
        triggered: false
      });
    }
  }

  _createObstacleMesh(type) {
    const group = new THREE.Group();
    if (type === 'cone') {
      const mat = new THREE.MeshStandardMaterial({ color: 0xff5722, roughness: 0.6 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.05, 8), mat);
      cone.position.y = 0.52;
      cone.castShadow = true;
      group.add(cone);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.28, 0.2, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      band.position.y = 0.55;
      group.add(band);
      return { group, width: 1.0, length: 1.0, damage: 7, isCone: true };
    }
    if (type === 'barrel') {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 1.25, 12),
        new THREE.MeshStandardMaterial({ color: 0xe65100, roughness: 0.45, metalness: 0.3 })
      );
      barrel.position.y = 0.62;
      barrel.castShadow = true;
      group.add(barrel);
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.57, 0.57, 0.25, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      stripe.position.y = 0.72;
      group.add(stripe);
      return { group, width: 1.15, length: 1.15, damage: 12 };
    }
    if (type === 'rock') {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.95, 0),
        new THREE.MeshStandardMaterial({ color: 0x7d7670, roughness: 0.94 })
      );
      rock.scale.set(1.2, 0.85, 1.0);
      rock.position.y = 0.65;
      rock.castShadow = true;
      group.add(rock);
      return { group, width: 2.0, length: 1.8, damage: 18 };
    }
    if (type === 'neonBarrier' || type === 'movingBarrier') {
      const isMoving = type === 'movingBarrier';
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.15, 0.72),
        new THREE.MeshStandardMaterial({
          color: isMoving ? 0xff1744 : 0xff2cdf,
          emissive: isMoving ? 0xd50000 : 0xaa00ff,
          emissiveIntensity: 1.2,
          roughness: 0.3,
          metalness: 0.5
        })
      );
      bar.position.y = 0.58;
      bar.castShadow = true;
      group.add(bar);
      return { group, width: 3.8, length: 0.8, damage: 22, moving: isMoving };
    }
    // Concrete / Construction barrier
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.15, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.85 })
    );
    block.position.y = 0.58;
    block.castShadow = true;
    group.add(block);
    const hazard = new THREE.Mesh(
      new THREE.BoxGeometry(3.44, 0.28, 0.88),
      new THREE.MeshBasicMaterial({ color: 0xffab00 })
    );
    hazard.position.y = 0.95;
    group.add(hazard);
    return { group, width: 3.4, length: 0.9, damage: 18 };
  }

  _spawnObstacles(phase) {
    const count = phase.obstacleCount || 0;
    const types = phase.obstacleTypes || ['cone'];
    if (count === 0) return;

    const spacing = (phase.length - 160) / count;
    for (let i = 0; i < count; i++) {
      const d = 110 + i * spacing + (Math.random() - 0.5) * spacing * 0.4;
      // Avoid placing directly on jump ramps
      if (phase.ramps && phase.ramps.some((r) => Math.abs(r - d) < 30)) continue;

      const s = sampleRoad(phase, d);
      const type = types[i % types.length];
      const obs = this._createObstacleMesh(type);
      const maxOffset = Math.max(1.5, s.width / 2 - obs.width / 2 - 0.8);
      const offsetX = (Math.random() - 0.5) * maxOffset * 1.85;

      obs.group.position.set(s.centerX + offsetX, s.elevationY, -d);
      this.root.add(obs.group);

      this.obstacles.push({
        ...obs,
        d,
        baseOffsetX: offsetX,
        offsetX,
        hitCooldown: 0,
        movePhase: Math.random() * Math.PI * 2,
        moveAmp: obs.moving ? Math.max(2.2, maxOffset * 0.78) : 0
      });
    }
  }

  _spawnTraffic(phase) {
    const count = phase.trafficCount || 0;
    if (count === 0) return;

    const kinds = ['sedan', 'suv', 'taxi', 'truck', 'bus'];
    const lanes = phase.lanes || 3;
    const spacing = (phase.length - 100) / count;

    for (let i = 0; i < count; i++) {
      const d = 95 + i * spacing + (Math.random() - 0.5) * spacing * 0.3;
      const laneIdx = Math.floor(Math.random() * lanes);
      const s = sampleRoad(phase, d);
      const laneWidth = (s.width - 2.4) / lanes;
      const offsetX = -((s.width - 2.4) / 2) + laneWidth * (laneIdx + 0.5);

      const kind = kinds[Math.random() < 0.72 ? Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 2)];
      const veh = createTrafficVehicle(kind, null, phase.headlights);
      veh.group.position.set(s.centerX + offsetX, s.elevationY, -d);
      this.root.add(veh.group);

      this.traffic.push({
        ...veh,
        d,
        offsetX,
        speed: phase.trafficSpeed * (0.76 + Math.random() * 0.44),
        hitCooldown: 0
      });
    }
  }

  _spawnPolice(phase) {
    const count = phase.policeCount || 0;
    for (let i = 0; i < count; i++) {
      const police = createPoliceCar();
      const d = -18 - i * 16;
      const offsetX = i % 2 === 0 ? -3.4 : 3.4;
      police.group.position.set(offsetX, 0, -d);
      this.root.add(police.group);

      this.police.push({
        ...police,
        d,
        offsetX,
        speed: 32,
        flashTimer: i * 0.3,
        hitCooldown: 0
      });
    }
  }

  _spawnAIRacers(phase) {
    const count = phase.aiCount || 0;
    if (count === 0) return;

    const liveryColors = ['#00e5ff', '#ff5722', '#ffd54f', '#00e676', '#d500f9', '#f44336'];
    const skill = phase.aiSkill || 0.85;

    for (let i = 0; i < count; i++) {
      const color = liveryColors[i % liveryColors.length];
      const racer = createAIRacer(color, i + 1);
      const row = Math.floor(i / 2);
      const col = i % 2 === 0 ? -1 : 1;
      const startD = 12 + row * 12;
      const offsetX = col * (3.2 + (i % 2) * 0.4);
      const s = sampleRoad(phase, startD);

      racer.root.position.set(s.centerX + offsetX, s.elevationY, -startD);
      this.root.add(racer.root);

      this.aiRacers.push({
        ...racer,
        d: startD,
        offsetX,
        targetOffsetX: offsetX,
        laneTimer: 1.5 + Math.random() * 2,
        speed: 25,
        cruiseSpeed: (44 + skill * 22) * (0.9 + Math.random() * 0.16),
        hitCooldown: 0,
        color
      });
    }
  }

  update(phase, playerD, playerOffsetX, playerSpeed, dt, time) {
    // Animate coins
    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.2;
      c.mesh.position.y = c.baseY + Math.sin(time * 3.6 + c.d * 0.2) * 0.22;
    }

    // Animate moving obstacles
    for (const obs of this.obstacles) {
      if (obs.hitCooldown > 0) obs.hitCooldown -= dt;
      if (obs.moving) {
        obs.offsetX = Math.sin(time * 2.1 + obs.movePhase) * obs.moveAmp;
        const s = sampleRoad(phase, obs.d);
        obs.group.position.x = s.centerX + obs.offsetX;
      }
    }

    // Move traffic forward along the road curve
    for (const t of this.traffic) {
      if (t.hitCooldown > 0) t.hitCooldown -= dt;
      t.d += t.speed * dt;
      if (t.d > phase.length + 60) {
        t.d = 45;
      }
      const s = sampleRoad(phase, Math.max(0, Math.min(phase.length, t.d)));
      const maxOff = Math.max(1.2, s.width / 2 - t.width / 2 - 0.5);
      const clampedOff = THREE.MathUtils.clamp(t.offsetX, -maxOff, maxOff);
      t.group.position.set(s.centerX + clampedOff, s.elevationY, -t.d);
      t.group.rotation.y = -Math.atan(s.tangentX);
      for (const w of t.wheels) {
        w.rotation.x -= (t.speed / 0.36) * dt;
      }
    }

    // Police pursuit AI (actively chases & closes in on the player!)
    let closestPoliceDist = 999;
    for (const p of this.police) {
      if (p.hitCooldown > 0) p.hitCooldown -= dt;
      p.flashTimer += dt * 11;
      const flashRed = Math.sin(p.flashTimer) > 0;
      p.redMat.color.setHex(flashRed ? 0xff1744 : 0x33000a);
      p.blueMat.color.setHex(flashRed ? 0x001a33 : 0x00b0ff);
      p.sirenLight.color.setHex(flashRed ? 0xff1744 : 0x00b0ff);

      const gap = playerD - p.d;
      const targetSpeed = gap > 8
        ? Math.max(playerSpeed + 9, 46)
        : Math.max(playerSpeed - 1.2, 28);
      p.speed = THREE.MathUtils.lerp(p.speed, Math.min(72, targetSpeed), Math.min(1, dt * 3));
      p.d += p.speed * dt;
      // Gently steer toward player's lane
      const steerDir = playerOffsetX - p.offsetX;
      p.offsetX += Math.sign(steerDir) * Math.min(Math.abs(steerDir), 4.6 * dt);

      const s = sampleRoad(phase, Math.max(0, Math.min(phase.length, p.d)));
      const clamped = THREE.MathUtils.clamp(p.offsetX, -(s.width / 2 - 1.4), s.width / 2 - 1.4);
      p.offsetX = clamped;
      p.group.position.set(s.centerX + p.offsetX, s.elevationY, -p.d);
      p.group.rotation.y = -Math.atan(s.tangentX);
      for (const w of p.wheels) {
        w.rotation.x -= (p.speed / 0.36) * dt;
      }

      const dist = Math.hypot(gap, p.offsetX - playerOffsetX);
      if (dist < closestPoliceDist) closestPoliceDist = dist;
    }

    // AI Racing Opponents
    for (const r of this.aiRacers) {
      if (r.hitCooldown > 0) r.hitCooldown -= dt;
      // Rubber-banding keeps races exciting without feeling unfair
      const delta = playerD - r.d;
      const rubber = THREE.MathUtils.clamp(delta * 0.14, -7, 8);
      const desiredSpeed = Math.max(28, r.cruiseSpeed + rubber);
      r.speed = THREE.MathUtils.lerp(r.speed, desiredSpeed, Math.min(1, dt * 2.2));
      if (r.d < phase.length + 120) {
        r.d += r.speed * dt;
      }

      r.laneTimer -= dt;
      const s = sampleRoad(phase, Math.max(0, Math.min(phase.length, r.d)));
      if (r.laneTimer <= 0) {
        r.laneTimer = 1.8 + Math.random() * 2.6;
        const maxOff = s.width / 2 - 2.0;
        r.targetOffsetX = (Math.random() - 0.5) * maxOff * 1.65;
      }
      r.offsetX = THREE.MathUtils.lerp(r.offsetX, r.targetOffsetX, Math.min(1, dt * 2.0));

      r.root.position.set(s.centerX + r.offsetX, s.elevationY, -r.d);
      r.root.rotation.y = -Math.atan(s.tangentX);
      r.updateVisuals({
        speed: r.speed,
        steer: THREE.MathUtils.clamp((r.targetOffsetX - r.offsetX) * 0.25, -1, 1),
        braking: false,
        accelerating: true,
        roll: 0,
        pitch: 0,
        bounce: 0,
        dt
      });
    }

    return closestPoliceDist;
  }

  getRacePosition(playerD) {
    let pos = 1;
    for (const r of this.aiRacers) {
      if (r.d > playerD) pos++;
    }
    return { position: pos, total: this.aiRacers.length + 1 };
  }
}
