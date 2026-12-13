import * as THREE from 'three';
import { TRADITIONAL_PALETTE, TREE_METRICS } from '../config/config';
import { Easing } from '../core/AnimationEngine';

function createBarkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4b3121';
  ctx.fillRect(0, 0, 256, 256);

  // 纵向自然树皮纹路与深浅裂隙
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 2 + Math.random() * 6;
    const h = 22 + Math.random() * 68;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(28, 16, 9, 0.55)' : 'rgba(108, 74, 52, 0.35)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TrunkSystem {
  readonly mesh: THREE.Mesh;
  private geometry: THREE.BufferGeometry;
  private material: THREE.MeshStandardMaterial;
  private texture: THREE.CanvasTexture;

  constructor(parent: THREE.Object3D) {
    const height = TREE_METRICS.treeTopY - 0.2;
    this.geometry = new THREE.CylinderGeometry(0.045, 0.34, height, 14, 16);
    this.geometry.translate(0, height / 2, 0);

    // 底部根部自然略微外扩 + 轻微有机弯曲
    const pos = this.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const hNorm = y / height;
      const flare = hNorm < 0.12 ? 1 + (0.12 - hNorm) * 2.4 : 1;
      const bendX = Math.sin(hNorm * Math.PI * 1.4) * 0.055;
      const bendZ = Math.cos(hNorm * Math.PI * 1.1) * 0.04;
      pos.setXYZ(i, x * flare + bendX, y, z * flare + bendZ);
    }
    this.geometry.computeVertexNormals();

    this.texture = createBarkTexture();
    this.material = new THREE.MeshStandardMaterial({
      color: TRADITIONAL_PALETTE.trunkBark,
      map: this.texture,
      roughness: 0.94,
      metalness: 0.02,
      transparent: true,
      opacity: 1,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    parent.add(this.mesh);
  }

  update(scatterProgress: number): void {
    const e = Easing.easeInOutCubic(scatterProgress);
    // 散落时树干优雅柔隐下沉，重组时完整归位
    const scale = Math.max(0.01, 1 - e * 0.82);
    this.mesh.scale.set(scale, 1 - e * 0.35, scale);
    this.mesh.position.y = -e * 0.85;
    this.material.opacity = Math.max(0.05, 1 - e * 0.92);
    this.mesh.visible = this.material.opacity > 0.06;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
