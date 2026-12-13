import * as THREE from 'three';
import { ANIMATION_CONFIG, TRADITIONAL_PALETTE } from '../config/config';
import { Easing, clamp, createSeededRandom, evalCubicBezier } from '../core/AnimationEngine';
import type { AnchorPoint } from './ProceduralTreeData';

interface OrnamentItem {
  treePos: THREE.Vector3;
  treeQuat: THREE.Quaternion;
  treeScale: number;
  ctrl1: THREE.Vector3;
  ctrl2: THREE.Vector3;
  scatterPos: THREE.Vector3;
  scatterQuat: THREE.Quaternion;
  stagger: number;
  phase: number;
  spinSpeed: number;
}

interface OrnamentGroup {
  mesh: THREE.InstancedMesh;
  capMesh?: THREE.InstancedMesh;
  items: OrnamentItem[];
  maxCount: number;
}

function createCandyCaneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#faf7f2';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#c81e27';
  // 斜向红白糖果条纹
  for (let i = -128; i < 256; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 12, 0);
    ctx.lineTo(i + 140, 128);
    ctx.lineTo(i + 128, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCandyCaneGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.24, 0),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0.02, 0.19, 0),
    new THREE.Vector3(0.09, 0.24, 0),
    new THREE.Vector3(0.16, 0.20, 0),
    new THREE.Vector3(0.17, 0.11, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 22, 0.032, 10, false);
  geo.center();
  return geo;
}

function createBowGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // 左右饱满双耳环
  const leftLoop = new THREE.TorusGeometry(0.085, 0.028, 8, 14);
  leftLoop.scale(1.2, 0.72, 0.55);
  leftLoop.translate(-0.085, 0.03, 0);
  leftLoop.rotateZ(0.22);
  parts.push(leftLoop);

  const rightLoop = new THREE.TorusGeometry(0.085, 0.028, 8, 14);
  rightLoop.scale(1.2, 0.72, 0.55);
  rightLoop.translate(0.085, 0.03, 0);
  rightLoop.rotateZ(-0.22);
  parts.push(rightLoop);

  // 中央蝴蝶结芯
  const knot = new THREE.SphereGeometry(0.042, 10, 8);
  knot.scale(0.95, 1.05, 0.8);
  parts.push(knot);

  // 两条自然垂落缎带尾
  const tailL = new THREE.BoxGeometry(0.042, 0.18, 0.016);
  tailL.translate(-0.045, -0.1, 0);
  tailL.rotateZ(-0.26);
  parts.push(tailL);

  const tailR = new THREE.BoxGeometry(0.042, 0.18, 0.016);
  tailR.translate(0.045, -0.1, 0);
  tailR.rotateZ(0.26);
  parts.push(tailR);

  return mergeNonIndexed(parts);
}

function createBellGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0.13),
    new THREE.Vector2(0.042, 0.12),
    new THREE.Vector2(0.065, 0.08),
    new THREE.Vector2(0.082, 0.0),
    new THREE.Vector2(0.118, -0.09),
    new THREE.Vector2(0.125, -0.11),
    new THREE.Vector2(0.105, -0.115),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

function createSnowflakeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.BoxGeometry(0.28, 0.024, 0.018);
    arm.rotateZ((i * Math.PI) / 3);
    parts.push(arm);
  }
  // 细小雪花分叉装饰
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const twig = new THREE.BoxGeometry(0.08, 0.018, 0.016);
    twig.rotateZ(a + Math.PI / 4);
    twig.translate(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0);
    parts.push(twig);
  }
  const core = new THREE.OctahedronGeometry(0.042, 0);
  parts.push(core);
  return mergeNonIndexed(parts);
}

function mergeNonIndexed(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  const totalVerts = nonIndexed.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    g.computeVertexNormals();
    pos.set(g.attributes.position.array as Float32Array, offset * 3);
    norm.set(g.attributes.normal.array as Float32Array, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  }
  geometries.forEach((g) => g.dispose());
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  return merged;
}

export class OrnamentSystem {
  private groups: OrnamentGroup[] = [];
  private baubleGroup!: OrnamentGroup;
  private disposables: Array<{ dispose(): void }> = [];

  // 零堆分配复用临时对象
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpCapPos = new THREE.Vector3();
  private readonly tmpSpinQ = new THREE.Quaternion();
  private readonly tmpSpinAxis = new THREE.Vector3(0.3, 1.0, 0.2).normalize();

