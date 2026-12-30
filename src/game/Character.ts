import * as THREE from 'three';
import { spawnClonedGLB } from './ModelLoader';

export interface CharacterColors {
  kurta: number;
  dhoti: number;
  gamcha: number;
  skin: number;
  turban?: number;
  hair?: number;
}

export type CharacterReaction = 'idle' | 'happy' | 'surprised' | 'frustrated' | 'win';

/**
 * Expressive 3D Indian village character inspired by the UNO character builder:
 * articulated torso & neck, ears, blinking eyes, animated mouth, kurta collar/trim,
 * optional pagdi turban, rounded shoulders/hands, and lively reactions.
 */
export class Character {
  public readonly group = new THREE.Group();
  public readonly rightHandSocket = new THREE.Group();

  private readonly fallbackGroup = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly leftEye: THREE.Mesh;
  private readonly rightEye: THREE.Mesh;
  private readonly mouth: THREE.Mesh;
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();

  // Real rigged GLB character animation state
  private glbModel: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Record<string, THREE.AnimationAction> = {};
  private currentActionName = '';

  private walkPhase = 0;
  private isMoving = false;
  private isSprinting = false;
  private catchRaiseTimer = 0;
  private pickupTimer = 0;
  private throwTimer = 0;
  private reaction: CharacterReaction = 'idle';
  private reactionTimer = 0;
  private blinkTimer = 1.5 + Math.random() * 2.5;
  private readonly phaseOffset = Math.random() * Math.PI * 2;

