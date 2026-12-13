import * as THREE from 'three';
import { ANIMATION_CONFIG, TRADITIONAL_PALETTE } from '../config/config';
import { Easing, clamp, evalCubicBezier } from '../core/AnimationEngine';
import type { BranchSegment } from './ProceduralTreeData';

interface BranchRuntime {
  basePos: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  baseScale: THREE.Vector3;
  ctrl1: THREE.Vector3;
  ctrl2: THREE.Vector3;
  scatterPos: THREE.Vector3;
  scatterQuat: THREE.Quaternion;
  stagger: number;
  phase: number;
  heightNorm: number;
}

export class BranchSystem {
  readonly mesh: THREE.InstancedMesh;
  private geometry: THREE.BufferGeometry;
  private material: THREE.MeshStandardMaterial;
  private runtimes: BranchRuntime[] = [];

  // 复用临时对象（零每帧分配）
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpWindQuat = new THREE.Quaternion();
  private readonly tmpMat = new THREE.Matrix4();

  constructor(parent: THREE.Object3D, branches: BranchSegment[]) {
    // 沿 +Y 方向延伸的渐变圆锥木枝，略带弧度
    this.geometry = new THREE.CylinderGeometry(0.24, 1.0, 1.0, 6, 4);
    this.geometry.translate(0, 0.5, 0);

    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      // 轻微自然弯弧
      posAttr.setZ(i, z + Math.sin(y * Math.PI) * 0.08);
    }
    this.geometry.computeVertexNormals();

    this.material = new THREE.MeshStandardMaterial({
      color: TRADITIONAL_PALETTE.branchWood,
      roughness: 0.92,
      metalness: 0.02,
    });

    const up = new THREE.Vector3(0, 1, 0);
    const total = branches.length;
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, total);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    for (let i = 0; i < total; i++) {
      const b = branches[i];
      const baseQuat = new THREE.Quaternion().setFromUnitVectors(up, b.direction);
      const baseScale = new THREE.Vector3(b.baseRadius, b.length, b.baseRadius);
      const scatterQuat = new THREE.Quaternion().setFromEuler(b.scatterRot);

      // 构造柔和外展贝塞尔控制点
      const ctrl1 = b.start.clone().lerp(b.scatterPos, 0.34);
      ctrl1.y += 1.0 + (1 - b.heightNorm) * 0.8;
      const ctrl2 = b.start.clone().lerp(b.scatterPos, 0.72);
      ctrl2.x += Math.cos(b.azimuth + 1.2) * 1.4;
      ctrl2.z += Math.sin(b.azimuth + 1.2) * 1.4;

      this.runtimes.push({
        basePos: b.start.clone(),
        baseQuat,
        baseScale,
        ctrl1,
        ctrl2,
        scatterPos: b.scatterPos.clone(),
        scatterQuat,
        stagger: b.stagger,
        phase: b.floatPhase,
        heightNorm: b.heightNorm,
      });

      this.tmpMat.compose(b.start, baseQuat, baseScale);
      this.mesh.setMatrixAt(i, this.tmpMat);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    parent.add(this.mesh);
  }

  update(elapsed: number, scatterProgress: number, photoProgress: number): void {
    const count = this.runtimes.length;
    const windAmp = ANIMATION_CONFIG.windStrength * (1 - scatterProgress);

    for (let i = 0; i < count; i++) {
      const rt = this.runtimes[i];
      const localT = clamp((scatterProgress - rt.stagger * 0.55) / (1 - rt.stagger * 0.55), 0, 1);
      const eased = Easing.easeInOutCubic(localT);

      // 1. 沿贝塞尔曲线平滑过渡位置
      if (eased < 0.0005) {
        this.tmpPos.copy(rt.basePos);
      } else {
        evalCubicBezier(rt.basePos, rt.ctrl1, rt.ctrl2, rt.scatterPos, eased, this.tmpPos);
        // 散落态轻微漂浮
        const floatAmp = eased * 0.24;
        this.tmpPos.y += Math.sin(elapsed * 0.9 + rt.phase) * floatAmp;
        this.tmpPos.x += Math.cos(elapsed * 0.65 + rt.phase) * floatAmp * 0.5;
      }

      // 照片聚焦时柔和向两侧让开
      if (photoProgress > 0.005) {
        const rad = Math.hypot(this.tmpPos.x, this.tmpPos.z) || 1;
        const push = photoProgress * 1.8;
        this.tmpPos.x += (this.tmpPos.x / rad) * push;
        this.tmpPos.z += (this.tmpPos.z / rad) * push;
      }

      // 2. 四元数球面插值旋转 + 树态微风轻摆
      this.tmpQuat.copy(rt.baseQuat).slerp(rt.scatterQuat, eased);
      if (windAmp > 0.001) {
        const sway = Math.sin(elapsed * ANIMATION_CONFIG.windFrequency + rt.phase) * windAmp * (0.4 + rt.heightNorm * 0.8);
        this.tmpEuler.set(sway, 0, sway * 0.6);
        this.tmpWindQuat.setFromEuler(this.tmpEuler);
        this.tmpQuat.multiply(this.tmpWindQuat);
      }

      // 3. 散落时适当收细枝条，使画面轻盈梦幻
      const scaleMul = 1 - eased * 0.42;
      this.tmpScale.copy(rt.baseScale).multiplyScalar(scaleMul);

      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.mesh.setMatrixAt(i, this.tmpMat);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