  constructor(parent: THREE.Object3D, anchors: AnchorPoint[], maxBaubles: number, activeBaubles: number) {
    const rand = createSeededRandom(20261224);

    // 拷贝并随机打散挂点，避免不同类型装饰物挤在同一侧
    const shuffled = anchors.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // 补足足够数量的挂点
    while (shuffled.length < maxBaubles + 64) {
      const src = anchors[Math.floor(rand() * anchors.length)];
      const jitterPos = src.position.clone();
      const ang = src.azimuth + (rand() - 0.5) * 0.55;
      const rad = Math.hypot(jitterPos.x, jitterPos.z) * (0.85 + rand() * 0.25);
      jitterPos.set(Math.cos(ang) * rad, jitterPos.y + (rand() - 0.5) * 0.35, Math.sin(ang) * rad);
      shuffled.push({
        position: jitterPos,
        normal: new THREE.Vector3(Math.cos(ang), 0.15, Math.sin(ang)).normalize(),
        heightNorm: src.heightNorm,
        azimuth: ang,
        branchIndex: src.branchIndex,
      });
    }

    let cursor = 0;
    const takeAnchors = (n: number): AnchorPoint[] => {
      const slice = shuffled.slice(cursor, cursor + n);
      cursor += n;
      return slice;
    };

    // 1. 经典红 / 金 / 银玻璃质感圣诞球（含金属小挂帽）
    const baubleGeo = new THREE.SphereGeometry(0.165, 18, 14);
    const baubleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.72,
    });
    const capGeo = new THREE.CylinderGeometry(0.036, 0.048, 0.06, 8);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe6c166,
      roughness: 0.3,
      metalness: 0.85,
    });
    this.disposables.push(baubleGeo, baubleMat, capGeo, capMat);

    const baubleAnchors = takeAnchors(maxBaubles);
    const baubleMesh = new THREE.InstancedMesh(baubleGeo, baubleMat, maxBaubles);
    const capMesh = new THREE.InstancedMesh(capGeo, capMat, maxBaubles);
    baubleMesh.castShadow = true;

    const baublePalette = [
      new THREE.Color(TRADITIONAL_PALETTE.baubleRed),
      new THREE.Color(TRADITIONAL_PALETTE.baubleCrimson),
      new THREE.Color(TRADITIONAL_PALETTE.baubleGold),
      new THREE.Color(TRADITIONAL_PALETTE.baubleSilver),
      new THREE.Color(TRADITIONAL_PALETTE.baubleRed),
    ];

    const baubleItems = baubleAnchors.map((a, idx) => {
      baubleMesh.setColorAt(idx, baublePalette[idx % baublePalette.length]);
      return this.makeItem(a, 0.78 + rand() * 0.5, rand, false);
    });
    if (baubleMesh.instanceColor) baubleMesh.instanceColor.needsUpdate = true;

    parent.add(baubleMesh, capMesh);
    this.baubleGroup = { mesh: baubleMesh, capMesh, items: baubleItems, maxCount: maxBaubles };
    this.groups.push(this.baubleGroup);
    this.setActiveBaubleCount(activeBaubles);

    // 2. 红白条纹拐杖糖（18 根）
    const caneGeo = createCandyCaneGeometry();
    const caneTex = createCandyCaneTexture();
    const caneMat = new THREE.MeshStandardMaterial({
      map: caneTex,
      roughness: 0.28,
      metalness: 0.08,
    });
    this.disposables.push(caneGeo, caneTex, caneMat);
    this.addOrnamentGroup(parent, caneGeo, caneMat, takeAnchors(18), rand, 1.05, true);

    // 3. 传统红色丝绒蝴蝶结（16 个）
    const bowGeo = createBowGeometry();
    const bowMat = new THREE.MeshStandardMaterial({
      color: TRADITIONAL_PALETTE.ribbonRed,
      roughness: 0.62,
      metalness: 0.06,
    });
    this.disposables.push(bowGeo, bowMat);
    this.addOrnamentGroup(parent, bowGeo, bowMat, takeAnchors(16), rand, 1.05, true);

    // 4. 金色小铃铛（14 个）
    const bellGeo = createBellGeometry();
    const bellMat = new THREE.MeshStandardMaterial({
      color: TRADITIONAL_PALETTE.bellBrass,
      roughness: 0.24,
      metalness: 0.88,
    });
    this.disposables.push(bellGeo, bellMat);
    this.addOrnamentGroup(parent, bellGeo, bellMat, takeAnchors(14), rand, 1.0, false);

    // 5. 晶莹白色雪花挂饰（16 个）
    const flakeGeo = createSnowflakeGeometry();
    const flakeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      emissive: 0x3a5473,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.35,
    });
    this.disposables.push(flakeGeo, flakeMat);
    this.addOrnamentGroup(parent, flakeGeo, flakeMat, takeAnchors(16), rand, 1.0, true);
  }

  private addOrnamentGroup(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    anchors: AnchorPoint[],
    rand: () => number,
    scaleBase: number,
    faceOutward: boolean
  ): void {
    const count = anchors.length;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.castShadow = true;
    const items = anchors.map((a) => this.makeItem(a, scaleBase * (0.85 + rand() * 0.32), rand, faceOutward));
    parent.add(mesh);
    this.groups.push({ mesh, items, maxCount: count });
  }

  private makeItem(anchor: AnchorPoint, scale: number, rand: () => number, faceOutward: boolean): OrnamentItem {
    const treePos = anchor.position.clone();
    const treeQuat = new THREE.Quaternion();
    if (faceOutward) {
      treeQuat.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.25, -anchor.azimuth + Math.PI / 2, (rand() - 0.5) * 0.2));
    } else {
      treeQuat.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2));
    }

    const sRad =
      ANIMATION_CONFIG.scatterRadiusMin * 0.92 +
      rand() * (ANIMATION_CONFIG.scatterRadiusMax - ANIMATION_CONFIG.scatterRadiusMin) * 0.92;
    const sAng = anchor.azimuth + (rand() - 0.5) * 1.25;
    const scatterPos = new THREE.Vector3(
      Math.cos(sAng) * sRad,
      Math.max(1.0, treePos.y + (rand() - 0.42) * 5.0),
      Math.sin(sAng) * sRad
    );

    const ctrl1 = treePos.clone().lerp(scatterPos, 0.32);
    ctrl1.y += 1.15 + rand() * 0.8;
    const ctrl2 = treePos.clone().lerp(scatterPos, 0.72);
    ctrl2.x += Math.cos(sAng + 1.0) * 1.3;
    ctrl2.z += Math.sin(sAng + 1.0) * 1.3;

    return {
      treePos,
      treeQuat,
      treeScale: scale,
      ctrl1,
      ctrl2,
      scatterPos,
      scatterQuat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2)
      ),
      stagger: clamp(anchor.heightNorm * 0.48 + rand() * 0.52, 0, 1) * ANIMATION_CONFIG.maxStaggerRatio,
      phase: rand() * Math.PI * 2,
      spinSpeed: (0.4 + rand() * 0.85) * (rand() < 0.5 ? -1 : 1),
    };
  }

  setActiveBaubleCount(count: number): void {
    const clamped = Math.max(24, Math.min(this.baubleGroup.maxCount, count));
    this.baubleGroup.mesh.count = clamped;
    if (this.baubleGroup.capMesh) this.baubleGroup.capMesh.count = clamped;
  }

  update(elapsed: number, scatterProgress: number, photoProgress: number): void {
    for (let g = 0; g < this.groups.length; g++) {
      const grp = this.groups[g];
      const count = grp.mesh.count;

      for (let i = 0; i < count; i++) {
        const it = grp.items[i];
        const localT = clamp((scatterProgress - it.stagger) / Math.max(0.001, 1 - it.stagger), 0, 1);
        const eased = Easing.easeInOutCubic(localT);

        if (eased < 0.0005) {
          this.tmpPos.copy(it.treePos);
          // 树枝挂件微风轻晃
          this.tmpPos.x += Math.sin(elapsed * 0.95 + it.phase) * 0.025;
        } else {
          evalCubicBezier(it.treePos, it.ctrl1, it.ctrl2, it.scatterPos, eased, this.tmpPos);
          const floatAmp = eased * 0.32;
          this.tmpPos.y += Math.sin(elapsed * 0.8 + it.phase) * floatAmp;
          this.tmpPos.x += Math.cos(elapsed * 0.58 + it.phase) * floatAmp * 0.65;
          this.tmpPos.z += Math.sin(elapsed * 0.62 + it.phase * 1.2) * floatAmp * 0.65;
        }

        // 照片聚焦时自然向两侧让开
        if (photoProgress > 0.003) {
          const r = Math.hypot(this.tmpPos.x, this.tmpPos.z) || 1;
          const push = photoProgress * 2.25;
          this.tmpPos.x += (this.tmpPos.x / r) * push;
          this.tmpPos.z += (this.tmpPos.z / r) * push;
        }

        // 旋转四元数球面插值 + 散落时缓慢自转
        this.tmpQuat.copy(it.treeQuat).slerp(it.scatterQuat, eased);
        if (eased > 0.01) {
          this.tmpSpinQ.setFromAxisAngle(this.tmpSpinAxis, elapsed * it.spinSpeed * eased);
          this.tmpQuat.premultiply(this.tmpSpinQ);
        }

        this.tmpScale.setScalar(it.treeScale);
        this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        grp.mesh.setMatrixAt(i, this.tmpMat);

        if (grp.capMesh) {
          this.tmpCapPos.set(0, 0.165 * it.treeScale, 0).applyQuaternion(this.tmpQuat).add(this.tmpPos);
          this.tmpMat.compose(this.tmpCapPos, this.tmpQuat, this.tmpScale);
          grp.capMesh.setMatrixAt(i, this.tmpMat);
        }
      }

      grp.mesh.instanceMatrix.needsUpdate = true;
      if (grp.capMesh) grp.capMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
