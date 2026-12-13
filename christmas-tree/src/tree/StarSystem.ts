import * as THREE from 'three';
import { TRADITIONAL_PALETTE, TREE_METRICS } from '../config/config';
import { Easing, evalCubicBezier } from '../core/AnimationEngine';

function createStarHaloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 240, 178, 0.85)');
  grad.addColorStop(0.35, 'rgba(255, 210, 102, 0.36)');
  grad.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFivePointStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  const outerR = 0.56;
  const innerR = 0.24;

  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

export class StarSystem {
  readonly group: THREE.Group;
  private starMesh: THREE.Mesh;
  private haloSprite: THREE.Sprite;
  private material: THREE.MeshStandardMaterial;
  private haloMat: THREE.SpriteMaterial;
  private disposables: Array<{ dispose(): void }> = [];

  private readonly treePos = new THREE.Vector3(0, TREE_METRICS.starY, 0);
  private readonly ctrl1 = new THREE.Vector3(1.6, TREE_METRICS.starY + 2.2, 1.2);
  private readonly ctrl2 = new THREE.Vector3(-1.4, TREE_METRICS.starY + 3.0, -1.8);
  private readonly scatterPos = new THREE.Vector3(0.4, TREE_METRICS.starY + 2.1, -0.8);
  private readonly tmpPos = new THREE.Vector3();

  constructor(parent: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.position.copy(this.treePos);

    const geo = createFivePointStarGeometry();
    this.material = new THREE.MeshStandardMaterial({
      color: TRADITIONAL_PALETTE.starGold,
      emissive: 0xffc64b,
      emissiveIntensity: 1.18,
      roughness: 0.22,
      metalness: 0.72,
    });
    this.starMesh = new THREE.Mesh(geo, this.material);
    this.group.add(this.starMesh);

    const haloTex = createStarHaloTexture();
    this.haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.78,
    });
    this.haloSprite = new THREE.Sprite(this.haloMat);
    this.haloSprite.scale.set(2.35, 2.35, 1);
    this.group.add(this.haloSprite);

    parent.add(this.group);
    this.disposables.push(geo, this.material, haloTex, this.haloMat);
  }

  update(elapsed: number, scatterProgress: number, audioGlow: number): void {
    const eased = Easing.easeInOutCubic(scatterProgress);
    evalCubicBezier(this.treePos, this.ctrl1, this.ctrl2, this.scatterPos, eased, this.tmpPos);
    this.tmpPos.y += Math.sin(elapsed * 1.4) * (0.03 + eased * 0.22);
    this.group.position.copy(this.tmpPos);

    // 柔和自转与呼吸辉光
    this.starMesh.rotation.y = elapsed * (0.42 + eased * 0.35);
    this.starMesh.rotation.z = Math.sin(elapsed * 0.9) * 0.06;

    const pulse = 1 + Math.sin(elapsed * 2.2) * 0.1 + audioGlow * 0.22;
    this.material.emissiveIntensity = 1.15 * pulse;
    const haloScale = 2.25 * (0.95 + Math.sin(elapsed * 2.2) * 0.08 + audioGlow * 0.15);
    this.haloSprite.scale.set(haloScale, haloScale, 1);
    this.haloMat.opacity = 0.72 + Math.sin(elapsed * 2.2) * 0.12;
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
