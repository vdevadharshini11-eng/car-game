import * as THREE from 'three';

export const PAINT_COLORS = [
  { name: 'Velocity Red', hex: '#e53935' },
  { name: 'Cyber Cyan', hex: '#00b8d4' },
  { name: 'Solar Gold', hex: '#ffb300' },
  { name: 'Emerald Pulse', hex: '#00c853' },
  { name: 'Obsidian Black', hex: '#1c212b' },
  { name: 'Glacier White', hex: '#eef3f8' },
  { name: 'Hyper Violet', hex: '#aa00ff' },
  { name: 'Sunset Orange', hex: '#ff5722' }
];

export const CARS = [
  {
    id: 'apex-gt',
    name: 'Apex GT',
    short: 'GT',
    tag: 'BALANCED',
    cost: 0,
    desc: 'Razor-sharp wedge coupe tuned for crisp cornering and effortless control.',
    style: 'coupe',
    stats: { speed: 74, accel: 76, handling: 82, armor: 74 },
    maxSpeed: 64,       // m/s (~230 km/h)
    accelRate: 30,
    brakeRate: 46,
    handling: 1.0,
    maxHealth: 100
  },
  {
    id: 'vortex-rs',
    name: 'Vortex RS',
    short: 'RS',
    tag: 'TRACK WEAPON',
    cost: 400,
    desc: 'Widebody GT racer with a towering rear wing and blistering corner exit speed.',
    style: 'gt',
    stats: { speed: 82, accel: 86, handling: 88, armor: 70 },
    maxSpeed: 70,       // ~252 km/h
    accelRate: 36,
    brakeRate: 50,
    handling: 1.12,
    maxHealth: 96
  },
  {
    id: 'titan-x',
    name: 'Titan X',
    short: 'TX',
    tag: 'HEAVY ARMOR',
    cost: 800,
    desc: 'Armored hyper-muscle beast built to shrug off heavy traffic and collisions.',
    style: 'muscle',
    stats: { speed: 84, accel: 82, handling: 76, armor: 96 },
    maxSpeed: 72,       // ~259 km/h
    accelRate: 34,
    brakeRate: 48,
    handling: 0.96,
    maxHealth: 140
  },
  {
    id: 'spectre-v12',
    name: 'Spectre V12',
    short: 'V12',
    tag: 'TOP SPEED',
    cost: 1500,
    desc: 'Low-slung V12 hypercar engineered to shatter speed records with surgical aero.',
    style: 'hyper',
    stats: { speed: 94, accel: 90, handling: 86, armor: 82 },
    maxSpeed: 79,       // ~284 km/h
    accelRate: 40,
    brakeRate: 56,
    handling: 1.1,
    maxHealth: 112
  },
  {
    id: 'chronos-neon',
    name: 'Chronos Neon',
    short: 'CN',
    tag: 'PROTOTYPE',
    cost: 2500,
    desc: 'Championship-grade cyber prototype with neon underglow and active aero.',
    style: 'neon',
    stats: { speed: 100, accel: 98, handling: 96, armor: 92 },
    maxSpeed: 86,       // ~310 km/h
    accelRate: 46,
    brakeRate: 62,
    handling: 1.2,
    maxHealth: 128
  }
];

export function getCarSpec(carId) {
  return CARS.find((c) => c.id === carId) || CARS[0];
}

