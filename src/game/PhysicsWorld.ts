import RAPIER from '@dimforge/rapier3d-compat';

let rapierInitPromise: Promise<void> | null = null;

export function ensureRapierInit(): Promise<void> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init().then(() => undefined);
  }
  return rapierInitPromise;
}

export interface PhysicsContactEvent {
  handle1: number;
  handle2: number;
  started: boolean;
}

/**
 * Wraps the Rapier3D physics world, static environment colliders,
 * and dynamic Gilli rigid body simulation.
 */
export class PhysicsWorld {
  public readonly world: RAPIER.World;
  public readonly eventQueue: RAPIER.EventQueue;
  public groundColliderHandle = -1;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.eventQueue = new RAPIER.EventQueue(true);
    this.createGround();
  }

  private createGround(): void {
    // Large dusty village ground plane
    const groundBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0);
    const groundBody = this.world.createRigidBody(groundBodyDesc);
    const groundColliderDesc = RAPIER.ColliderDesc.cuboid(140, 0.5, 140)
      .setFriction(0.82)
      .setRestitution(0.32);
    const collider = this.world.createCollider(groundColliderDesc, groundBody);
    this.groundColliderHandle = collider.handle;
  }

  public addStaticBox(
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    restitution = 0.25,
    friction = 0.7
  ): RAPIER.Collider {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z);
    const body = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setRestitution(restitution)
      .setFriction(friction);
    return this.world.createCollider(colDesc, body);
  }

  public addStaticCylinder(
    x: number,
    y: number,
    z: number,
    halfHeight: number,
    radius: number,
    restitution = 0.3
  ): RAPIER.Collider {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z);
    const body = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.cylinder(halfHeight, radius)
      .setRestitution(restitution)
      .setFriction(0.65);
    return this.world.createCollider(colDesc, body);
  }

  public step(dt: number, onCollision?: (h1: number, h2: number, started: boolean) => void): void {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;

    let substeps = 0;
    const events: PhysicsContactEvent[] = [];
    while (this.accumulator >= this.fixedDt && substeps < 3) {
      this.world.step(this.eventQueue);
      this.eventQueue.drainCollisionEvents((handle1, handle2, started) => {
        if (onCollision && started) {
          events.push({ handle1, handle2, started });
        }
      });
      this.accumulator -= this.fixedDt;
      substeps++;
    }
    if (onCollision) {
      for (const ev of events) {
        onCollision(ev.handle1, ev.handle2, ev.started);
      }
    }
  }

  public dispose(): void {
    this.eventQueue.free();
    this.world.free();
  }
}
