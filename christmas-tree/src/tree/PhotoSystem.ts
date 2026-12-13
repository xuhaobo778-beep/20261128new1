import * as THREE from 'three';
import gsap from 'gsap';
import { ANIMATION_CONFIG } from '../config/config';
import { Easing, clamp, createSeededRandom, evalCubicBezier, slerpDamp } from '../core/AnimationEngine';
import type { AnchorPoint } from './ProceduralTreeData';

interface PhotoEntry {
  index: number;
  name: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  texture: THREE.Texture;
  objectUrl: string;
  treePos: THREE.Vector3;
  treeQuat: THREE.Quaternion;
  ctrl1: THREE.Vector3;
  ctrl2: THREE.Vector3;
  scatterPos: THREE.Vector3;
  scatterQuat: THREE.Quaternion;
  stagger: number;
  phase: number;
  /** 每张照片独立的平滑聚焦进度（由 GSAP 驱动，确保 0.6~0.9s 丝滑曲线） */
  focusState: { weight: number };
  focusTween?: gsap.core.Tween;
  curPos: THREE.Vector3;
  curQuat: THREE.Quaternion;
  curScale: number;
}

export class PhotoSystem {
  private parent: THREE.Object3D;
  private anchors: AnchorPoint[];
  private entries: PhotoEntry[] = [];
  private sharedMaterials: {
    wood: THREE.MeshStandardMaterial;
    red: THREE.MeshStandardMaterial;
    matBoard: THREE.MeshStandardMaterial;
    hook: THREE.MeshStandardMaterial;
  };
  private hookGeo: THREE.TorusGeometry;
  private raycaster = new THREE.Raycaster();

  // 零堆分配复用变量
  private readonly tmpBasePos = new THREE.Vector3();
  private readonly tmpBaseQuat = new THREE.Quaternion();
  private readonly tmpFocusWorld = new THREE.Vector3();
  private readonly tmpFocusLocal = new THREE.Vector3();
  private readonly tmpCamDir = new THREE.Vector3();
  private readonly tmpParentInvQ = new THREE.Quaternion();
  private readonly tmpFocusQuat = new THREE.Quaternion();
  private readonly tmpScreenPos = new THREE.Vector3();
  private readonly tmpWorldPos = new THREE.Vector3();