function createWheel(radius = 0.36, width = 0.28, caliperColor = 0xff3d57, neonRim = false) {
  const pivot = new THREE.Group();
  const spinGroup = new THREE.Group();
  pivot.add(spinGroup);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    roughness: 0.9,
    metalness: 0.08
  });
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinGroup.add(tire);

  const rimMat = new THREE.MeshStandardMaterial({
    color: neonRim ? 0x00e5ff : 0xc8d2de,
    emissive: neonRim ? 0x0088aa : 0x000000,
    emissiveIntensity: neonRim ? 0.8 : 0,
    roughness: 0.24,
    metalness: 0.88
  });
  const rimGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.02, 14);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  spinGroup.add(rim);

  // Dark inner hub + 5 alloy spokes so rotation is unmistakable
  const hubGeo = new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, width + 0.05, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.4, metalness: 0.7 });
  spinGroup.add(new THREE.Mesh(hubGeo, hubMat));

  const spokeGeo = new THREE.BoxGeometry(width + 0.035, radius * 1.24, 0.045);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    spinGroup.add(spoke);
  }

  // Brake caliper attached to non-spinning pivot
  const calGeo = new THREE.BoxGeometry(width * 0.5, 0.14, 0.12);
  const calMat = new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.35, metalness: 0.5 });
  const cal = new THREE.Mesh(calGeo, calMat);
  cal.position.set(0, 0.05, radius * 0.42);
  pivot.add(cal);

  return { pivot, spinGroup };
}

