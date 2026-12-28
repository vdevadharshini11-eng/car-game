import * as THREE from 'three';

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.mode = 0; // 0 = chase, 1 = close chase, 2 = hood
    this.currentPos = new THREE.Vector3(0, 5, 11);
    this.currentLook = new THREE.Vector3(0, 1.2, -10);
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.orbitAngle = 0.65;
    this.orbitPitch = 0.28;
    this.orbitDistance = 7.4;
  }

  cycleMode() {
    this.mode = (this.mode + 1) % 3;
    return this.mode;
  }

  getModeName() {
    return ['CHASE', 'CLOSE', 'HOOD'][this.mode] || 'CHASE';
  }

  addShake(intensity = 0.45, duration = 0.28) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  rotateOrbit(deltaX, deltaY = 0) {
    this.orbitAngle -= deltaX * 0.008;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + deltaY * 0.005, 0.14, 0.65);
  }

  snapBehind(carPos, roadYaw = 0) {
    const offset = new THREE.Vector3(0, 4.4, 9.6);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), roadYaw);
    this.currentPos.copy(carPos).add(offset);
    const lookOffset = new THREE.Vector3(0, 1.3, -14);
    lookOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), roadYaw);
    this.currentLook.copy(carPos).add(lookOffset);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  updateOrbit(targetPos, dt, autoSpin = true, radius = 7.4, heightOffset = 1.1) {
    if (autoSpin) this.orbitAngle += dt * 0.38;
    this.orbitDistance = THREE.MathUtils.lerp(this.orbitDistance, radius, Math.min(1, dt * 4));
    const camX = targetPos.x + Math.sin(this.orbitAngle) * Math.cos(this.orbitPitch) * this.orbitDistance;
    const camY = targetPos.y + heightOffset + Math.sin(this.orbitPitch) * this.orbitDistance;
    const camZ = targetPos.z + Math.cos(this.orbitAngle) * Math.cos(this.orbitPitch) * this.orbitDistance;

    this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 8));
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 48, Math.min(1, dt * 5));
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(targetPos.x, targetPos.y + 0.85, targetPos.z);
  }

  updateGameplay({ carPos, roadYaw, steer, speedRatio, airborneHeight, dt }) {
    const configs = [
      { back: 9.2 + speedRatio * 2.2 + airborneHeight * 0.4, up: 4.1 + airborneHeight * 0.25, lookAhead: 16, lookUp: 1.3 },
      { back: 6.4 + speedRatio * 1.4, up: 2.8 + airborneHeight * 0.18, lookAhead: 18, lookUp: 1.2 },
      { back: -0.35, up: 1.48, lookAhead: 24, lookUp: 1.1 }
    ];
    const cfg = configs[this.mode];

    const backOffset = new THREE.Vector3(steer * (this.mode === 2 ? 0 : 1.1), cfg.up, cfg.back);
    backOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), roadYaw);
    const desiredPos = carPos.clone().add(backOffset);

    const lookOffset = new THREE.Vector3(steer * 2.4, cfg.lookUp, -cfg.lookAhead);
    lookOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), roadYaw);
    const desiredLook = carPos.clone().add(lookOffset);

    const followRate = this.mode === 2 ? 18 : 8.5;
    this.currentPos.lerp(desiredPos, 1 - Math.exp(-followRate * dt));
    this.currentLook.lerp(desiredLook, 1 - Math.exp(-11 * dt));

    // Apply impact shake
    const finalPos = this.currentPos.clone();
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      const amt = this.shakeIntensity * (this.shakeTimer / 0.28);
      finalPos.x += (Math.random() - 0.5) * amt;
      finalPos.y += (Math.random() - 0.5) * amt * 0.7;
    } else {
      this.shakeIntensity = 0;
    }

    // Dynamic FOV boost at high speed & jumps
    const targetFov = 58 + THREE.MathUtils.clamp(speedRatio, 0, 1.2) * 18 + Math.min(8, airborneHeight * 1.2);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();

    this.camera.position.copy(finalPos);
    this.camera.lookAt(this.currentLook);
  }
}