  constructor(colors: CharacterColors, scene: THREE.Scene, scale = 1.0) {
    this.group.scale.setScalar(scale);

    const skinMat = new THREE.MeshStandardMaterial({
      color: colors.skin,
      roughness: 0.65,
      metalness: 0.05,
    });
    const kurtaMat = new THREE.MeshStandardMaterial({
      color: colors.kurta,
      roughness: 0.75,
      metalness: 0.06,
    });
    const dhotiMat = new THREE.MeshStandardMaterial({
      color: colors.dhoti,
      roughness: 0.85,
    });
    const gamchaMat = new THREE.MeshStandardMaterial({
      color: colors.gamcha,
      roughness: 0.78,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.45,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: colors.hair ?? 0x1c1715,
      roughness: 0.82,
    });

    // Legs (dhoti/pajama) pivoting at hips (y = 0.72)
    const legGeo = new THREE.CylinderGeometry(0.085, 0.068, 0.68, 10);
    legGeo.translate(0, -0.34, 0);
    const footGeo = new THREE.SphereGeometry(0.075, 10, 8);

    const leftLeg = new THREE.Mesh(legGeo, dhotiMat);
    leftLeg.castShadow = true;
    const leftFoot = new THREE.Mesh(footGeo, darkMat);
    leftFoot.scale.set(0.95, 0.55, 1.35);
    leftFoot.position.set(0, -0.68, 0.03);
    this.leftLegPivot.position.set(-0.12, 0.72, 0);
    this.leftLegPivot.add(leftLeg, leftFoot);
    this.fallbackGroup.add(this.leftLegPivot);

    const rightLeg = new THREE.Mesh(legGeo, dhotiMat);
    rightLeg.castShadow = true;
    const rightFoot = new THREE.Mesh(footGeo, darkMat);
    rightFoot.scale.set(0.95, 0.55, 1.35);
    rightFoot.position.set(0, -0.68, 0.03);
    this.rightLegPivot.position.set(0.12, 0.72, 0);
    this.rightLegPivot.add(rightLeg, rightFoot);
    this.fallbackGroup.add(this.rightLegPivot);

    // Torso group (pivots at hips y = 0.7)
    this.torso.position.y = 0.7;
    this.fallbackGroup.add(this.torso);

    const bodyMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.25, 0.58, 14),
      kurtaMat
    );
    bodyMesh.position.y = 0.29;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.torso.add(bodyMesh);

    // Kurta collar & front button placket
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.032, 8, 16),
      gamchaMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.56;
    this.torso.add(collar);

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.025), gamchaMat);
    placket.position.set(0, 0.42, 0.215);
    this.torso.add(placket);

    // Gamcha sash draped cleanly over left shoulder
    const gamcha = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.48, 0.24), gamchaMat);
    gamcha.position.set(-0.16, 0.34, 0.01);
    gamcha.rotation.z = 0.14;
    this.torso.add(gamcha);

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.11, 10), skinMat);
    neck.position.y = 0.61;
    this.torso.add(neck);

    // Expressive Head group (pivots at y = 0.83 above torso)
    this.head.position.y = 0.83;
    this.torso.add(this.head);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), skinMat);
    headMesh.castShadow = true;
    this.head.add(headMesh);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.048, 8, 8);
    const leftEar = new THREE.Mesh(earGeo, skinMat);
    leftEar.position.set(-0.205, 0, 0);
    const rightEar = new THREE.Mesh(earGeo, skinMat);
    rightEar.position.set(0.205, 0, 0);
    this.head.add(leftEar, rightEar);

    // Eyes (blinking!)
    const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
    this.leftEye = new THREE.Mesh(eyeGeo, darkMat);
    this.leftEye.position.set(-0.076, 0.03, 0.188);
    this.rightEye = new THREE.Mesh(eyeGeo, darkMat);
    this.rightEye.position.set(0.076, 0.03, 0.188);
    this.head.add(this.leftEye, this.rightEye);

    // Mouth (animated on reactions)
    this.mouth = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.02, 0.02), darkMat);
    this.mouth.position.set(0, -0.068, 0.192);
    this.head.add(this.mouth);

    // Hair or traditional Pagdi Turban
    if (colors.turban) {
      const turbanMat = new THREE.MeshStandardMaterial({ color: colors.turban, roughness: 0.78 });
      const wrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.07, 10, 18), turbanMat);
      wrap1.rotation.x = Math.PI / 2 - 0.15;
      wrap1.position.y = 0.09;
      const wrap2 = new THREE.Mesh(new THREE.SphereGeometry(0.195, 14, 10), turbanMat);
      wrap2.scale.set(1, 0.65, 1);
      wrap2.position.y = 0.15;
      this.head.add(wrap1, wrap2);
    } else {
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.226, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat
      );
      hairCap.rotation.x = -0.18;
      hairCap.position.y = 0.015;
      this.head.add(hairCap);
    }

    // Arms with rounded shoulders & hands
    const armGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.48, 8);
    armGeo.translate(0, -0.24, 0);
    const shoulderGeo = new THREE.SphereGeometry(0.064, 8, 8);
    const handGeo = new THREE.SphereGeometry(0.052, 8, 8);

    this.leftArmPivot.position.set(-0.24, 0.52, 0);
    const leftShoulder = new THREE.Mesh(shoulderGeo, kurtaMat);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.castShadow = true;
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.y = -0.49;
    this.leftArmPivot.add(leftShoulder, leftArm, leftHand);
    this.torso.add(this.leftArmPivot);

    this.rightArmPivot.position.set(0.24, 0.52, 0);
    const rightShoulder = new THREE.Mesh(shoulderGeo, kurtaMat);
    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.castShadow = true;
    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.y = -0.49;
    this.rightHandSocket.position.set(0, -0.49, 0.03);
    this.rightArmPivot.add(rightShoulder, rightArm, rightHand, this.rightHandSocket);
    this.torso.add(this.rightArmPivot);

    this.group.add(this.fallbackGroup);
    scene.add(this.group);

    void this.loadRealCharacterModel(colors.kurta);
  }

  private async loadRealCharacterModel(tintHex: number): Promise<void> {
    try {
      const { scene, animations, mixer } = await spawnClonedGLB('./models/Soldier.glb', true);
      scene.rotation.y = Math.PI;
      scene.scale.setScalar(1.0);

      // Subtle tint on shirt/vest to differentiate Player vs Fielder vs Kids
      const tint = new THREE.Color(tintHex);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.material && !Array.isArray(mesh.material)) {
            const mat = mesh.material.clone() as THREE.MeshStandardMaterial;
            if (mat.color) {
              mat.color.lerp(tint, 0.28);
            }
            mesh.material = mat;
          }
        }
      });

      this.glbModel = scene;
      this.mixer = mixer;
      for (const clip of animations) {
        this.actions[clip.name] = mixer.clipAction(clip);
      }

      this.group.add(scene);
      this.fallbackGroup.visible = false;

      // Attach Danda to the real character's right hand bone with exact world-scale compensation
      const rightHandBone = scene.getObjectByName('mixamorigRightHand');
      if (rightHandBone) {
        scene.updateMatrixWorld(true);
        const ws = new THREE.Vector3();
        rightHandBone.getWorldScale(ws);
        const inv = ws.x > 0.0001 ? 1 / ws.x : 1;
        this.rightHandSocket.position.set(0, 0, 0);
        this.rightHandSocket.rotation.set(Math.PI / 2, 0, 0);
        this.rightHandSocket.scale.setScalar(inv);
        rightHandBone.add(this.rightHandSocket);
      }

      this.playClip('Idle');
    } catch {
      // Keep procedural character visible as fallback
    }
  }

  private playClip(name: string): void {
    const next = this.actions[name];
    if (!next || this.currentActionName === name) return;
    const prev = this.actions[this.currentActionName];
    next.reset().fadeIn(0.18).play();
    if (prev) {
      prev.fadeOut(0.18);
    }
    this.currentActionName = name;
  }

  public setPosition(x: number, y: number, z: number): void {
    this.group.position.set(x, y, z);
  }

  public setRotationY(yaw: number): void {
    this.group.rotation.y = yaw;
  }

  public setMoving(moving: boolean, sprinting = false): void {
    this.isMoving = moving;
    this.isSprinting = moving && sprinting;
  }

  public triggerCatchPose(): void {
    this.catchRaiseTimer = 1.2;
    this.triggerReaction('happy', 1.4);
  }

  public triggerPickupPose(): void {
    this.pickupTimer = 0.65;
  }

  public triggerThrowPose(): void {
    this.throwTimer = 0.5;
  }

  public triggerReaction(reaction: CharacterReaction, duration = 1.6): void {
    this.reaction = reaction;
    this.reactionTimer = duration;
  }

  public update(dt: number, isBatterWithDanda = false): void {
    if (this.mixer && this.glbModel) {
      this.mixer.update(dt);

      if (this.pickupTimer > 0) {
        this.pickupTimer = Math.max(0, this.pickupTimer - dt);
        const p = Math.sin((this.pickupTimer / 0.65) * Math.PI);
        this.glbModel.rotation.x = p * 0.68;
        this.playClip('Idle');
        return;
      }
      if (this.throwTimer > 0) {
        this.throwTimer = Math.max(0, this.throwTimer - dt);
        const p = Math.sin((this.throwTimer / 0.5) * Math.PI);
        this.glbModel.rotation.x = -p * 0.25;
        this.playClip('Idle');
        return;
      }

      this.glbModel.rotation.x *= 0.85;
      if (this.isMoving) {
        this.playClip(this.isSprinting ? 'Run' : 'Walk');
      } else {
        this.playClip('Idle');
      }
      return;
    }

    const t = performance.now() * 0.001 + this.phaseOffset;

    // Blink animation
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      if (this.blinkTimer > -0.1) {
        this.leftEye.scale.y = 0.15;
        this.rightEye.scale.y = 0.15;
      } else {
        this.leftEye.scale.y = 1;
        this.rightEye.scale.y = 1;
        this.blinkTimer = 2.0 + Math.random() * 3.0;
      }
    }

    // Reaction timer & facial expression
    if (this.reactionTimer > 0) {
      this.reactionTimer -= dt;
      if (this.reactionTimer <= 0) {
        this.reaction = 'idle';
      }
    }
    if (this.reaction === 'happy' || this.reaction === 'win') {
      this.mouth.scale.set(1.35, 1.8, 1);
      this.head.rotation.z = Math.sin(t * 7) * 0.08;
    } else if (this.reaction === 'surprised') {
      this.mouth.scale.set(0.8, 2.2, 1);
    } else if (this.reaction === 'frustrated') {
      this.mouth.scale.set(1.1, 0.7, 1);
      this.head.rotation.z = Math.sin(t * 9) * 0.06;
    } else {
      this.mouth.scale.set(1, 1, 1);
      this.head.rotation.z *= 0.88;
    }

    if (this.catchRaiseTimer > 0) {
      this.catchRaiseTimer = Math.max(0, this.catchRaiseTimer - dt);
      this.torso.rotation.x *= 0.85;
      this.leftArmPivot.rotation.set(-2.6, 0, -0.25);
      this.rightArmPivot.rotation.set(-2.6, 0, 0.25);
      return;
    }

    if (this.pickupTimer > 0) {
      this.pickupTimer = Math.max(0, this.pickupTimer - dt);
      // Realistic crouch & bend forward to pick up the gilli off the ground
      const p = Math.sin((this.pickupTimer / 0.65) * Math.PI);
      this.torso.position.y = 0.7 - p * 0.22;
      this.torso.rotation.x = p * 0.78;
      this.leftLegPivot.rotation.x = -p * 0.32;
      this.rightLegPivot.rotation.x = -p * 0.28;
      this.rightArmPivot.rotation.set(-1.15 * p, 0, 0.1);
      this.leftArmPivot.rotation.set(0.35 * p, 0, -0.15);
      return;
    }

    if (this.throwTimer > 0) {
      this.throwTimer = Math.max(0, this.throwTimer - dt);
      // Overarm throw follow-through toward the pit
      const p = 1 - this.throwTimer / 0.5;
      this.torso.rotation.x = -0.15 + p * 0.35;
      this.rightArmPivot.rotation.set(-2.4 + p * 2.9, 0, 0.15);
      this.leftArmPivot.rotation.set(0.3, 0, -0.2);
      return;
    }

    if (this.isMoving) {
      const speedMul = this.isSprinting ? 14.5 : 9.5;
      const stride = this.isSprinting ? 0.82 : 0.55;
      this.walkPhase += dt * speedMul;
      const swing = Math.sin(this.walkPhase) * stride;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * (this.isSprinting ? 1.05 : 0.7);
      if (!isBatterWithDanda) {
        this.rightArmPivot.rotation.x = swing * (this.isSprinting ? 1.05 : 0.7);
      }
      this.torso.position.y = 0.7 + Math.abs(Math.cos(this.walkPhase)) * (this.isSprinting ? 0.055 : 0.035);
      this.torso.rotation.x = this.isSprinting ? 0.2 : 0.05;
    } else {
      this.leftLegPivot.rotation.x *= 0.85;
      this.rightLegPivot.rotation.x *= 0.85;
      this.torso.rotation.x *= 0.85;
      const breathe = Math.sin(t * 2.4) * 0.014;
      const jumpBounce =
        this.reaction === 'happy' || this.reaction === 'win'
          ? Math.abs(Math.sin(t * 8)) * 0.08
          : 0;
      this.torso.position.y = 0.7 + breathe + jumpBounce;

      this.leftArmPivot.rotation.set(0.12 + Math.sin(t * 2.0) * 0.04, 0, -0.1);
      if (isBatterWithDanda) {
        this.rightArmPivot.rotation.set(-0.48, 0.15, 0.18);
      } else {
        this.rightArmPivot.rotation.set(0.12 - Math.sin(t * 2.0) * 0.04, 0, 0.1);
      }
    }
  }
}
