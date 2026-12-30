import * as THREE from 'three';
import type { TimeOfDay } from '../types/game';
import { Character } from './Character';
import { spawnClonedGLB } from './ModelLoader';
import type { PhysicsWorld } from './PhysicsWorld';
import type { VillageTextures } from './Textures';

interface BirdAgent {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  height: number;
  speed: number;
  angle: number;
  flapOffset: number;
}

interface DustParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

export interface TargetZone {
  x: number;
  z: number;
  radius: number;
  multiplier: number;
  bonusPoints: number;
  label: string;
}

export const TARGET_ZONES: TargetZone[] = [
  { x: 0, z: -16, radius: 2.8, multiplier: 1.5, bonusPoints: 10, label: '1.5x VILLAGE RING' },
  { x: -4.5, z: -26, radius: 2.4, multiplier: 2, bonusPoints: 20, label: '2x CHAKKAR ZONE' },
  { x: 3.5, z: -36, radius: 2.1, multiplier: 3, bonusPoints: 35, label: '3x MAIDAN BULLSEYE' },
];

/**
 * Optimized authentic Indian village environment with painted target rings,
 * 3D aiming trajectory arc, predicted landing marker, and impact shockwave.
 */
export class VillageEnvironment {
  public readonly group = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly ambientLight: THREE.AmbientLight;
  public currentTimeLabel: 'Afternoon' | 'Golden Evening' = 'Afternoon';

  private readonly scene: THREE.Scene;
  private readonly birds: BirdAgent[] = [];
  private readonly dustPool: DustParticle[] = [];
  private readonly dustInstanced: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly maxDust = 64;
  private cycleTime = 0;
  private timeMode: TimeOfDay = 'dynamic';

  // Aiming arc, landing marker, strike target ring, best flag, pond & matkas
  private readonly aimLine: THREE.Line;
  private readonly aimPositions: Float32Array;
  private readonly aimCount = 20;
  private readonly landingMarker: THREE.Mesh;
  private readonly shockwaveRing: THREE.Mesh;
  private readonly strikeRing: THREE.Mesh;
  private readonly bestFlagGroup: THREE.Group;
  private readonly pondMesh: THREE.Mesh;
  private readonly matkas: { mesh: THREE.Group; x: number; z: number; broken: boolean }[] = [];
  private readonly spectators: Character[] = [];
  private readonly goats: { group: THREE.Group; baseX: number; baseZ: number; phase: number }[] = [];
  private readonly realMixers: THREE.AnimationMixer[] = [];
  private readonly roamingAnimals: {
    group: THREE.Object3D;
    baseX: number;
    baseZ: number;
    radiusX: number;
    radiusZ: number;
    speed: number;
    phase: number;
  }[] = [];
  private readonly flyingParrots: {
    group: THREE.Object3D;
    centerX: number;
    centerZ: number;
    radius: number;
    height: number;
    speed: number;
    angle: number;
  }[] = [];
  private readonly hutBounds: { x: number; z: number; rx: number; rz: number }[] = [];
  private readonly charpaiBounds: { x: number; z: number }[] = [];
  private shockwaveLife = 0;

