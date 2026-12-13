import * as THREE from 'three';
import { Easing, clamp, createSeededRandom, evalCubicBezier } from '../core/AnimationEngine';

interface GiftItem {
  group: THREE.Group;
  treePos: THREE.Vector3;
  treeQuat: THREE.Quaternion;
  ctrl1: THREE.Vector3;
  ctrl2: THREE.Vector3;
  scatterPos: THREE.Vector3;
  scatterQuat: THREE.Quaternion;
  stagger: number;
  phase: number;
}

const GIFT_STYLES = [
  { box: 0xc2272d, ribbon: 0xf4d078 }, // 经典圣诞红 + 金丝带
  { box: 0x1d5e3a, ribbon: 0xd9383a }, // 森林绿 + 红丝带
  { box: 0xf2e8d5, ribbon: 0xb8242a }, // 暖米白 + 浆果红丝带
  { box: 0x264878, ribbon: 0xe9c46a }, // 冬夜蓝 + 暖金丝带
  { box: 0xd8a24a, ribbon: 0xa61d24 }, // 焦糖金 + 深红丝带
  { box: 0x8f2430, ribbon: 0xebf2f7 }, // 酒红 + 雪白丝带
];

export class GiftSystem {
  private gifts: GiftItem[] = [];
  private disposables: Array<{ dispose(): void }> = [];
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor(parent: THREE.Object3D) {
    const rand = createSeededRandom(20261226);
    const giftCount = 15;

    // 复用基础几何体减少 GPU 分配
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const loopGeo = new THREE.TorusGeometry(0.11, 0.03, 7, 12);
    this.disposables.push(unitBox, loopGeo);

    const boxMats = GIFT_STYLES.map(
      (s) => new THREE.MeshStandardMaterial({ color: s.box, roughness: 0.62, metalness: 0.08 })
    );
    const ribbonMats = GIFT_STYLES.map(
      (s) => new THREE.MeshStandardMaterial({ color: s.ribbon, roughness: 0.34, metalness: 0.35 })
    );
    this.disposables.push(...boxMats, ...ribbonMats);

    // 在树下以两圈错落自然摆放不同大小与朝向的圣诞礼物盒
    for (let i = 0; i < giftCount; i++) {
      const styleIdx = i % GIFT_STYLES.length;
      const ring = i < 8 ? 0 : 1;
      const angle =
        (ring === 0 ? (i / 8) * Math.PI * 2 : ((i - 8) / (giftCount - 8)) * Math.PI * 2 + 0.42) +
        (rand() - 0.5) * 0.28;
      const radius = ring === 0 ? 1.15 + rand() * 0.72 : 2.15 + rand() * 0.9;

      const w = 0.48 + rand() * 0.52;
      const h = 0.36 + rand() * 0.48;
      const d = 0.48 + rand() * 0.48;

      const group = new THREE.Group();

      // 礼盒主体
      const body = new THREE.Mesh(unitBox, boxMats[styleIdx]);
      body.scale.set(w, h, d);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // 盒盖轻微外扩
      const lid = new THREE.Mesh(unitBox, boxMats[styleIdx]);
      lid.scale.set(w + 0.04, 0.09, d + 0.04);
      lid.position.y = h / 2 - 0.025;
      lid.castShadow = true;
      group.add(lid);

      // 十字丝带
      const rib1 = new THREE.Mesh(unitBox, ribbonMats[styleIdx]);
      rib1.scale.set(w + 0.055, h + 0.05, 0.09);
      group.add(rib1);

      const rib2 = new THREE.Mesh(unitBox, ribbonMats[styleIdx]);
      rib2.scale.set(0.09, h + 0.05, d + 0.055);
      group.add(rib2);

      // 盒顶小蝴蝶结
      for (let k = 0; k < 4; k++) {
        const loop = new THREE.Mesh(loopGeo, ribbonMats[styleIdx]);
        loop.position.y = h / 2 + 0.07;
        loop.rotation.y = (k * Math.PI) / 2 + 0.4;
        loop.rotation.x = 0.55;
        loop.scale.setScalar(Math.min(w, d) * 1.15);
        group.add(loop);
      }

      const treePos = new THREE.Vector3(Math.cos(angle) * radius, h / 2, Math.sin(angle) * radius);
      const treeQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));
      group.position.copy(treePos);
      group.quaternion.copy(treeQuat);
      parent.add(group);

      // 散落时礼物轻盈漂浮至中低空环绕
      const sRad = 5.4 + rand() * 4.5;
      const scatterPos = new THREE.Vector3(
        Math.cos(angle + 0.5) * sRad,
        1.1 + rand() * 3.8,
        Math.sin(angle + 0.5) * sRad
      );
      const ctrl1 = treePos.clone().lerp(scatterPos, 0.35);
      ctrl1.y += 1.6;
      const ctrl2 = treePos.clone().lerp(scatterPos, 0.72);
      ctrl2.y += 0.9;

      this.gifts.push({
        group,
        treePos,
        treeQuat,
        ctrl1,
        ctrl2,
        scatterPos,
        scatterQuat: new THREE.Quaternion().setFromEuler(
          new THREE.Euler((rand() - 0.5) * 1.2, rand() * Math.PI * 2, (rand() - 0.5) * 1.2)
        ),
        stagger: rand() * 0.24,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  update(elapsed: number, scatterProgress: number, photoProgress: number): void {
    for (let i = 0; i < this.gifts.length; i++) {
      const g = this.gifts[i];
      const localT = clamp((scatterProgress - g.stagger) / Math.max(0.001, 1 - g.stagger), 0, 1);
      const eased = Easing.easeInOutCubic(localT);

      if (eased < 0.0005) {
        this.tmpPos.copy(g.treePos);
      } else {
        evalCubicBezier(g.treePos, g.ctrl1, g.ctrl2, g.scatterPos, eased, this.tmpPos);
        this.tmpPos.y += Math.sin(elapsed * 0.75 + g.phase) * 0.24 * eased;
      }

      if (photoProgress > 0.003) {
        const r = Math.hypot(this.tmpPos.x, this.tmpPos.z) || 1;
        this.tmpPos.x += (this.tmpPos.x / r) * photoProgress * 1.6;
        this.tmpPos.z += (this.tmpPos.z / r) * photoProgress * 1.6;
      }

      this.tmpQuat.copy(g.treeQuat).slerp(g.scatterQuat, eased);
      g.group.position.copy(this.tmpPos);
      g.group.quaternion.copy(this.tmpQuat);
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