export function createPlayerCar(carSpec, paintHex = '#e53935', enableHeadlightBeams = false) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group(); // Tilts for pitch, roll, suspension bounce
  root.add(bodyPivot);

  const isNeon = carSpec.style === 'neon';
  const isMuscle = carSpec.style === 'muscle';
  const isHyper = carSpec.style === 'hyper';
  const isGT = carSpec.style === 'gt';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintHex),
    metalness: 0.58,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    metalness: 0.4,
    roughness: 0.45
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    metalness: 0.95,
    roughness: 0.12
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x142238,
    metalness: 0.25,
    roughness: 0.06,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x181b24,
    roughness: 0.85,
    metalness: 0.1
  });

  const width = isMuscle ? 2.12 : 1.98;
  const length = isHyper ? 4.68 : 4.46;
  const bodyHeight = isMuscle ? 0.62 : 0.48;

  // Lower main chassis
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(width, bodyHeight, length),
    bodyMat
  );
  chassis.position.set(0, 0.56, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyPivot.add(chassis);

  // Dark side skirts & underbody splitter
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.08, 0.14, length + 0.12),
    carbonMat
  );
  splitter.position.set(0, 0.3, 0);
  splitter.castShadow = true;
  bodyPivot.add(splitter);

  // Sculpted front hood wedge
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.14, 0.22, 1.55),
    bodyMat
  );
  hood.position.set(0, 0.8, -1.35);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  bodyPivot.add(hood);

  // Front racing stripe / intake accent
  const stripeMat = new THREE.MeshStandardMaterial({
    color: isNeon ? 0x00e5ff : 0xf4f7fb,
    emissive: isNeon ? 0x0099cc : 0x000000,
    emissiveIntensity: isNeon ? 0.7 : 0,
    roughness: 0.3,
    metalness: 0.5
  });
  if (isGT || isMuscle || isNeon) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, length * 0.94), stripeMat);
    stripe.position.set(0, isMuscle ? 0.89 : 0.81, -0.02);
    bodyPivot.add(stripe);
  }

  // Front bumper + grille
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.28, 0.26),
    carbonMat
  );
  frontBumper.position.set(0, 0.39, -length / 2 - 0.02);
  bodyPivot.add(frontBumper);

  const frontLip = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, 0.06, 0.34),
    isNeon ? stripeMat : carbonMat
  );
  frontLip.position.set(0, 0.24, -length / 2 - 0.08);
  bodyPivot.add(frontLip);

  // Rear bumper + diffuser
  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.32, 0.24),
    carbonMat
  );
  rearBumper.position.set(0, 0.4, length / 2 + 0.02);
  bodyPivot.add(rearBumper);

  // Exhaust pipes (quad on hyper/muscle, twin otherwise)
  const exhaustXs = isHyper || isMuscle ? [-0.62, -0.44, 0.44, 0.62] : [-0.52, 0.52];
  const exhaustFlames = [];
  const exhaustGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.065, 0.55, 8);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: isNeon ? 0x00e5ff : 0xff9100,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  for (const ex of exhaustXs) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(ex, 0.33, length / 2 + 0.12);
    bodyPivot.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.33, length / 2 + 0.44);
    bodyPivot.add(flame);
    exhaustFlames.push(flame);
  }

  // Interior tub (seats, dash, steering wheel) visible through transparent glass
  const cabinZ = 0.24;
  const seatGeo = new THREE.BoxGeometry(0.46, 0.42, 0.38);
  for (const sx of [-0.4, 0.4]) {
    const seat = new THREE.Mesh(seatGeo, interiorMat);
    seat.position.set(sx, 0.96, cabinZ + 0.18);
    seat.rotation.x = -0.18;
    bodyPivot.add(seat);
  }
  const dash = new THREE.Mesh(new THREE.BoxGeometry(width - 0.38, 0.2, 0.32), interiorMat);
  dash.position.set(0, 0.96, cabinZ - 0.55);
  bodyPivot.add(dash);

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.02, 6, 12),
    carbonMat
  );
  steeringWheel.position.set(-0.4, 1.03, cabinZ - 0.35);
  bodyPivot.add(steeringWheel);

  // Transparent cabin glass canopy
  const cabinWidth = width - 0.28;
  const cabinHeight = isMuscle ? 0.54 : 0.46;
  const cabinLength = isHyper ? 2.0 : 1.85;
  const cabinGlass = new THREE.Mesh(
    new THREE.BoxGeometry(cabinWidth, cabinHeight, cabinLength),
    glassMat
  );
  cabinGlass.position.set(0, 1.02, cabinZ);
  bodyPivot.add(cabinGlass);

  // Solid painted roof cap + A/C pillars
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(cabinWidth - 0.06, 0.09, cabinLength * 0.68),
    bodyMat
  );
  roof.position.set(0, 1.02 + cabinHeight / 2 + 0.02, cabinZ + 0.04);
  roof.castShadow = true;
  bodyPivot.add(roof);

  // Sloped windshield panel
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(cabinWidth - 0.04, 0.54, 0.06),
    glassMat
  );
  windshield.position.set(0, 1.02, cabinZ - cabinLength / 2 - 0.14);
  windshield.rotation.x = 0.72;
  bodyPivot.add(windshield);

  // Sloped rear fastback window
  const rearWindow = new THREE.Mesh(
    new THREE.BoxGeometry(cabinWidth - 0.04, 0.6, 0.06),
    glassMat
  );
  rearWindow.position.set(0, 1.0, cabinZ + cabinLength / 2 + 0.16);
  rearWindow.rotation.x = -0.82;
  bodyPivot.add(rearWindow);

  // Hypercar dorsal fin / Muscle roof scoop
  if (isHyper || isNeon) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.95), bodyMat);
    fin.position.set(0, 1.18, 1.4);
    bodyPivot.add(fin);
  }
  if (isMuscle) {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.65), carbonMat);
    scoop.position.set(0, 0.98, -1.1);
    bodyPivot.add(scoop);
  }

  // Side mirrors
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.06), carbonMat);
    stalk.position.set(side * (width / 2 - 0.05), 0.9, -0.58);
    bodyPivot.add(stalk);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.1), bodyMat);
    mirror.position.set(side * (width / 2 + 0.08), 0.94, -0.58);
    bodyPivot.add(mirror);
  }

  // Wheel arch flares
  const flareGeo = new THREE.BoxGeometry(0.16, 0.28, 0.98);
  const wheelZFront = -1.36;
  const wheelZRear = 1.32;
  for (const sx of [-1, 1]) {
    for (const wz of [wheelZFront, wheelZRear]) {
      const flare = new THREE.Mesh(flareGeo, bodyMat);
      flare.position.set(sx * (width / 2 + 0.01), 0.56, wz);
      bodyPivot.add(flare);
    }
  }

  // Rear Spoiler / GT Wing
  const wingY = isGT || isNeon ? 1.24 : 1.0;
  const wingWidth = isGT || isNeon ? width + 0.18 : width - 0.12;
  const wingMat = isGT || isNeon ? carbonMat : bodyMat;
  for (const sx of [-0.62, 0.62]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, wingY - 0.78, 0.18), carbonMat);
    strut.position.set(sx, 0.78 + (wingY - 0.78) / 2, length / 2 - 0.28);
    strut.rotation.x = 0.2;
    bodyPivot.add(strut);
  }
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(wingWidth, 0.06, 0.34), wingMat);
  wingBlade.position.set(0, wingY, length / 2 - 0.18);
  wingBlade.rotation.x = 0.12;
  wingBlade.castShadow = true;
  bodyPivot.add(wingBlade);

  if (isGT || isNeon) {
    for (const sx of [-wingWidth / 2, wingWidth / 2]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.42), isNeon ? stripeMat : bodyMat);
      endplate.position.set(sx, wingY - 0.02, length / 2 - 0.18);
      bodyPivot.add(endplate);
    }
  }

  // Front LED Headlights
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: isNeon ? 0x00e5ff : 0xfff6d5,
    emissiveIntensity: 2.2,
    roughness: 0.1
  });
  const hlGeo = new THREE.BoxGeometry(0.46, 0.11, 0.08);
  for (const sx of [-0.64, 0.64]) {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(sx, 0.6, -length / 2 - 0.01);
    bodyPivot.add(hl);
  }

  // Rear Brake / Tail Lights (dynamic emissive intensity!)
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xaa0014,
    emissive: 0xff1744,
    emissiveIntensity: 0.9,
    roughness: 0.15
  });
  const tailGeo = isHyper || isNeon
    ? new THREE.BoxGeometry(width - 0.28, 0.09, 0.07)
    : new THREE.BoxGeometry(0.5, 0.12, 0.07);
  if (isHyper || isNeon) {
    const bar = new THREE.Mesh(tailGeo, brakeMat);
    bar.position.set(0, 0.63, length / 2 + 0.02);
    bodyPivot.add(bar);
  } else {
    for (const sx of [-0.64, 0.64]) {
      const tl = new THREE.Mesh(tailGeo, brakeMat);
      tl.position.set(sx, 0.62, length / 2 + 0.02);
      bodyPivot.add(tl);
    }
  }

  // Underglow strip for Chronos Neon
  let underglow = null;
  if (isNeon) {
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    underglow = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.7, length + 0.6), glowMat);
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.06;
    bodyPivot.add(underglow);
  }

  // Volumetric headlight beam cones + real SpotLight for dark/rain/snow/neon phases
  const beamGroup = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: isNeon ? 0x99f3ff : 0xfff3cc,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const beamGeo = new THREE.ConeGeometry(2.1, 16, 16, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.64, 0.64]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(sx, 0.52, -length / 2 - 8);
    beamGroup.add(beam);
  }

  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, 0.1, -24);
  root.add(spotTarget);

  const spotLight = new THREE.SpotLight(isNeon ? 0x80f0ff : 0xfff5d6, 3.2, 55, Math.PI / 5, 0.55, 1.3);
  spotLight.position.set(0, 1.0, -length / 2);
  spotLight.target = spotTarget;
  root.add(spotLight);

  beamGroup.visible = enableHeadlightBeams;
  spotLight.visible = enableHeadlightBeams;
  bodyPivot.add(beamGroup);

  // 4 Rotating Wheels (front two steer!)
  const wheelRadius = isMuscle ? 0.4 : 0.36;
  const wheelX = width / 2 + 0.01;
  const frontLeft = createWheel(wheelRadius, 0.28, isNeon ? 0x00e5ff : 0xff3d57, isNeon);
  const frontRight = createWheel(wheelRadius, 0.28, isNeon ? 0x00e5ff : 0xff3d57, isNeon);
  const rearLeft = createWheel(wheelRadius, 0.32, isNeon ? 0x00e5ff : 0xff3d57, isNeon);
  const rearRight = createWheel(wheelRadius, 0.32, isNeon ? 0x00e5ff : 0xff3d57, isNeon);

  frontLeft.pivot.position.set(-wheelX, wheelRadius, wheelZFront);
  frontRight.pivot.position.set(wheelX, wheelRadius, wheelZFront);
  rearLeft.pivot.position.set(-wheelX, wheelRadius, wheelZRear);
  rearRight.pivot.position.set(wheelX, wheelRadius, wheelZRear);

  root.add(frontLeft.pivot, frontRight.pivot, rearLeft.pivot, rearRight.pivot);

  const wheels = [frontLeft, frontRight, rearLeft, rearRight];

  return {
    root,
    bodyPivot,
    bodyMat,
    brakeMat,
    headlightMat,
    beamGroup,
    spotLight,
    exhaustFlames,
    flameMat,
    underglow,
    frontWheels: [frontLeft, frontRight],
    allWheels: wheels,
    wheelRadius,
    setPaintColor(hex) {
      bodyMat.color.set(hex);
    },
    setHeadlights(on) {
      beamGroup.visible = on;
      spotLight.visible = on;
      headlightMat.emissiveIntensity = on ? 3.2 : 1.4;
    },
    updateVisuals({ speed, steer, braking, accelerating, roll, pitch, bounce, dt }) {
      const spinDelta = (speed / wheelRadius) * dt;
      for (const w of wheels) {
        w.spinGroup.rotation.x -= spinDelta;
      }
      for (const fw of [frontLeft, frontRight]) {
        fw.pivot.rotation.y = THREE.MathUtils.clamp(-steer * 0.42, -0.45, 0.45);
      }
      brakeMat.emissiveIntensity = braking ? 4.2 : 0.85;
      flameMat.opacity = accelerating && speed > 18 ? (0.45 + Math.random() * 0.45) : 0;
      const flameScale = accelerating && speed > 18 ? 0.85 + Math.random() * 0.7 : 0.1;
      for (const fl of exhaustFlames) {
        fl.scale.set(1, 1, flameScale);
      }
      bodyPivot.rotation.z = roll;
      bodyPivot.rotation.x = pitch;
      bodyPivot.position.y = bounce;
    }
  };
}