  private readonly daySky = new THREE.Color(0x8bc8e8);
  private readonly eveningSky = new THREE.Color(0xe68b52);
  private readonly daySun = new THREE.Color(0xfff1d0);
  private readonly eveningSun = new THREE.Color(0xff9b48);
  private readonly workColor = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    physics: PhysicsWorld,
    textures: VillageTextures
  ) {
    this.scene = scene;
    scene.add(this.group);

    this.ambientLight = new THREE.AmbientLight(0xffeedd, 0.42);
    scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0x9ed8ff, 0x9c6e44, 0.65);
    this.hemiLight.position.set(0, 35, 0);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 1.85);
    this.sunLight.position.set(22, 32, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    scene.add(this.sunLight);

    scene.background = this.daySky.clone();
    scene.fog = new THREE.FogExp2(0xd8c8a8, 0.0052);

    this.buildGroundPitAndTargets(textures);
    this.buildAgriculturalFields(textures);
    this.buildKachcheGhar(textures, physics);
    this.buildNeemAndBanyanTrees(textures, physics);
    this.buildBullockCart(textures, physics);
    this.buildCharpais(textures);
    this.buildVillageWell(textures, physics);
    this.buildBoundaryWalls(textures, physics);
    this.buildBirds();
    this.buildVillageLife();
    void this.loadRealVillageModels();

    // 3D Dotted Aiming Trajectory Line
    this.aimPositions = new Float32Array(this.aimCount * 3);
    const aimGeo = new THREE.BufferGeometry();
    aimGeo.setAttribute('position', new THREE.BufferAttribute(this.aimPositions, 3));
    const aimMat = new THREE.LineDashedMaterial({
      color: 0xfde047,
      dashSize: 0.45,
      gapSize: 0.3,
      transparent: true,
      opacity: 0.85,
    });
    this.aimLine = new THREE.Line(aimGeo, aimMat);
    this.aimLine.visible = false;
    this.aimLine.frustumCulled = false;
    scene.add(this.aimLine);

    // Predicted Landing Zone Marker
    const landGeo = new THREE.RingGeometry(0.45, 0.72, 24);
    landGeo.rotateX(-Math.PI / 2);
    this.landingMarker = new THREE.Mesh(
      landGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      })
    );
    this.landingMarker.position.y = 0.025;
    this.landingMarker.visible = false;
    scene.add(this.landingMarker);

    // Strike Shockwave Ring
    const shockGeo = new THREE.RingGeometry(0.25, 0.42, 24);
    this.shockwaveRing = new THREE.Mesh(
      shockGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.shockwaveRing.visible = false;
    scene.add(this.shockwaveRing);

    // 3D Glowing Strike Target Ring hovering above the pit at y = 1.25m
    const strikeGeo = new THREE.TorusGeometry(0.36, 0.028, 10, 28);
    this.strikeRing = new THREE.Mesh(
      strikeGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.strikeRing.position.set(0, 1.25, 0);
    this.strikeRing.visible = false;
    scene.add(this.strikeRing);

    // 3D Best-Distance Pink Flag (just like Gamgom's best-shot marker!)
    this.bestFlagGroup = new THREE.Group();
    const bfPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
    );
    bfPole.position.y = 0.75;
    const bfCloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide })
    );
    bfCloth.position.set(0.32, 1.32, 0);
    this.bestFlagGroup.add(bfPole, bfCloth);
    this.bestFlagGroup.visible = false;
    scene.add(this.bestFlagGroup);

    // 3D Village Pond hazard (visible on pond levels at z = -18m)
    const pondGeo = new THREE.CircleGeometry(4.2, 28);
    pondGeo.rotateX(-Math.PI / 2);
    pondGeo.scale(1.5, 1, 0.75);
    this.pondMesh = new THREE.Mesh(
      pondGeo,
      new THREE.MeshStandardMaterial({
        color: 0x1e607a,
        roughness: 0.18,
        metalness: 0.15,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.pondMesh.position.set(0, 0.022, -17.5);
    this.pondMesh.visible = false;
    scene.add(this.pondMesh);

    // Pooled dust particles (1 draw call)
    const dustGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xd9b382,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.dustInstanced = new THREE.InstancedMesh(dustGeo, dustMat, this.maxDust);
    this.dustInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dustInstanced.frustumCulled = false;
    scene.add(this.dustInstanced);

    for (let i = 0; i < this.maxDust; i++) {
      this.dustPool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.dustInstanced.setMatrixAt(i, this.dummy.matrix);
    }
  }

  private buildGroundPitAndTargets(textures: VillageTextures): void {
    const groundGeo = new THREE.PlaneGeometry(220, 220);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: textures.dirtGround,
      roughness: 0.95,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Traditional Guchchi (oval pit)
    const pitGeo = new THREE.CircleGeometry(0.24, 16);
    pitGeo.rotateX(-Math.PI / 2);
    pitGeo.scale(1.35, 1, 0.72);
    const pit = new THREE.Mesh(
      pitGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 1.0 })
    );
    pit.position.set(0, 0.008, 0);
    this.group.add(pit);

    // Outer white chuna/chalk batting circle
    const ringGeo = new THREE.RingGeometry(1.36, 1.44, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xf4ead8, transparent: true, opacity: 0.55 })
    );
    ring.position.set(0, 0.01, 0);
    this.group.add(ring);

    // Painted Chuna/Geru Multiplier Target Zones down the maidan
    const zoneColors = [0xf59e0b, 0x10b981, 0xef4444];
    TARGET_ZONES.forEach((z, idx) => {
      const outer = new THREE.RingGeometry(z.radius - 0.16, z.radius, 28);
      outer.rotateX(-Math.PI / 2);
      const outerMesh = new THREE.Mesh(
        outer,
        new THREE.MeshBasicMaterial({
          color: zoneColors[idx],
          transparent: true,
          opacity: 0.65,
        })
      );
      outerMesh.position.set(z.x, 0.015, z.z);
      this.group.add(outerMesh);

      const inner = new THREE.CircleGeometry(z.radius * 0.45, 20);
      inner.rotateX(-Math.PI / 2);
      const innerMesh = new THREE.Mesh(
        inner,
        new THREE.MeshBasicMaterial({
          color: zoneColors[idx],
          transparent: true,
          opacity: 0.22,
        })
      );
      innerMesh.position.set(z.x, 0.012, z.z);
      this.group.add(innerMesh);
    });

    // Distance milestone flags (15m, 30m, 45m)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x7c4c27, roughness: 0.9 });
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xea580c, side: THREE.DoubleSide });
    const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6);
    const flagGeo = new THREE.PlaneGeometry(0.55, 0.3);

    for (const dist of [15, 30, 45]) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(-7.5, 0.7, -dist);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(-7.22, 1.22, -dist);
      this.group.add(pole, flag);
    }
  }

  private buildAgriculturalFields(textures: VillageTextures): void {
    const fieldMat = new THREE.MeshStandardMaterial({
      map: textures.cropField,
      roughness: 0.92,
    });
    const bundMat = new THREE.MeshStandardMaterial({ color: 0x8d6741, roughness: 0.96 });

    const fieldConfigs = [
      { x: -48, z: -38, w: 38, d: 46 },
      { x: 48, z: -42, w: 40, d: 48 },
      { x: 0, z: -78, w: 84, d: 34 },
    ];

    for (const f of fieldConfigs) {
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.d), fieldMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(f.x, 0.02, f.z);
      this.group.add(patch);

      const bundN = new THREE.Mesh(new THREE.BoxGeometry(f.w + 0.8, 0.28, 0.6), bundMat);
      bundN.position.set(f.x, 0.14, f.z + f.d / 2);
      this.group.add(bundN);
    }
  }

  private buildKachcheGhar(textures: VillageTextures, physics: PhysicsWorld): void {
    const mudMat = new THREE.MeshStandardMaterial({ map: textures.mudWall, roughness: 0.92 });
    const thatchMat = new THREE.MeshStandardMaterial({ map: textures.thatchRoof, roughness: 0.96 });
    const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodGrain, roughness: 0.82 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0xb65836, roughness: 0.72 });

    const houses = [
      { x: -24, z: 12, rotY: 0.35, w: 6.4, h: 3.1, d: 4.8, shadow: true },
      { x: -28, z: -12, rotY: 1.25, w: 5.8, h: 2.9, d: 4.4, shadow: true },
      { x: 25, z: 10, rotY: -0.45, w: 6.6, h: 3.2, d: 5.0, shadow: true },
      { x: 27, z: -16, rotY: -1.15, w: 5.6, h: 2.8, d: 4.4, shadow: false },
      { x: -16, z: -46, rotY: 0.15, w: 6.2, h: 3.0, d: 4.6, shadow: false },
    ];

    const potGeo = new THREE.SphereGeometry(0.24, 8, 6);

    for (const h of houses) {
      const hut = new THREE.Group();
      hut.position.set(h.x, 0, h.z);
      hut.rotation.y = h.rotY;

      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(h.w + 1.1, 0.32, h.d + 1.6),
        mudMat
      );
      plinth.position.y = 0.16;
      plinth.receiveShadow = true;
      hut.add(plinth);

      const walls = new THREE.Mesh(new THREE.BoxGeometry(h.w, h.h, h.d), mudMat);
      walls.position.y = 0.32 + h.h / 2;
      walls.castShadow = h.shadow;
      walls.receiveShadow = true;
      hut.add(walls);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(h.w, h.d) * 0.78, 2.0, 4),
        thatchMat
      );
      roof.position.y = 0.32 + h.h + 0.9;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = h.shadow;
      hut.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.12), woodMat);
      door.position.set(0, 1.32, h.d / 2 + 0.04);
      hut.add(door);

      const matka = new THREE.Mesh(potGeo, potMat);
      matka.position.set(h.w * 0.28, 0.54, h.d / 2 + 0.48);
      hut.add(matka);

      this.group.add(hut);
      this.hutBounds.push({ x: h.x, z: h.z, rx: h.w * 0.58, rz: h.d * 0.58 });
      physics.addStaticBox(h.x, h.h / 2 + 0.2, h.z, h.w * 0.52, h.h * 0.55, h.d * 0.52);
    }
  }

  private buildNeemAndBanyanTrees(textures: VillageTextures, physics: PhysicsWorld): void {
    const barkMat = new THREE.MeshStandardMaterial({
      map: textures.woodGrain,
      color: 0x5c422c,
      roughness: 0.92,
    });
    const neemLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2c, roughness: 0.85 });
    const banyanLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e5e24, roughness: 0.86 });

    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 3.6, 7);
    const canopyGeo = new THREE.DodecahedronGeometry(1, 0);

    const trees = [
      { x: -16, z: 2, type: 'banyan' as const, scale: 1.25, shadow: true },
      { x: 18, z: -4, type: 'neem' as const, scale: 1.1, shadow: true },
      { x: -20, z: -26, type: 'neem' as const, scale: 1.0, shadow: false },
      { x: 22, z: -34, type: 'banyan' as const, scale: 1.3, shadow: false },
      { x: 8, z: 22, type: 'neem' as const, scale: 1.15, shadow: false },
      { x: -10, z: 24, type: 'neem' as const, scale: 0.95, shadow: false },
    ];

    for (const t of trees) {
      const tree = new THREE.Group();
      tree.position.set(t.x, 0, t.z);
      tree.scale.setScalar(t.scale);

      const trunk = new THREE.Mesh(trunkGeo, barkMat);
      trunk.position.y = 1.8;
      trunk.castShadow = t.shadow;
      tree.add(trunk);

      const leafMat = t.type === 'banyan' ? banyanLeafMat : neemLeafMat;
      const clusters =
        t.type === 'banyan'
          ? [
              { x: 0, y: 4.5, z: 0, r: 2.6 },
              { x: -1.8, y: 4.0, z: 0.9, r: 1.9 },
              { x: 1.9, y: 4.1, z: -0.7, r: 2.0 },
            ]
          : [
              { x: 0, y: 4.6, z: 0, r: 2.1 },
              { x: -1.2, y: 4.1, z: 0.6, r: 1.4 },
              { x: 1.1, y: 4.2, z: -0.8, r: 1.5 },
            ];

      for (const c of clusters) {
        const canopy = new THREE.Mesh(canopyGeo, leafMat);
        canopy.position.set(c.x, c.y, c.z);
        canopy.scale.set(c.r, c.r * 0.72, c.r);
        canopy.castShadow = t.shadow;
        tree.add(canopy);
      }

      this.group.add(tree);
      physics.addStaticCylinder(t.x, 2.0, t.z, 2.0, 0.48 * t.scale);
    }
  }

  private buildBullockCart(textures: VillageTextures, physics: PhysicsWorld): void {
    const cart = new THREE.Group();
    cart.position.set(14, 0, 11);
    cart.rotation.y = -0.65;

    const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodGrain, roughness: 0.85 });

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 2.7), woodMat);
    bed.position.y = 0.78;
    cart.add(bed);

    for (const wx of [-0.96, 0.96]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 6, 14), woodMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(wx, 0.68, 0.15);
      cart.add(wheel);
    }

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.3, 6), woodMat);
    shaft.rotation.x = Math.PI / 2 + 0.25;
    shaft.position.set(0, 0.52, -2.2);
    cart.add(shaft);

    this.group.add(cart);
    physics.addStaticBox(14, 0.8, 11, 1.2, 0.8, 1.6);
  }

  private buildCharpais(textures: VillageTextures): void {
    const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodGrain, roughness: 0.84 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.95 });
    const legGeo = new THREE.CylinderGeometry(0.04, 0.03, 0.45, 6);

    for (const p of [
      { x: -19.5, z: 10.5, rotY: 0.35 },
      { x: 20.5, z: 8.5, rotY: -0.5 },
    ]) {
      const charpai = new THREE.Group();
      charpai.position.set(p.x, 0, p.z);
      charpai.rotation.y = p.rotY;

      const mat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 1.95), ropeMat);
      mat.position.y = 0.45;
      charpai.add(mat);

      for (const [lx, lz] of [
        [-0.5, -0.94],
        [0.5, -0.94],
        [-0.5, 0.94],
        [0.5, 0.94],
      ]) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(lx, 0.225, lz);
        charpai.add(leg);
      }
      this.group.add(charpai);
      this.charpaiBounds.push({ x: p.x, z: p.z });
    }
  }

  private buildVillageWell(textures: VillageTextures, physics: PhysicsWorld): void {
    const well = new THREE.Group();
    well.position.set(-15, 0, -18);

    const brickMat = new THREE.MeshStandardMaterial({ map: textures.brickWall, roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodGrain, roughness: 0.85 });

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.45, 0.95, 14, 1, true),
      brickMat
    );
    wall.position.y = 0.475;
    well.add(wall);

    const water = new THREE.Mesh(
      new THREE.CircleGeometry(1.28, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e3c45, roughness: 0.2 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.25;
    well.add(water);

    for (const px of [-1.25, 1.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 6), woodMat);
      post.position.set(px, 1.1, 0);
      well.add(post);
    }

    this.group.add(well);
    physics.addStaticCylinder(-15, 0.6, -18, 0.6, 1.45);
  }

  private buildBoundaryWalls(textures: VillageTextures, physics: PhysicsWorld): void {
    const wallMat = new THREE.MeshStandardMaterial({ map: textures.brickWall, roughness: 0.94 });
    const segments = [
      { x: -34, z: -2, w: 0.45, h: 1.3, d: 52 },
      { x: 35, z: -2, w: 0.45, h: 1.3, d: 52 },
      { x: 0, z: 29, w: 68, h: 1.3, d: 0.45 },
    ];

    for (const s of segments) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), wallMat);
      mesh.position.set(s.x, s.h / 2, s.z);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      physics.addStaticBox(s.x, s.h / 2, s.z, s.w / 2, s.h / 2, s.d / 2);
    }
  }

  private buildBirds(): void {
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x2b2522, side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(0.36, 0.14);

    for (let i = 0; i < 6; i++) {
      const bGroup = new THREE.Group();
      const leftWing = new THREE.Mesh(wingGeo, birdMat);
      leftWing.position.x = -0.18;
      const rightWing = new THREE.Mesh(wingGeo, birdMat);
      rightWing.position.x = 0.18;
      bGroup.add(leftWing, rightWing);
      this.group.add(bGroup);

      this.birds.push({
        group: bGroup,
        leftWing,
        rightWing,
        centerX: (Math.random() - 0.5) * 28,
        centerZ: -15 + (Math.random() - 0.5) * 28,
        radius: 12 + Math.random() * 16,
        height: 15 + Math.random() * 9,
        speed: 0.18 + Math.random() * 0.12,
        angle: Math.random() * Math.PI * 2,
        flapOffset: Math.random() * 10,
      });
    }
  }

  private buildVillageLife(): void {
    // 2 Expressive village kids cheering under the banyan & neem trees
    const kid1 = new Character(
      { kurta: 0xf97316, dhoti: 0xe7e5e4, gamcha: 0x16a34a, skin: 0xa66e46 },
      this.scene,
      0.78
    );
    kid1.setPosition(-12.5, 0, -1.5);
    kid1.setRotationY(0.8);
    this.spectators.push(kid1);

    const kid2 = new Character(
      { kurta: 0x0ea5e9, dhoti: 0xf5f5f4, gamcha: 0xfacc15, skin: 0x9c643c },
      this.scene,
      0.76
    );
    kid2.setPosition(13.5, 0, -5.5);
    kid2.setRotationY(-0.7);
    this.spectators.push(kid2);

    // 2 Stylized grazing village goats near the agricultural fields
    const goatMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.9 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.7 });
    const bodyGeo = new THREE.BoxGeometry(0.42, 0.34, 0.72);
    const headGeo = new THREE.BoxGeometry(0.22, 0.22, 0.28);
    const legGeo = new THREE.CylinderGeometry(0.035, 0.03, 0.34, 6);

    for (const [gx, gz, phase] of [
      [-14, -29, 0],
      [16, -28, 2.1],
    ] as [number, number, number][]) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, goatMat);
      body.position.y = 0.44;
      const head = new THREE.Mesh(headGeo, goatMat);
      head.position.set(0, 0.58, 0.42);
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), hornMat);
      ear.position.set(0, 0.65, 0.38);
      g.add(body, head, ear);

      for (const [lx, lz] of [
        [-0.14, -0.24],
        [0.14, -0.24],
        [-0.14, 0.24],
        [0.14, 0.24],
      ]) {
        const leg = new THREE.Mesh(legGeo, goatMat);
        leg.position.set(lx, 0.17, lz);
        g.add(leg);
      }
      g.position.set(gx, 0, gz);
      this.group.add(g);
      this.goats.push({ group: g, baseX: gx, baseZ: gz, phase });
    }
  }

  private async loadRealVillageModels(): Promise<void> {
    const normalizeHeight = (obj: THREE.Object3D, targetHeight: number) => {
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.001) {
        obj.scale.multiplyScalar(targetHeight / size.y);
      }
      const box2 = new THREE.Box3().setFromObject(obj);
      obj.position.y -= box2.min.y;
    };

    // 1. Real 3D Villagers (cached Soldier.glb with village shirt tints) watching near the huts & well
    const villagerSpots = [
      { x: -18.5, z: 7.5, rotY: 1.1, tint: 0xea580c },
      { x: 19.5, z: 5.5, rotY: -1.1, tint: 0x0d9488 },
    ];
    for (const v of villagerSpots) {
      try {
        const { scene, animations, mixer } = await spawnClonedGLB('./models/Soldier.glb', false);
        scene.scale.setScalar(0.95);
        scene.position.set(v.x, 0, v.z);
        scene.rotation.y = v.rotY;
        const tint = new THREE.Color(v.tint);
        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            if (m.material && !Array.isArray(m.material)) {
              const mat = m.material.clone() as THREE.MeshStandardMaterial;
              if (mat.color) mat.color.lerp(tint, 0.35);
              m.material = mat;
            }
          }
        });
        const idleClip = animations.find((c) => c.name === 'Idle') ?? animations[0];
        if (idleClip) {
          mixer.clipAction(idleClip).play();
        }
        this.group.add(scene);
        this.realMixers.push(mixer);
      } catch {
        // ignore if model fails
      }
    }

    // 2. Real 3D Horses (Horse.glb) trotting near the agricultural fields
    const horseSpots = [
      { x: -24, z: -34, rX: 4.5, rZ: 3.0, speed: 0.35, phase: 0 },
      { x: 24, z: -36, rX: 5.0, rZ: 3.5, speed: 0.3, phase: 2.4 },
    ];
    for (const h of horseSpots) {
      try {
        const { scene, animations, mixer } = await spawnClonedGLB('./models/Horse.glb', false);
        normalizeHeight(scene, 1.55);
        if (animations.length > 0) {
          const action = mixer.clipAction(animations[0]);
          action.timeScale = 0.55;
          action.play();
        }
        this.group.add(scene);
        this.realMixers.push(mixer);
        this.roamingAnimals.push({
          group: scene,
          baseX: h.x,
          baseZ: h.z,
          radiusX: h.rX,
          radiusZ: h.rZ,
          speed: h.speed,
          phase: h.phase,
        });
      } catch {
        // ignore
      }
    }

    // 3. Real 3D Fox (Fox.glb) roaming near the bushes & fields
    try {
      const { scene, animations, mixer } = await spawnClonedGLB('./models/Fox.glb', false);
      normalizeHeight(scene, 0.55);
      const walkClip = animations.find((c) => c.name === 'Walk') ?? animations[0];
      if (walkClip) {
        mixer.clipAction(walkClip).play();
      }
      this.group.add(scene);
      this.realMixers.push(mixer);
      this.roamingAnimals.push({
        group: scene,
        baseX: -12,
        baseZ: -32,
        radiusX: 3.2,
        radiusZ: 2.4,
        speed: 0.48,
        phase: 1.1,
      });
    } catch {
      // ignore
    }

    // 4. Real 3D Parrots (Parrot.glb) flying above the village trees
    for (let i = 0; i < 3; i++) {
      try {
        const { scene, animations, mixer } = await spawnClonedGLB('./models/Parrot.glb', false);
        normalizeHeight(scene, 0.42);
        if (animations.length > 0) {
          mixer.clipAction(animations[0]).play();
        }
        this.group.add(scene);
        this.realMixers.push(mixer);
        this.flyingParrots.push({
          group: scene,
          centerX: (i - 1) * 14,
          centerZ: -14 - i * 6,
          radius: 11 + i * 3,
          height: 11 + i * 2.2,
          speed: 0.28 + i * 0.05,
          angle: i * 2.1,
        });
      } catch {
        // ignore
      }
    }
  }

  public cheerSpectators(): void {
    for (const s of this.spectators) {
      s.triggerReaction('happy', 2.0);
    }
  }

  public checkTrickBounce(x: number, y: number, z: number): 'roof' | 'charpai' | null {
    if (y > 2.2 && y < 4.9) {
      for (const h of this.hutBounds) {
        if (Math.abs(x - h.x) <= h.rx && Math.abs(z - h.z) <= h.rz) {
          return 'roof';
        }
      }
    }
    if (y < 0.85) {
      for (const c of this.charpaiBounds) {
        if (Math.hypot(x - c.x, z - c.z) <= 1.25) {
          return 'charpai';
        }
      }
    }
    return null;
  }

  public updateStrikeRing(visible: boolean, gilliY = 0, sweetRadius = 0.34): void {
    this.strikeRing.visible = visible;
    if (!visible) return;
    const dist = Math.abs(gilliY - 1.25);
    const inSweet = dist <= sweetRadius;
    const mat = this.strikeRing.material as THREE.MeshBasicMaterial;
    if (inSweet) {
      mat.color.setHex(0x4ade80);
      this.strikeRing.scale.setScalar(1.16);
    } else {
      mat.color.setHex(0xfef08a);
      this.strikeRing.scale.setScalar(0.96);
    }
  }

  public setBestDistanceFlag(visible: boolean, x = 0, z = 0): void {
    this.bestFlagGroup.visible = visible;
    if (visible) {
      this.bestFlagGroup.position.set(x, 0, z);
    }
  }

  public configureLevelProps(hasPond: boolean, matkaCount: number): void {
    this.pondMesh.visible = hasPond;

    // Clear existing matkas
    for (const m of this.matkas) {
      this.group.remove(m.mesh);
    }
    this.matkas.length = 0;

    if (matkaCount <= 0) return;

    const potMat = new THREE.MeshStandardMaterial({ color: 0xc25934, roughness: 0.65 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe68a5c, roughness: 0.7 });
    const bodyGeo = new THREE.SphereGeometry(0.42, 10, 8);
    const neckGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.18, 10);

    for (let i = 0; i < matkaCount; i++) {
      const mGroup = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, potMat);
      body.position.y = 0.4;
      const neck = new THREE.Mesh(neckGeo, rimMat);
      neck.position.y = 0.8;
      mGroup.add(body, neck);

      const angle = ((i / Math.max(1, matkaCount - 1)) - 0.5) * 0.45;
      const dist = 16 + i * 5.5;
      const x = Math.sin(angle) * dist;
      const z = -Math.cos(angle) * dist;
      mGroup.position.set(x, 0, z);
      this.group.add(mGroup);
      this.matkas.push({ mesh: mGroup, x, z, broken: false });
    }
  }

  public isPointInPond(x: number, z: number): boolean {
    if (!this.pondMesh.visible) return false;
    const dx = (x - 0) / (4.2 * 1.5);
    const dz = (z - -17.5) / (4.2 * 0.75);
    return dx * dx + dz * dz <= 1.0;
  }

  public checkMatkaSmash(x: number, y: number, z: number): boolean {
    if (y > 1.2) return false;
    for (const m of this.matkas) {
      if (m.broken) continue;
      if (Math.hypot(x - m.x, z - m.z) <= 1.15) {
        m.broken = true;
        m.mesh.visible = false;
        this.spawnDustBurst(new THREE.Vector3(m.x, 0.45, m.z), 12, 1.4);
        return true;
      }
    }
    return false;
  }

  public updateAimArc(visible: boolean, aimDir?: THREE.Vector3): void {
    this.aimLine.visible = visible;
    if (!visible || !aimDir) return;

    const v0 = 24;
    const vx = aimDir.x * v0;
    const vy = 13.5;
    const vz = aimDir.z * v0;

    for (let i = 0; i < this.aimCount; i++) {
      const t = i * 0.08;
      const x = vx * t;
      const y = Math.max(0.04, 1.15 + vy * t - 0.5 * 9.81 * t * t);
      const z = vz * t;
      this.aimPositions[i * 3] = x;
      this.aimPositions[i * 3 + 1] = y;
      this.aimPositions[i * 3 + 2] = z;
    }
    (this.aimLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.aimLine.computeLineDistances();
  }

  public updateLandingMarker(visible: boolean, x = 0, z = 0): void {
    this.landingMarker.visible = visible;
    if (visible) {
      this.landingMarker.position.set(x, 0.03, z);
    }
  }

  public triggerShockwave(origin: THREE.Vector3, camQuat: THREE.Quaternion): void {
    this.shockwaveRing.position.copy(origin);
    this.shockwaveRing.quaternion.copy(camQuat);
    this.shockwaveRing.scale.setScalar(0.5);
    this.shockwaveRing.visible = true;
    this.shockwaveLife = 0.35;
  }

  public spawnDustBurst(origin: THREE.Vector3, count = 7, intensity = 1.0): void {
    let spawned = 0;
    for (let i = 0; i < this.maxDust && spawned < count; i++) {
      const p = this.dustPool[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(origin).add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.25,
            0.08 + Math.random() * 0.1,
            (Math.random() - 0.5) * 0.25
          )
        );
        p.vel.set(
          (Math.random() - 0.5) * 1.4 * intensity,
          0.5 + Math.random() * 0.9 * intensity,
          (Math.random() - 0.5) * 1.4 * intensity
        );
        p.life = 0;
        p.maxLife = 0.42 + Math.random() * 0.3;
        p.scale = 0.45 + Math.random() * 0.6 * intensity;
        spawned++;
      }
    }
  }

  public setTimeOfDay(mode: TimeOfDay): void {
    this.timeMode = mode;
    if (mode === 'day') this.cycleTime = 0;
    else if (mode === 'evening') this.cycleTime = 1;
  }

  public update(dt: number, elapsed: number): void {
    if (this.timeMode === 'dynamic') {
      this.cycleTime = (Math.sin(elapsed * 0.035 - Math.PI / 2) + 1) * 0.5;
    }

    const t = this.cycleTime;
    this.currentTimeLabel = t > 0.52 ? 'Golden Evening' : 'Afternoon';

    this.workColor.copy(this.daySky).lerp(this.eveningSky, t);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.workColor);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.workColor);
    }

    this.sunLight.color.copy(this.daySun).lerp(this.eveningSun, t);
    this.sunLight.intensity = 1.9 - t * 0.35;
    this.sunLight.position.set(22 + t * 12, 32 - t * 18, 16 - t * 8);
    this.hemiLight.intensity = 0.68 - t * 0.2;

    for (const b of this.birds) {
      b.angle += b.speed * dt;
      const x = b.centerX + Math.cos(b.angle) * b.radius;
      const z = b.centerZ + Math.sin(b.angle) * b.radius;
      b.group.position.set(x, b.height + Math.sin(elapsed * 1.2 + b.flapOffset) * 0.4, z);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(elapsed * 8.5 + b.flapOffset) * 0.55;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    for (const s of this.spectators) {
      s.update(dt, false);
    }

    for (const g of this.goats) {
      const t = elapsed * 0.45 + g.phase;
      g.group.position.x = g.baseX + Math.sin(t) * 1.6;
      g.group.position.z = g.baseZ + Math.cos(t * 0.7) * 1.2;
      g.group.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t * 0.7));
    }

    for (const m of this.realMixers) {
      m.update(dt);
    }

    for (const a of this.roamingAnimals) {
      const t = elapsed * a.speed + a.phase;
      const nx = a.baseX + Math.sin(t) * a.radiusX;
      const nz = a.baseZ + Math.cos(t) * a.radiusZ;
      const dx = Math.cos(t) * a.radiusX;
      const dz = -Math.sin(t) * a.radiusZ;
      a.group.position.x = nx;
      a.group.position.z = nz;
      a.group.rotation.y = Math.atan2(dx, dz);
    }

    for (const p of this.flyingParrots) {
      p.angle += p.speed * dt;
      const nx = p.centerX + Math.cos(p.angle) * p.radius;
      const nz = p.centerZ + Math.sin(p.angle) * p.radius;
      p.group.position.set(nx, p.height + Math.sin(elapsed * 2 + p.angle) * 0.4, nz);
      p.group.rotation.y = -p.angle;
    }

    if (this.shockwaveLife > 0) {
      this.shockwaveLife -= dt;
      const p = 1 - Math.max(0, this.shockwaveLife) / 0.35;
      this.shockwaveRing.scale.setScalar(0.5 + p * 4.2);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.75;
      if (this.shockwaveLife <= 0) {
        this.shockwaveRing.visible = false;
      }
    }

    let dirty = false;
    for (let i = 0; i < this.maxDust; i++) {
      const p = this.dustPool[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.dustInstanced.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.95);
      const progress = p.life / p.maxLife;
      const s = p.scale * (1 - progress * 0.65);
      this.dummy.position.copy(p.pos);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.dustInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.dustInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  public setShadowQuality(quality: 'low' | 'medium' | 'high'): void {
    const size = quality === 'low' ? 512 : quality === 'medium' ? 1024 : 1024;
    if (this.sunLight.shadow.mapSize.x !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.sunLight.castShadow = quality !== 'low';
  }
}