  constructor(parent: THREE.Object3D, anchors: AnchorPoint[]) {
    this.parent = parent;
    this.anchors = anchors;

    this.sharedMaterials = {
      wood: new THREE.MeshStandardMaterial({ color: 0x6f4327, roughness: 0.58, metalness: 0.08 }),
      red: new THREE.MeshStandardMaterial({ color: 0xa61e26, roughness: 0.45, metalness: 0.14 }),
      matBoard: new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.85, metalness: 0.0 }),
      hook: new THREE.MeshStandardMaterial({ color: 0xe6c166, roughness: 0.3, metalness: 0.85 }),
    };
    this.hookGeo = new THREE.TorusGeometry(0.055, 0.014, 8, 14);
  }

  getCount(): number {
    return this.entries.length;
  }

  getPhotoName(index: number): string {
    return this.entries[index]?.name ?? '圣诞回忆';
  }

  /**
   * 浏览器本地加载 1~30 张照片，保持原始长宽比，未上传时不创建任何空白相框
   */
  async loadFiles(fileList: FileList | File[]): Promise<number> {
    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 30);
    if (files.length === 0) return 0;

    this.clearPhotos();

    const rand = createSeededRandom(20261231);
    const loader = new THREE.TextureLoader();

    const loaded = await Promise.all(
      files.map(
        (file, idx) =>
          new Promise<{ file: File; texture: THREE.Texture; url: string; idx: number } | null>((resolve) => {
            const url = URL.createObjectURL(file);
            loader.load(
              url,
              (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                texture.anisotropy = 4;
                resolve({ file, texture, url, idx });
              },
              undefined,
              () => {
                URL.revokeObjectURL(url);
                resolve(null);
              }
            );
          })
      )
    );

    const valid = loaded.filter((x): x is NonNullable<typeof x> => x !== null);
    valid.forEach((item, i) => {
      const anchor = this.pickAnchor(i, valid.length, rand);
      const entry = this.buildPhotoFrame(item.idx, item.file.name, item.texture, item.url, anchor, rand);
      this.entries.push(entry);
      this.parent.add(entry.group);
    });

    return this.entries.length;
  }

  private pickAnchor(idx: number, total: number, rand: () => number): AnchorPoint {
    if (this.anchors.length === 0) {
      const a = (idx / Math.max(1, total)) * Math.PI * 2;
      return {
        position: new THREE.Vector3(Math.cos(a) * 2.2, 3.2 + (idx % 4) * 1.1, Math.sin(a) * 2.2),
        normal: new THREE.Vector3(Math.cos(a), 0.1, Math.sin(a)).normalize(),
        heightNorm: 0.45,
        azimuth: a,
        branchIndex: 0,
      };
    }

    // 尽量均匀覆盖整个树身 360° 与不同高度层
    const step = Math.max(1, Math.floor(this.anchors.length / Math.max(1, total)));
    const base = this.anchors[(idx * step) % this.anchors.length];
    if (idx < this.anchors.length) {
      return base;
    }
    const extraAz = base.azimuth + (rand() - 0.5) * 0.5;
    const rad = Math.hypot(base.position.x, base.position.z) * (0.94 + rand() * 0.14);
    return {
      position: new THREE.Vector3(Math.cos(extraAz) * rad, base.position.y + (rand() - 0.5) * 0.4, Math.sin(extraAz) * rad),
      normal: new THREE.Vector3(Math.cos(extraAz), 0.1, Math.sin(extraAz)).normalize(),
      heightNorm: base.heightNorm,
      azimuth: extraAz,
      branchIndex: base.branchIndex,
    };
  }

  private buildPhotoFrame(
    index: number,
    rawName: string,
    texture: THREE.Texture,
    objectUrl: string,
    anchor: AnchorPoint,
    rand: () => number
  ): PhotoEntry {
    const img = texture.image as { width?: number; height?: number } | undefined;
    const naturalW = img?.width || 4;
    const naturalH = img?.height || 3;
    const aspect = clamp(naturalW / Math.max(1, naturalH), 0.52, 1.9);

    // 保持原始长宽比，视觉面积均衡
    const maxEdge = 0.72;
    const photoW = aspect >= 1 ? maxEdge : maxEdge * aspect;
    const photoH = aspect >= 1 ? maxEdge / aspect : maxEdge;

    const border = 0.065;
    const matPad = 0.032;
    const outerW = photoW + (border + matPad) * 2;
    const outerH = photoH + (border + matPad) * 2;
    const depth = 0.055;

    const group = new THREE.Group();

    // 传统木质或圣诞红相框外壳
    const frameMat = index % 2 === 0 ? this.sharedMaterials.wood : this.sharedMaterials.red;
    const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(outerW, outerH, depth), frameMat);
    frameMesh.castShadow = true;
    group.add(frameMesh);

    // 暖米白内衬卡纸
    const matMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(photoW + matPad * 2, photoH + matPad * 2),
      this.sharedMaterials.matBoard
    );
    matMesh.position.z = depth / 2 + 0.002;
    group.add(matMesh);

    // 照片主体（双面可拾取，避免纯白强反光，保持色彩真实）
    const photoMat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.52,
      metalness: 0.02,
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 0.16,
    });
    const photoMesh = new THREE.Mesh(new THREE.PlaneGeometry(photoW, photoH), photoMat);
    photoMesh.position.z = depth / 2 + 0.006;
    photoMesh.userData.photoIndex = index;
    group.add(photoMesh);

    // 相框顶部金色挂环
    const hook = new THREE.Mesh(this.hookGeo, this.sharedMaterials.hook);
    hook.position.set(0, outerH / 2 + 0.035, 0);
    group.add(hook);

    // 朝向树体外侧自然悬挂
    const treePos = anchor.position.clone();
    const lookTarget = treePos.clone().add(anchor.normal);
    const dummy = new THREE.Object3D();
    dummy.position.copy(treePos);
    dummy.lookAt(lookTarget);
    dummy.rotateZ((rand() - 0.5) * 0.12);
    const treeQuat = dummy.quaternion.clone();

    // 散落态：在镜头周围形成环绕飘浮的纪念相册圈
    const sRad = 5.4 + rand() * 3.6;
    const sAng = anchor.azimuth + (rand() - 0.5) * 0.85;
    const scatterPos = new THREE.Vector3(
      Math.cos(sAng) * sRad,
      2.2 + rand() * 5.2,
      Math.sin(sAng) * sRad
    );
    const scatterDummy = new THREE.Object3D();
    scatterDummy.position.copy(scatterPos);
    scatterDummy.lookAt(0, scatterPos.y, 0);
    scatterDummy.rotateY(Math.PI);
    const scatterQuat = scatterDummy.quaternion.clone();

    const ctrl1 = treePos.clone().lerp(scatterPos, 0.35);
    ctrl1.y += 1.0;
    const ctrl2 = treePos.clone().lerp(scatterPos, 0.72);
    ctrl2.y += 0.5;

    group.position.copy(treePos);
    group.quaternion.copy(treeQuat);

    const cleanName = rawName.replace(/\.[^.]+$/, '') || `圣诞回忆 #${index + 1}`;
    return {
      index,
      name: cleanName,
      group,
      hitMesh: photoMesh,
      texture,
      objectUrl,
      treePos,
      treeQuat,
      ctrl1,
      ctrl2,
      scatterPos,
      scatterQuat,
      stagger: rand() * 0.22,
      phase: rand() * Math.PI * 2,
      focusState: { weight: 0 },
      curPos: treePos.clone(),
      curQuat: treeQuat.clone(),
      curScale: 1,
    };
  }

  /**
   * 使用 GSAP 控制照片聚焦与返回（0.6~0.9s 平滑曲线，随时打断无缝衔接）
   */
  setFocusedIndex(focusedIndex: number): void {
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      const target = i === focusedIndex ? 1 : 0;
      entry.focusTween?.kill();
      entry.focusTween = gsap.to(entry.focusState, {
        weight: target,
        duration: target > 0.5 ? ANIMATION_CONFIG.photoFocusDuration : ANIMATION_CONFIG.photoReturnDuration,
        ease: target > 0.5 ? 'power3.out' : 'power2.inOut',
        overwrite: true,
      });
    }
  }

  /**
   * 鼠标 / 触屏射线命中检测
   */
  pickByPointer(ndcX: number, ndcY: number, camera: THREE.PerspectiveCamera): number {
    if (this.entries.length === 0) return -1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const targets = this.entries.map((e) => e.hitMesh);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0 && typeof hits[0].object.userData.photoIndex === 'number') {
      return hits[0].object.userData.photoIndex;
    }
    return -1;
  }

  /**
   * 手势捏合时选择距离屏幕视觉中心最近的一张可见照片
   */
  pickNearestToCenter(camera: THREE.PerspectiveCamera): number {
    if (this.entries.length === 0) return -1;
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      entry.group.getWorldPosition(this.tmpWorldPos);
      this.tmpScreenPos.copy(this.tmpWorldPos).project(camera);
      // 优先选择在相机前方的照片
      const behindPenalty = this.tmpScreenPos.z > 1 ? 5 : 0;
      const d = Math.hypot(this.tmpScreenPos.x, this.tmpScreenPos.y) + behindPenalty;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  update(
    dt: number,
    elapsed: number,
    scatterProgress: number,
    globalPhotoProgress: number,
    camera: THREE.PerspectiveCamera
  ): void {
    if (this.entries.length === 0) return;

    // 计算相机正前方 4.1 米处的局部目标坐标，使聚焦照片始终居中面向观者
    camera.getWorldDirection(this.tmpCamDir);
    this.tmpFocusWorld.copy(camera.position).addScaledVector(this.tmpCamDir, 4.15);
    this.tmpFocusLocal.copy(this.tmpFocusWorld);
    this.parent.worldToLocal(this.tmpFocusLocal);

    this.parent.getWorldQuaternion(this.tmpParentInvQ).invert();
    this.tmpFocusQuat.copy(this.tmpParentInvQ).multiply(camera.quaternion);

    const smoothLambda = 12;

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const localT = clamp((scatterProgress - e.stagger) / Math.max(0.001, 1 - e.stagger), 0, 1);
      const eased = Easing.easeInOutCubic(localT);

      if (eased < 0.0005) {
        this.tmpBasePos.copy(e.treePos);
        this.tmpBasePos.x += Math.sin(elapsed * 0.9 + e.phase) * 0.02;
      } else {
        evalCubicBezier(e.treePos, e.ctrl1, e.ctrl2, e.scatterPos, eased, this.tmpBasePos);
        this.tmpBasePos.y += Math.sin(elapsed * 0.72 + e.phase) * 0.25 * eased;
      }

      // 非聚焦照片在他人聚焦时自然让开
      const fw = e.focusState.weight;
      if (globalPhotoProgress > 0.003 && fw < 0.1) {
        const r = Math.hypot(this.tmpBasePos.x, this.tmpBasePos.z) || 1;
        this.tmpBasePos.x += (this.tmpBasePos.x / r) * globalPhotoProgress * 2.2;
        this.tmpBasePos.z += (this.tmpBasePos.z / r) * globalPhotoProgress * 2.2;
      }

      this.tmpBaseQuat.copy(e.treeQuat).slerp(e.scatterQuat, eased);

      // 混合普通态与镜头聚焦态
      if (fw > 0.001) {
        this.tmpBasePos.lerp(this.tmpFocusLocal, fw);
        this.tmpBaseQuat.slerp(this.tmpFocusQuat, fw);
      }

      const alpha = 1 - Math.exp(-smoothLambda * Math.min(dt, 0.05));
      e.curPos.lerp(this.tmpBasePos, alpha);
      slerpDamp(e.curQuat, this.tmpBaseQuat, smoothLambda, dt);
      const targetScale = 1 + eased * 0.25 + fw * 2.35;
      e.curScale += (targetScale - e.curScale) * alpha;

      e.group.position.copy(e.curPos);
      e.group.quaternion.copy(e.curQuat);
      e.group.scale.setScalar(e.curScale);
    }
  }

  clearPhotos(): void {
    for (const e of this.entries) {
      e.focusTween?.kill();
      this.parent.remove(e.group);
      e.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry !== this.hookGeo) obj.geometry.dispose();
          const m = obj.material;
          if (
            m instanceof THREE.Material &&
            m !== this.sharedMaterials.wood &&
            m !== this.sharedMaterials.red &&
            m !== this.sharedMaterials.matBoard &&
            m !== this.sharedMaterials.hook
          ) {
            m.dispose();
          }
        }
      });
      e.texture.dispose();
      URL.revokeObjectURL(e.objectUrl);
    }
    this.entries = [];
  }

  dispose(): void {
    this.clearPhotos();
    this.hookGeo.dispose();
    this.sharedMaterials.wood.dispose();
    this.sharedMaterials.red.dispose();
    this.sharedMaterials.matBoard.dispose();
    this.sharedMaterials.hook.dispose();
  }
}
