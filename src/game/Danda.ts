import * as THREE from 'three';
import type { DandaStyle } from '../types/game';

export type DandaAnimState = 'idle' | 'flick' | 'swing';

/**
 * Traditional 75cm hardwood Danda with selectable styles (Sheesham, Bamboo, Royal Brass),
 * grip wrap, and crisp 3D flick/swing animations.
 */
export class Danda {
  public readonly group: THREE.Group;
  private readonly stickPivot: THREE.Group;
  private readonly stickMat: THREE.MeshStandardMaterial;
  private readonly gripMat: THREE.MeshStandardMaterial;
  private readonly tipMarker: THREE.Object3D;
  private animState: DandaAnimState = 'idle';
  private animTime = 0;
  private readonly flickDuration = 0.25;
  private readonly swingDuration = 0.28;

  constructor(woodTexture: THREE.Texture, style: DandaStyle = 'sheesham') {
    this.group = new THREE.Group();
    this.stickPivot = new THREE.Group();
    this.group.add(this.stickPivot);

    const geo = new THREE.CylinderGeometry(0.015, 0.021, 0.76, 10);
    geo.translate(0, 0.38, 0);

    this.stickMat = new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.7,
      metalness: 0.04,
    });
    const stick = new THREE.Mesh(geo, this.stickMat);
    stick.castShadow = true;
    this.stickPivot.add(stick);

    const gripGeo = new THREE.CylinderGeometry(0.0218, 0.0222, 0.14, 10);
    gripGeo.translate(0, 0.09, 0);
    this.gripMat = new THREE.MeshStandardMaterial({
      color: 0x8b2f24,
      roughness: 0.88,
    });
    const grip = new THREE.Mesh(gripGeo, this.gripMat);
    this.stickPivot.add(grip);

    this.tipMarker = new THREE.Object3D();
    this.tipMarker.position.set(0, 0.64, 0);
    this.stickPivot.add(this.tipMarker);

    this.setStyle(style);
    this.setIdlePose();
  }

  public setStyle(style: DandaStyle): void {
    if (style === 'bamboo') {
      this.stickMat.color.setHex(0xe2c785);
      this.stickMat.metalness = 0.02;
      this.gripMat.color.setHex(0x1f6e43);
    } else if (style === 'royal') {
      this.stickMat.color.setHex(0x6b3a1e);
      this.stickMat.metalness = 0.25;
      this.gripMat.color.setHex(0xd4af37);
    } else {
      this.stickMat.color.setHex(0xffffff);
      this.stickMat.metalness = 0.04;
      this.gripMat.color.setHex(0x8b2f24);
    }
  }

  public setIdlePose(): void {
    this.animState = 'idle';
    this.animTime = 0;
    this.stickPivot.rotation.set(0.35, 0, -0.55);
  }

  public triggerFlick(): void {
    this.animState = 'flick';
    this.animTime = 0;
  }

  public triggerSwing(): void {
    this.animState = 'swing';
    this.animTime = 0;
  }

  public update(dt: number): void {
    if (this.animState === 'idle') {
      const t = performance.now() * 0.002;
      this.stickPivot.rotation.set(0.35 + Math.sin(t) * 0.03, 0, -0.55);
      return;
    }

    this.animTime += dt;

    if (this.animState === 'flick') {
      const p = Math.min(1, this.animTime / this.flickDuration);
      const angle = p < 0.35 ? -0.4 * (p / 0.35) : -0.4 + 1.6 * ((p - 0.35) / 0.65);
      this.stickPivot.rotation.set(0.8 - angle * 0.7, 0.25, -0.35);
      if (p >= 1) this.animState = 'idle';
    } else if (this.animState === 'swing') {
      const p = Math.min(1, this.animTime / this.swingDuration);
      const sweep = -1.45 + p * 3.05;
      this.stickPivot.rotation.set(1.25, sweep, -0.22);
      if (p >= 1) this.setIdlePose();
    }
  }

  public getSweetSpotWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    return this.tipMarker.getWorldPosition(out);
  }
}
