import * as THREE from 'three';
import { sampleRoad } from './levels.js';
import { disposeObjectTree } from './car.js';

function makeRoadTexture(phase) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base road color
  ctx.fillStyle = phase.roadColor || '#333842';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt / sand / snow grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = Math.random() > 0.5 ? 255 : 0;
    const a = phase.envType === 'neon' ? 0.04 : 0.065;
    ctx.fillStyle = `rgba(${v},${v},${v},${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear lanes
  const lanes = phase.lanes || 3;
  const laneW = 468 / lanes;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let l = 0; l < lanes; l++) {
    const cx = 22 + l * laneW + laneW / 2;
    ctx.fillRect(cx - laneW * 0.25, 0, 12, 512);
    ctx.fillRect(cx + laneW * 0.25 - 12, 0, 12, 512);
  }

  // Outer edge strips
  const edgeColor = phase.envType === 'neon' ? '#ff2cdf'
    : phase.envType === 'championship' ? '#ffd54f'
    : phase.envType === 'construction' ? '#ff9800'
    : '#f0f4f8';
  ctx.fillStyle = edgeColor;
  ctx.fillRect(10, 0, 12, 512);
  ctx.fillRect(490, 0, 12, 512);

  // Checkered red/white racing curbs on circuit/championship
  if (phase.envType === 'circuit' || phase.envType === 'championship') {
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? '#e53935' : '#ffffff';
      ctx.fillRect(0, y, 12, 64);
      ctx.fillRect(500, y, 12, 64);
    }
  }

  // Lane divider dashes
  ctx.fillStyle = phase.lineColor || '#ffffff';
  for (let l = 1; l < lanes; l++) {
    const lx = 22 + l * laneW;
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(lx - 4, y + 18, 8, 72);
    }
  }

  // Glowing horizontal cyber grid lines on neon phase
  if (phase.envType === 'neon') {
    ctx.fillStyle = 'rgba(0, 229, 255, 0.28)';
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(22, y, 468, 3);
    }
  }

  // Wet puddle reflections for rain racing
  if (phase.envType === 'rain') {
    for (let i = 0; i < 6; i++) {
      const grad = ctx.createRadialGradient(
        Math.random() * 512, Math.random() * 512, 4,
        256, 256, 90
      );
      grad.addColorStop(0, 'rgba(150,210,255,0.16)');
      grad.addColorStop(1, 'rgba(150,210,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBuildingTexture(variant = 'day') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (variant === 'neon') {
    ctx.fillStyle = '#120a2e';
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 10; y < 250; y += 16) {
      for (let x = 8; x < 120; x += 18) {
        if (Math.random() > 0.35) {
          ctx.fillStyle = Math.random() > 0.5 ? '#00e5ff' : '#ff2cdf';
          ctx.fillRect(x, y, 10, 7);
        }
      }
    }
  } else if (variant === 'night') {
    ctx.fillStyle = '#101829';
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 10; y < 250; y += 18) {
      for (let x = 10; x < 118; x += 20) {
        if (Math.random() > 0.45) {
          ctx.fillStyle = Math.random() > 0.25 ? '#ffe082' : '#90caf9';
          ctx.fillRect(x, y, 11, 9);
        }
      }
    }
  } else {
    const shade = 120 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgb(${shade},${shade + 8},${shade + 18})`;
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 12; y < 248; y += 22) {
      for (let x = 10; x < 118; x += 22) {
        ctx.fillStyle = Math.random() > 0.3 ? '#3b5878' : '#7395b8';
        ctx.fillRect(x, y, 13, 12);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckeredTexture(text = 'FINISH') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      ctx.fillStyle = ((x / sq) + (y / sq)) % 2 === 0 ? '#ffffff' : '#11161f';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillRect(106, 26, 300, 76);
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 4;
  ctx.strokeRect(106, 26, 300, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class EnvironmentManager {
  constructor(scene) {
    this.scene = scene;
    this.root = null;
    this.showroom = null;
    this.weatherSystem = null;
    this.weatherType = 'clear';
    this.clouds = [];
    this.sunLight = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.waterMesh = null;
  }

  clear() {
    if (this.root) {
      this.scene.remove(this.root);
      disposeObjectTree(this.root);
      this.root = null;
    }
    if (this.showroom) {
      this.scene.remove(this.showroom);
      disposeObjectTree(this.showroom);
      this.showroom = null;
    }
    this.weatherSystem = null;
    this.weatherType = 'clear';
    this.clouds = [];
    this.sunLight = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.waterMesh = null;
  }

  buildShowroom() {
    this.clear();
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.scene.background = new THREE.Color(0x0a1020);
    this.scene.fog = new THREE.FogExp2(0x0a1020, 0.032);

    // Showroom studio lighting
    const hemi = new THREE.HemisphereLight(0x88ccff, 0x1a1f30, 1.0);
    this.root.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(8, 12, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 35;
    const d = 8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    this.root.add(keyLight);

    const rimLight = new THREE.PointLight(0x00e5ff, 4.5, 22);
    rimLight.position.set(-5.5, 3.5, -5.5);
    this.root.add(rimLight);

    const warmRim = new THREE.PointLight(0xffb300, 3.0, 20);
    warmRim.position.set(6, 2.5, 4);
    this.root.add(warmRim);

    // Reflective dark floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(36, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f1628, roughness: 0.28, metalness: 0.68 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.root.add(floor);

    // Turntable podium
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.7, 0.22, 48),
      new THREE.MeshStandardMaterial({ color: 0x192338, roughness: 0.3, metalness: 0.72 })
    );
    podium.position.y = -0.11;
    podium.receiveShadow = true;
    this.root.add(podium);

    // Glowing ring around turntable
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.48, 3.68, 64),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    this.root.add(ring);

    // Overhead studio light ring
    const ceilingRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.08, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0xd0efff })
    );
    ceilingRing.rotation.x = Math.PI / 2;
    ceilingRing.position.y = 5.4;
    this.root.add(ceilingRing);

    // Subtle background pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x151e34, roughness: 0.5, metalness: 0.5 });
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x00a8cc });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const x = Math.cos(ang) * 14;
      const z = Math.sin(ang) * 14;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10, 0.9), pillarMat);
      p.position.set(x, 5, z);
      p.lookAt(0, 5, 0);
      this.root.add(p);

      const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7.5, 0.96), stripMat);
      s.position.set(x, 4.5, z);
      s.lookAt(0, 4.5, 0);
      this.root.add(s);
    }

    this.showroom = this.root;
  }

  buildPhaseEnvironment(phase) {
    this.clear();
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.scene.background = new THREE.Color(phase.skyHorizon);
    this.scene.fog = new THREE.FogExp2(phase.fogColor, phase.fogDensity || 0.0024);

    // Gradient sky dome
    const skyGeo = new THREE.SphereGeometry(620, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(phase.skyTop) },
        horizonColor: { value: new THREE.Color(phase.skyHorizon) }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.4, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.65)), 1.0);
        }
      `
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.root.add(skyDome);
    this.skyDome = skyDome;

    // Stars for night / neon / championship
    if (phase.envType === 'night' || phase.envType === 'neon' || phase.envType === 'championship') {
      const starCount = 450;
      const pos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.44;
        const r = 420;
        pos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
        pos[i * 3 + 1] = Math.sin(phi) * r + 35;
        pos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, fog: false }));
      this.root.add(stars);
      this.stars = stars;
    }

    // Glowing Sun / Moon disc ahead on horizon
    const discColor = phase.envType === 'night' ? 0xe6f0ff
      : phase.envType === 'neon' ? 0xff2cdf
      : phase.envType === 'championship' ? 0xff8f00
      : 0xfff5c0;
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(phase.envType === 'neon' ? 52 : 28, 32),
      new THREE.MeshBasicMaterial({ color: discColor, fog: false })
    );
    sunDisc.position.set(120, 125, -480);
    this.root.add(sunDisc);
    this.sunDisc = sunDisc;

    // Lights
    this.ambientLight = new THREE.AmbientLight(0xd8e8ff, phase.ambientIntensity || 0.7);
    this.root.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(
      new THREE.Color(phase.skyHorizon),
      new THREE.Color(phase.groundColor),
      phase.envType === 'night' ? 0.35 : 0.65
    );
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(phase.sunColor || 0xffffff, phase.sunIntensity || 1.6);
    this.sunLight.position.set(45, 78, 30);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const sd = 48;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    this.root.add(this.sunLight);
    this.root.add(this.sunLight.target);

    // Ground or Ocean Water Plane
    const totalLen = phase.length + 700;
    if (phase.envType === 'bridge') {
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x0b6fa4,
        roughness: 0.16,
        metalness: 0.62
      });
      this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(1800, totalLen), waterMat);
      this.waterMesh.rotation.x = -Math.PI / 2;
      this.waterMesh.position.set(0, -14, -phase.length / 2);
      this.root.add(this.waterMesh);
    } else {
      const groundMat = new THREE.MeshStandardMaterial({
        color: phase.groundColor,
        roughness: phase.envType === 'snow' ? 0.72 : 0.94,
        metalness: phase.envType === 'neon' ? 0.5 : 0.02
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, totalLen), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.35, -phase.length / 2);
      ground.receiveShadow = true;
      this.root.add(ground);
    }

    // Build parametric 3D road ribbon
    this._buildRoadMesh(phase);

    // Start & Finish Gantries
    this._buildGantry(phase, 0, 'START', 0x00e5ff);
    this._buildGantry(phase, phase.length, phase.isFinale ? 'CHAMPIONSHIP' : 'FINISH', 0xffd54f);

    // Build roadside scenery matching phase theme
    this._buildScenery(phase);

    // Drifting sky clouds
    this._buildClouds(phase);

    // Weather particles (rain / snow / dust)
    this._buildWeather(phase);
  }

  _buildRoadMesh(phase) {
    const segLen = 8;
    const startD = -120;
    const endD = phase.length + 220;
    const steps = Math.ceil((endD - startD) / segLen);

    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const sidePositions = [];
    const sideIndices = [];

    for (let i = 0; i <= steps; i++) {
      const d = startD + i * segLen;
      const sample = sampleRoad(phase, Math.max(0, Math.min(phase.length, d)));
      const hw = sample.width / 2;
      const z = -d;
      const y = sample.elevationY + 0.02;

      positions.push(sample.centerX - hw, y, z);
      positions.push(sample.centerX + hw, y, z);
      normals.push(0, 1, 0, 0, 1, 0);
      const v = d / 26;
      uvs.push(0, v, 1, v);

      // Raised shoulder/deck underside
      sidePositions.push(sample.centerX - hw - 1.1, y - 0.14, z);
      sidePositions.push(sample.centerX + hw + 1.1, y - 0.14, z);
      sidePositions.push(sample.centerX - hw - 1.1, y - 1.2, z);
      sidePositions.push(sample.centerX + hw + 1.1, y - 1.2, z);

      if (i < steps) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);

        const sb = i * 4;
        // Shoulder top
        sideIndices.push(sb, sb + 1, sb + 4, sb + 1, sb + 5, sb + 4);
        // Outer walls
        sideIndices.push(sb, sb + 4, sb + 2, sb + 2, sb + 4, sb + 6);
        sideIndices.push(sb + 1, sb + 3, sb + 5, sb + 3, sb + 7, sb + 5);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const roadTex = makeRoadTexture(phase);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: phase.envType === 'rain' ? 0.18 : phase.envType === 'neon' ? 0.24 : phase.envType === 'snow' ? 0.52 : 0.8,
      metalness: phase.envType === 'rain' ? 0.42 : phase.envType === 'neon' ? 0.58 : 0.08
    });

    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.root.add(roadMesh);

    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePositions, 3));
    deckGeo.setIndex(sideIndices);
    deckGeo.computeVertexNormals();
    const deckMat = new THREE.MeshStandardMaterial({
      color: phase.envType === 'bridge' ? 0x455a64 : phase.envType === 'neon' ? 0x1d1240 : 0x555c68,
      roughness: 0.85
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.position.y = -0.04;
    deckMesh.receiveShadow = true;
    this.root.add(deckMesh);

    // Guardrails / neon strips along road (leave open on narrow bridge danger sections!)
    const railMat = new THREE.MeshStandardMaterial({
      color: phase.envType === 'neon' ? 0x00e5ff : phase.envType === 'championship' ? 0xffd54f : 0xcfd8dc,
      emissive: phase.envType === 'neon' ? 0x00b8d4 : phase.envType === 'championship' ? 0xaa6600 : 0x000000,
      emissiveIntensity: phase.envType === 'neon' ? 1.4 : phase.envType === 'championship' ? 0.55 : 0,
      roughness: 0.45,
      metalness: 0.65
    });

    const postGeo = new THREE.BoxGeometry(0.24, 0.9, 0.24);
    for (let d = 0; d <= phase.length; d += 18) {
      const s = sampleRoad(phase, d);
      if (s.isBridge && s.isNarrow) continue; // Open edge danger!
      if (phase.envType === 'park' && d % 36 !== 0) continue;

      for (const side of [-1, 1]) {
        const px = s.centerX + side * (s.width / 2 + 0.55);
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(px, s.elevationY + 0.42, -d);
        this.root.add(post);
      }
      if (phase.envType === 'mountain' || phase.envType === 'neon' || phase.envType === 'championship' || (phase.envType === 'bridge' && !s.isNarrow)) {
        const nextS = sampleRoad(phase, Math.min(phase.length, d + 18));
        if (!(nextS.isBridge && nextS.isNarrow)) {
          for (const side of [-1, 1]) {
            const x1 = s.centerX + side * (s.width / 2 + 0.55);
            const x2 = nextS.centerX + side * (nextS.width / 2 + 0.55);
            const dx = x2 - x1;
            const dy = nextS.elevationY - s.elevationY;
            const dz = -18;
            const len = Math.hypot(dx, dy, dz);
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, len), railMat);
            bar.position.set((x1 + x2) / 2, (s.elevationY + nextS.elevationY) / 2 + 0.72, -(d + 9));
            bar.lookAt(x2, nextS.elevationY + 0.72, -(d + 18));
            this.root.add(bar);
          }
        }
      }
    }
  }

  _buildGantry(phase, d, label, accentHex) {
    const s = sampleRoad(phase, d);
    const group = new THREE.Group();
    group.position.set(s.centerX, s.elevationY, -d);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1c2331, roughness: 0.4, metalness: 0.7 });
    const span = s.width + 2.6;
    const h = 8.4;

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, h, 0.95), pillarMat);
      p.position.set(side * (span / 2), h / 2, 0);
      p.castShadow = true;
      group.add(p);
    }

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(span + 0.8, 2.2, 0.5),
      new THREE.MeshStandardMaterial({
        map: makeCheckeredTexture(label),
        emissive: 0x222222
      })
    );
    banner.position.set(0, h - 0.6, 0);
    group.add(banner);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(span + 1.0, 0.22, 0.66),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    trim.position.set(0, h + 0.55, 0);
    group.add(trim);

    // Painted finish strip on asphalt
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(s.width, 2.4),
      new THREE.MeshBasicMaterial({ map: makeCheckeredTexture(label) })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.05;
    group.add(strip);

    this.root.add(group);
  }

  _buildScenery(phase) {
    const env = phase.envType;
    const isCity = env === 'city' || env === 'night' || env === 'rain';
    const isNeon = env === 'neon' || env === 'championship';
    const isDesert = env === 'desert';
    const isSnow = env === 'snow';
    const isMountain = env === 'mountain';
    const isBridge = env === 'bridge';
    const isCircuit = env === 'circuit' || env === 'championship';

    const buildingTex = isNeon
      ? makeBuildingTexture('neon')
      : env === 'night' || env === 'rain'
        ? makeBuildingTexture('night')
        : makeBuildingTexture('day');

    const bldgMat = new THREE.MeshStandardMaterial({
      map: buildingTex,
      roughness: isNeon ? 0.3 : 0.72,
      metalness: isNeon ? 0.6 : 0.2
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: isSnow ? 0xddecf7 : isMountain ? 0x2e5e32 : 0x3b8f3e,
      roughness: 0.85
    });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3b7a3d, roughness: 0.85 });
    const rockMat = new THREE.MeshStandardMaterial({
      color: isDesert ? 0xb56d42 : isSnow ? 0x9aaec2 : 0x6f757e,
      roughness: 0.92
    });
    const neonArchMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const neonArchMat2 = new THREE.MeshBasicMaterial({ color: 0xff2cdf });

    const step = isCity || isNeon ? 28 : isBridge ? 110 : 26;
    for (let d = 24; d < phase.length + 140; d += step) {
      const s = sampleRoad(phase, Math.min(phase.length, d));

      // Bridge suspension towers & cables
      if (isBridge) {
        const towerMat = new THREE.MeshStandardMaterial({ color: 0xd84315, roughness: 0.45, metalness: 0.6 });
        for (const side of [-1, 1]) {
          const tx = s.centerX + side * (s.width / 2 + 2.4);
          const tower = new THREE.Mesh(new THREE.BoxGeometry(1.4, 38, 1.4), towerMat);
          tower.position.set(tx, s.elevationY + 6, -d);
          this.root.add(tower);
        }
        const cross = new THREE.Mesh(new THREE.BoxGeometry(s.width + 6, 1.3, 1.2), towerMat);
        cross.position.set(s.centerX, s.elevationY + 21, -d);
        this.root.add(cross);
        continue;
      }

      // Streetlights on night / rain / city / neon / championship
      if ((isCity || isNeon || env === 'highway') && d % 56 === 0) {
        for (const side of [-1, 1]) {
          const lx = s.centerX + side * (s.width / 2 + 1.8);
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 0.14, 7.2, 6),
            new THREE.MeshStandardMaterial({ color: 0x3b4252 })
          );
          pole.position.set(lx, s.elevationY + 3.6, -d);
          this.root.add(pole);

          const lampColor = isNeon ? (side < 0 ? 0x00e5ff : 0xff2cdf) : 0xffe082;
          const lamp = new THREE.Mesh(
            new THREE.BoxGeometry(0.85, 0.2, 0.42),
            new THREE.MeshBasicMaterial({ color: lampColor })
          );
          lamp.position.set(lx - side * 0.45, s.elevationY + 7.2, -d);
          this.root.add(lamp);
        }
      }

      // Glowing cyber arches over neon / championship track
      if (isNeon && d % 112 === 0) {
        const archMat = (d / 112) % 2 === 0 ? neonArchMat : neonArchMat2;
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(s.width / 2 + 2.4, 0.28, 8, 32, Math.PI),
          archMat
        );
        arch.position.set(s.centerX, s.elevationY + 0.5, -d);
        this.root.add(arch);
      }

      for (const side of [-1, 1]) {
        const distOut = s.width / 2 + 9 + Math.random() * (isCity || isNeon ? 10 : 18);
        const x = s.centerX + side * distOut;
        const z = -d + (Math.random() - 0.5) * 10;

        if (isCity || isNeon) {
          const bw = 9 + Math.random() * 10;
          const bh = isNeon ? 24 + Math.random() * 58 : 16 + Math.random() * 44;
          const bd = 9 + Math.random() * 10;
          const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
          bldg.position.set(x, bh / 2 - 0.5, z);
          this.root.add(bldg);

          if (isNeon) {
            const edge = new THREE.Mesh(
              new THREE.BoxGeometry(bw + 0.3, 0.5, bd + 0.3),
              Math.random() > 0.5 ? neonArchMat : neonArchMat2
            );
            edge.position.set(x, bh - 1.2, z);
            this.root.add(edge);
          }
        } else if (isDesert) {
          if (Math.random() > 0.42) {
            // Saguaro cactus
            const ch = 3.2 + Math.random() * 3.4;
            const c = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, ch, 8), cactusMat);
            c.position.set(x, ch / 2 - 0.2, z);
            c.castShadow = true;
            this.root.add(c);
            const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 1.8, 7), cactusMat);
            arm.rotation.z = Math.PI / 2;
            arm.position.set(x + 0.85, ch * 0.62, z);
            this.root.add(arm);
          } else {
            // Desert boulder
            const r = 1.6 + Math.random() * 2.8;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
            rock.scale.set(1.2, 0.75, 1.0);
            rock.position.set(x, r * 0.4, z);
            this.root.add(rock);
          }
        } else if (env === 'construction') {
          if (Math.random() > 0.65) {
            const crane = new THREE.Mesh(
              new THREE.BoxGeometry(1.1, 24, 1.1),
              new THREE.MeshStandardMaterial({ color: 0xffa000, roughness: 0.5 })
            );
            crane.position.set(x + side * 6, 12, z);
            this.root.add(crane);
            const arm = new THREE.Mesh(
              new THREE.BoxGeometry(18, 0.9, 0.9),
              new THREE.MeshStandardMaterial({ color: 0xffa000, roughness: 0.5 })
            );
            arm.position.set(x + side * 2, 23, z);
            this.root.add(arm);
          } else {
            const pile = new THREE.Mesh(new THREE.BoxGeometry(5, 2.5, 4), rockMat);
            pile.position.set(x, 1.0, z);
            this.root.add(pile);
          }
        } else if (isCircuit && Math.random() > 0.52) {
          // Racing grandstand bleachers
          const stand = new THREE.Mesh(
            new THREE.BoxGeometry(7, 6.5, 22),
            new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.6 })
          );
          stand.position.set(x + side * 2, 3.0, z);
          this.root.add(stand);
          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 0.5, 23),
            new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4 })
          );
          roof.position.set(x + side * 2, 6.8, z);
          this.root.add(roof);
        } else {
          // Pine or park tree
          const th = 2.6 + Math.random() * 2.2;
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, th, 6), trunkMat);
          trunk.position.set(x, th / 2 - 0.3, z);
          trunk.castShadow = true;
          this.root.add(trunk);

          const crown = (isMountain || isSnow)
            ? new THREE.Mesh(new THREE.ConeGeometry(2.4 + Math.random() * 0.9, 6.5 + Math.random() * 2, 7), leafMat)
            : new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 + Math.random() * 0.9, 0), leafMat);
          crown.position.set(x, th + (isMountain || isSnow ? 2.8 : 1.2), z);
          crown.castShadow = true;
          this.root.add(crown);
        }

        // Distant dramatic mountain peaks for mountain / snow / desert / park
        if ((isMountain || isSnow || isDesert || env === 'park') && d % 130 === 0) {
          const mh = 38 + Math.random() * 58;
          const mr = 28 + Math.random() * 28;
          const peakMat = new THREE.MeshStandardMaterial({
            color: isDesert ? 0xc27b48 : isSnow ? 0xddebf7 : 0x5c6e7a,
            roughness: 0.95
          });
          const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), peakMat);
          peak.position.set(s.centerX + side * (70 + Math.random() * 55), mh / 2 - 2, z);
          this.root.add(peak);

          if (isMountain || isSnow) {
            const cap = new THREE.Mesh(
              new THREE.ConeGeometry(mr * 0.36, mh * 0.34, 6),
              new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 })
            );
            cap.position.set(peak.position.x, mh * 0.82 - 2, z);
            this.root.add(cap);
          }
        }
      }

      // Curve warning chevron arrows on sharp curve phases
      if (Math.abs(s.tangentX) > 0.22 && d % 28 === 0) {
        const signSide = s.tangentX > 0 ? -1 : 1;
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 1.1, 0.14),
          new THREE.MeshBasicMaterial({ color: 0xffd54f })
        );
        sign.position.set(s.centerX + signSide * (s.width / 2 + 1.5), s.elevationY + 2.2, -d);
        this.root.add(sign);
      }
    }
  }

  _buildClouds(phase) {
    if (phase.envType === 'night' || phase.envType === 'neon') return;
    const cloudMat = new THREE.MeshBasicMaterial({
      color: phase.envType === 'rain' ? 0x607d8b : 0xffffff,
      transparent: true,
      opacity: phase.envType === 'rain' ? 0.55 : 0.72
    });
    for (let i = 0; i < 24; i++) {
      const group = new THREE.Group();
      const puffs = 3 + Math.floor(Math.random() * 2);
      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(9 + Math.random() * 8, 0), cloudMat);
        mesh.scale.set(1.5, 0.55, 1.0);
        mesh.position.set(p * 11 - 12, Math.random() * 3, Math.random() * 4);
        group.add(mesh);
      }
      group.position.set((Math.random() - 0.5) * 420, 75 + Math.random() * 55, -Math.random() * phase.length);
      this.root.add(group);
      this.clouds.push(group);
    }
  }

  _buildWeather(phase) {
    this.weatherType = phase.weather || 'clear';
    if (this.weatherType === 'clear') return;

    const count = this.weatherType === 'rain' ? 900 : 700;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 70;
      positions[i * 3 + 1] = Math.random() * 32;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: this.weatherType === 'rain' ? 0x99d6ff : this.weatherType === 'snow' ? 0xffffff : 0xe8b97c,
      size: this.weatherType === 'rain' ? 0.34 : this.weatherType === 'snow' ? 0.42 : 0.38,
      transparent: true,
      opacity: this.weatherType === 'rain' ? 0.68 : this.weatherType === 'snow' ? 0.85 : 0.45,
      depthWrite: false
    });

    this.weatherSystem = new THREE.Points(geo, mat);
    this.root.add(this.weatherSystem);
  }

  update(playerPos, dt) {
    // Follow sky dome, stars, sun disc, and shadow-casting light around the player
    if (this.skyDome) {
      this.skyDome.position.set(playerPos.x, 0, playerPos.z);
    }
    if (this.stars) {
      this.stars.position.set(playerPos.x, 0, playerPos.z);
    }
    if (this.sunDisc) {
      this.sunDisc.position.set(playerPos.x + 120, 125, playerPos.z - 480);
    }
    if (this.sunLight) {
      this.sunLight.position.set(playerPos.x + 40, playerPos.y + 72, playerPos.z + 28);
      this.sunLight.target.position.set(playerPos.x, playerPos.y, playerPos.z - 22);
      this.sunLight.target.updateMatrixWorld();
    }

    for (const c of this.clouds) {
      c.position.x += dt * 1.4;
    }

    // Animate falling rain / snow / drifting dust particles around the player
    if (this.weatherSystem) {
      this.weatherSystem.position.set(playerPos.x, playerPos.y, playerPos.z - 16);
      const posAttr = this.weatherSystem.geometry.attributes.position;
      const arr = posAttr.array;
      const fallSpeed = this.weatherType === 'rain' ? 42 : this.weatherType === 'snow' ? 5.5 : 1.5;
      const driftX = this.weatherType === 'dust' ? 14 : this.weatherType === 'snow' ? 2.6 : 1.0;

      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += driftX * dt;
        arr[i + 1] -= fallSpeed * dt;
        if (arr[i + 1] < -2) arr[i + 1] = 30;
        if (arr[i] > 35) arr[i] = -35;
      }
      posAttr.needsUpdate = true;
    }
  }
}