export function createTrafficVehicle(kind = 'sedan', colorHex = null, headlightsOn = false) {
  const group = new THREE.Group();
  const palette = [0x3b82f6, 0xeab308, 0xef4444, 0xf1f5f9, 0x64748b, 0x10b981, 0xf97316];
  const color = colorHex || palette[Math.floor(Math.random() * palette.length)];

  const dims = {
    sedan: { w: 1.88, h: 0.56, l: 4.15, cabH: 0.5, cabL: 2.0 },
    suv:   { w: 2.02, h: 0.76, l: 4.5, cabH: 0.62, cabL: 2.7 },
    taxi:  { w: 1.9, h: 0.58, l: 4.2, cabH: 0.52, cabL: 2.1 },
    truck: { w: 2.28, h: 2.05, l: 6.4, cabH: 1.4, cabL: 1.8 },
    bus:   { w: 2.42, h: 2.45, l: 8.6, cabH: 0, cabL: 0 }
  }[kind] || { w: 1.88, h: 0.56, l: 4.15, cabH: 0.5, cabL: 2.0 };

  const bodyMat = new THREE.MeshStandardMaterial({
    color: kind === 'taxi' ? 0xfacc15 : color,
    roughness: 0.35,
    metalness: 0.45
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1b283c,
    roughness: 0.15,
    metalness: 0.5
  });

  if (kind === 'truck') {
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w, dims.h, dims.l - 1.9),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 })
    );
    cargo.position.set(0, 0.48 + dims.h / 2, 0.9);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    group.add(cargo);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.1, dims.cabH, dims.cabL), bodyMat);
    cab.position.set(0, 0.48 + dims.cabH / 2, -dims.l / 2 + 0.9);
    cab.castShadow = true;
    group.add(cab);

    const win = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.25, 0.55, 0.08), glassMat);
    win.position.set(0, 1.38, -dims.l / 2 - 0.01);
    group.add(win);
  } else if (kind === 'bus') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.l), bodyMat);
    hull.position.set(0, 0.45 + dims.h / 2, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    const band = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.04, 0.72, dims.l - 0.5), glassMat);
    band.position.set(0, 1.95, 0);
    group.add(band);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.l), bodyMat);
    body.position.set(0, 0.42 + dims.h / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.22, dims.cabH, dims.cabL), glassMat);
    cab.position.set(0, 0.42 + dims.h + dims.cabH / 2, 0.2);
    cab.castShadow = true;
    group.add(cab);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.28, 0.08, dims.cabL - 0.35), bodyMat);
    roof.position.set(0, 0.42 + dims.h + dims.cabH + 0.03, 0.2);
    group.add(roof);

    if (kind === 'taxi') {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd54f, emissiveIntensity: 0.9 })
      );
      sign.position.set(0, 0.42 + dims.h + dims.cabH + 0.15, 0.15);
      group.add(sign);
    }
  }

  // Wheels
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.9 });
  const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12);
  wGeo.rotateZ(Math.PI / 2);
  const wzs = kind === 'bus' ? [-2.7, 2.7] : kind === 'truck' ? [-2.1, 1.9] : [-1.28, 1.28];
  const wheels = [];
  for (const sx of [-1, 1]) {
    for (const wz of wzs) {
      const w = new THREE.Mesh(wGeo, wheelMat);
      w.position.set(sx * (dims.w / 2), 0.36, wz);
      group.add(w);
      wheels.push(w);
    }
  }

  // Lights
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff1744,
    emissive: 0xff1744,
    emissiveIntensity: headlightsOn ? 2.4 : 0.7
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8d6,
    emissive: 0xfff3c4,
    emissiveIntensity: headlightsOn ? 2.6 : 0.5
  });
  for (const sx of [-dims.w / 2 + 0.32, dims.w / 2 - 0.32]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), tailMat);
    tl.position.set(sx, 0.68, dims.l / 2 + 0.02);
    group.add(tl);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), headMat);
    hl.position.set(sx, 0.68, -dims.l / 2 - 0.02);
    group.add(hl);
  }

  return { group, wheels, width: dims.w, length: dims.l, height: dims.h + 1.1 };
}

