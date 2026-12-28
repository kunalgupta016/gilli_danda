import * as THREE from 'three';
import type { CameraMode } from '../types/game';

/**
 * Smooth 3rd-person orbit + action follow camera with Broadcast & Gilli-Cam modes.
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0;
  public pitch = 0.26;
  public distance = 4.6;
  public mode: CameraMode = 'follow';

  private readonly currentPos = new THREE.Vector3(0, 2.5, 4.6);
  private readonly currentLook = new THREE.Vector3(0, 0.8, 0);
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private shakeIntensity = 0;
  private baseFov = 56;
  private targetFov = 56;

  constructor(aspect: number) {
    this.baseFov = aspect < 0.85 ? 68 : 56;
    this.targetFov = this.baseFov;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.1, 200);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public addOrbit(deltaYaw: number, deltaPitch: number): void {
    this.yaw -= deltaYaw;
    this.pitch = Math.max(0.08, Math.min(0.85, this.pitch + deltaPitch));
  }

  public triggerImpactPunch(intensity = 0.25): void {
    this.shakeIntensity = Math.min(0.45, intensity);
    this.targetFov = this.baseFov + 8;
  }

  public getAimDirection(out: THREE.Vector3): THREE.Vector3 {
    out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    return out;
  }

  public updateBatterFollow(target: THREE.Vector3, dt: number): void {
    const horizDist = Math.cos(this.pitch) * this.distance;
    const vertDist = Math.sin(this.pitch) * this.distance + 1.25;

    this.desiredPos.set(
      target.x + Math.sin(this.yaw) * horizDist,
      target.y + vertDist,
      target.z + Math.cos(this.yaw) * horizDist
    );
    this.desiredLook.set(
      target.x - Math.sin(this.yaw) * 2.4,
      target.y + 0.95,
      target.z - Math.cos(this.yaw) * 2.4
    );

    this.applySmoothAndShake(dt, 8.5);
  }

  public updateGilliFollow(gilliPos: THREE.Vector3, dt: number): void {
    if (this.mode === 'broadcast') {
      this.desiredPos.set(14, Math.max(5.5, gilliPos.y + 4.5), gilliPos.z * 0.55 + 4);
      this.desiredLook.copy(gilliPos);
      this.applySmoothAndShake(dt, 5.5);
      return;
    }
    if (this.mode === 'gilli-cam') {
      this.desiredPos.set(gilliPos.x + 0.5, gilliPos.y + 0.65, gilliPos.z + 1.4);
      this.desiredLook.set(gilliPos.x, Math.max(0.2, gilliPos.y - 0.15), gilliPos.z - 2.5);
      this.applySmoothAndShake(dt, 14);
      return;
    }

    const offsetBack = 3.8;
    this.desiredPos.set(
      gilliPos.x + Math.sin(this.yaw) * offsetBack,
      Math.max(1.4, gilliPos.y + 1.8),
      gilliPos.z + Math.cos(this.yaw) * offsetBack
    );
    this.desiredLook.copy(gilliPos);

    this.applySmoothAndShake(dt, 6.8);
  }

  private applySmoothAndShake(dt: number, speed: number): void {
    const smooth = 1 - Math.exp(-speed * dt);
    this.currentPos.lerp(this.desiredPos, smooth);
    this.currentLook.lerp(this.desiredLook, smooth);

    this.camera.position.copy(this.currentPos);
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-10 * dt);
    }

    // Smooth FOV recovery
    this.targetFov += (this.baseFov - this.targetFov) * Math.min(1, dt * 6);
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov += (this.targetFov - this.camera.fov) * Math.min(1, dt * 10);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.currentLook);
  }

  public resize(width: number, height: number): void {
    if (height <= 0) return;
    const aspect = width / height;
    this.baseFov = aspect < 0.85 ? 68 : 56;
    this.camera.aspect = aspect;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }
}
