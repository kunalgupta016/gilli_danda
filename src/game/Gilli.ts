import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GilliSkin } from '../types/game';
import type { PhysicsWorld } from './PhysicsWorld';

/**
 * Realistic wooden Gilli (double-tapered spindle ~15cm long)
 * driven by a real Rapier3D dynamic RigidBody with zero-allocation flight trail.
 */
export class Gilli {
  public readonly mesh: THREE.Group;
  public readonly body: RAPIER.RigidBody;
  public readonly collider: RAPIER.Collider;
  public readonly position = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();

  private readonly maxTrail = 28;
  private readonly trailPositions: Float32Array;
  private readonly trailGeometry: THREE.BufferGeometry;
  private readonly trailLine: THREE.Line;
  private readonly spindleMat: THREE.MeshStandardMaterial;
  private trailVisible = false;

  constructor(physics: PhysicsWorld, gilliTexture: THREE.Texture, scene: THREE.Scene) {
    this.mesh = new THREE.Group();

    const points = [
      new THREE.Vector2(0.0, -0.085),
      new THREE.Vector2(0.012, -0.055),
      new THREE.Vector2(0.017, -0.032),
      new THREE.Vector2(0.018, 0.0),
      new THREE.Vector2(0.017, 0.032),
      new THREE.Vector2(0.012, 0.055),
      new THREE.Vector2(0.0, 0.085),
    ];
    const geo = new THREE.LatheGeometry(points, 12);
    geo.rotateZ(Math.PI / 2);

    this.spindleMat = new THREE.MeshStandardMaterial({
      map: gilliTexture,
      roughness: 0.58,
      metalness: 0.05,
    });
    const spindle = new THREE.Mesh(geo, this.spindleMat);
    spindle.castShadow = true;
    this.mesh.add(spindle);
    scene.add(this.mesh);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, 0.03, 0)
      .setLinearDamping(0.14)
      .setAngularDamping(0.28)
      .setCcdEnabled(true);
    this.body = physics.world.createRigidBody(bodyDesc);

    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    const colliderDesc = RAPIER.ColliderDesc.capsule(0.045, 0.018)
      .setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w })
      .setMass(0.12)
      .setRestitution(0.45)
      .setFriction(0.68)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    this.collider = physics.world.createCollider(colliderDesc, this.body);

    // Pre-allocated Float32Array trail (zero GC allocations per frame)
    this.trailPositions = new Float32Array(this.maxTrail * 3);
    this.trailGeometry = new THREE.BufferGeometry();
    this.trailGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.trailPositions, 3)
    );
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xffd584,
      transparent: true,
      opacity: 0.55,
    });
    this.trailLine = new THREE.Line(this.trailGeometry, trailMat);
    this.trailLine.visible = false;
    this.trailLine.frustumCulled = false;
    scene.add(this.trailLine);
  }

  public setSkin(skin: GilliSkin): void {
    const trailMat = this.trailLine.material as THREE.LineBasicMaterial;
    if (skin === 'holi') {
      this.spindleMat.color.setHex(0xf472b6);
      this.spindleMat.metalness = 0.1;
      trailMat.color.setHex(0xf472b6);
    } else if (skin === 'gold') {
      this.spindleMat.color.setHex(0xfacc15);
      this.spindleMat.metalness = 0.55;
      trailMat.color.setHex(0xfde047);
    } else {
      this.spindleMat.color.setHex(0xffffff);
      this.spindleMat.metalness = 0.05;
      trailMat.color.setHex(0xffd584);
    }
  }

  public placeAtPit(yawAngle = 0): void {
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);

    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, yawAngle, 0.22));
    this.body.setTranslation({ x: 0, y: 0.035, z: 0 }, true);
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.body.wakeUp();
    this.clearTrail();
    this.syncFromPhysics();
  }

  public applyFlickImpulse(aimDir: THREE.Vector3, power = 1.0): void {
    this.body.wakeUp();
    const upImpulse = 0.76 * (0.88 + 0.28 * power);
    const fwdImpulse = 0.08 * aimDir.x;
    const sideImpulse = 0.08 * aimDir.z;

    this.body.applyImpulse({ x: fwdImpulse, y: upImpulse, z: sideImpulse }, true);
    this.body.applyTorqueImpulse(
      {
        x: (Math.random() - 0.5) * 0.018,
        y: (Math.random() - 0.5) * 0.012,
        z: 0.025 + Math.random() * 0.015,
      },
      true
    );
    this.setTrailVisible(true);
  }

  public applyStrikeImpulse(direction: THREE.Vector3, forceMagnitude: number): void {
    this.body.wakeUp();
    const curVel = this.body.linvel();
    this.body.setLinvel(
      { x: curVel.x * 0.15, y: Math.max(0, curVel.y * 0.2), z: curVel.z * 0.15 },
      true
    );

    const impulse = direction.clone().normalize().multiplyScalar(forceMagnitude);
    this.body.applyImpulse({ x: impulse.x, y: impulse.y, z: impulse.z }, true);

    this.body.applyTorqueImpulse(
      {
        x: (Math.random() - 0.5) * 0.09,
        y: (Math.random() - 0.5) * 0.09,
        z: (Math.random() > 0.5 ? 1 : -1) * (0.08 + forceMagnitude * 0.018),
      },
      true
    );
    this.setTrailVisible(true);
  }

  /**
   * Quadratic aerodynamic drag + subtle village wind drift while airborne
   */
  public applyAerodynamics(dt: number, windX = 0, windZ = 0): void {
    const v = this.body.linvel();
    const speedSq = v.x * v.x + v.y * v.y + v.z * v.z;
    if (speedSq < 0.25) return;

    const speed = Math.sqrt(speedSq);
    const dragCoeff = 0.0024;
    const dragMag = dragCoeff * speedSq;
    const fx = (-(v.x / speed) * dragMag + windX * 0.04) * dt;
    const fy = -(v.y / speed) * dragMag * dt;
    const fz = (-(v.z / speed) * dragMag + windZ * 0.04) * dt;

    this.body.applyImpulse({ x: fx, y: fy, z: fz }, false);
  }

  public syncFromPhysics(): void {
    const t = this.body.translation();
    const r = this.body.rotation();
    const v = this.body.linvel();

    this.position.set(t.x, t.y, t.z);
    this.velocity.set(v.x, v.y, v.z);
    this.mesh.position.copy(this.position);
    this.mesh.quaternion.set(r.x, r.y, r.z, r.w);

    if (this.trailVisible) {
      // Shift buffer right by 3 floats without allocations
      for (let i = (this.maxTrail - 1) * 3; i >= 3; i -= 3) {
        this.trailPositions[i] = this.trailPositions[i - 3];
        this.trailPositions[i + 1] = this.trailPositions[i - 2];
        this.trailPositions[i + 2] = this.trailPositions[i - 1];
      }
      this.trailPositions[0] = this.position.x;
      this.trailPositions[1] = this.position.y;
      this.trailPositions[2] = this.position.z;
      (this.trailGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public setTrailVisible(visible: boolean): void {
    this.trailVisible = visible;
    this.trailLine.visible = visible;
    if (visible) {
      for (let i = 0; i < this.maxTrail * 3; i += 3) {
        this.trailPositions[i] = this.position.x;
        this.trailPositions[i + 1] = this.position.y;
        this.trailPositions[i + 2] = this.position.z;
      }
      (this.trailGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public clearTrail(): void {
    this.setTrailVisible(false);
  }

  public getSpeed(): number {
    return this.velocity.length();
  }

  public getHorizontalDistanceFromOrigin(): number {
    return Math.hypot(this.position.x, this.position.z);
  }

  public dispose(): void {
    this.trailGeometry.dispose();
    (this.trailLine.material as THREE.Material).dispose();
  }
}