export function createPoliceCar() {
  const car = createTrafficVehicle('sedan', 0x111827, true);
  // White door panel
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.44, 1.75),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.4 })
  );
  door.position.set(0, 0.72, 0.05);
  car.group.add(door);

  // Flashing red & blue roof lightbar
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x00b0ff });
  const redBar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.22), redMat);
  redBar.position.set(-0.32, 1.62, 0.15);
  const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.22), blueMat);
  blueBar.position.set(0.32, 1.62, 0.15);
  car.group.add(redBar, blueBar);

  const sirenLight = new THREE.PointLight(0xff1744, 3.2, 18);
  sirenLight.position.set(0, 2.2, 0);
  car.group.add(sirenLight);

  car.redBar = redBar;
  car.blueBar = blueBar;
  car.redMat = redMat;
  car.blueMat = blueMat;
  car.sirenLight = sirenLight;
  return car;
}

export function createAIRacer(colorHex, numberIndex = 1) {
  const spec = CARS[numberIndex % CARS.length];
  const car = createPlayerCar(spec, colorHex, false);
  car.setHeadlights(false);
  return {
    ...car,
    width: 2.0,
    length: 4.5
  };
}

export function disposeObjectTree(object) {
  if (!object) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  object.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        materials.add(m);
        if (m.map) textures.add(m.map);
        if (m.roughnessMap) textures.add(m.roughnessMap);
        if (m.bumpMap) textures.add(m.bumpMap);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}
