import * as THREE from 'three';
import { ANIMATION_CONFIG, TRADITIONAL_PALETTE, TREE_METRICS } from '../config/config';
import { createSeededRandom } from '../core/AnimationEngine';

export class LightStringSystem {
  readonly bulbMesh: THREE.Mesh;
  readonly wireLine: THREE.Line;

  private bulbGeometry: THREE.InstancedBufferGeometry;
  private bulbMaterial: THREE.ShaderMaterial;
  private wireGeometry: THREE.BufferGeometry;
  private wireMaterial: THREE.LineBasicMaterial;
  private maxCount: number;

  constructor(parent: THREE.Object3D, maxCount: number, activeCount: number) {
    this.maxCount = maxCount;
    const rand = createSeededRandom(20260001);

    const sphere = new THREE.SphereGeometry(0.056, 10, 8);
    this.bulbGeometry = new THREE.InstancedBufferGeometry();
    this.bulbGeometry.index = sphere.index;
    this.bulbGeometry.attributes.position = sphere.attributes.position;
    this.bulbGeometry.attributes.normal = sphere.attributes.normal;
    sphere.dispose();

    const treePos = new Float32Array(maxCount * 3);
    const scatterPos = new Float32Array(maxCount * 3);
    const ctrl1 = new Float32Array(maxCount * 3);
    const ctrl2 = new Float32Array(maxCount * 3);
    const colorArr = new Float32Array(maxCount * 3);
    const phaseArr = new Float32Array(maxCount);
    const staggerArr = new Float32Array(maxCount);

    const wirePoints: THREE.Vector3[] = [];
    const { foliageStartY, treeTopY, maxRadius } = TREE_METRICS;
    const totalHeight = treeTopY - foliageStartY - 0.3;
    const spiralTurns = 8.5;

    // 暖黄灯为主 + 适量经典节日红/绿/蓝彩灯点缀
    const palette = TRADITIONAL_PALETTE.lightColors.map((hex) => new THREE.Color(hex));

    for (let i = 0; i < maxCount; i++) {
      const t = i / (maxCount - 1);
      const yBase = foliageStartY + 0.15 + t * totalHeight;
      const angle = t * Math.PI * 2 * spiralTurns;
      // 柔和自然垂弧（每圈 6 段轻垂模拟真实灯串悬挂在枝梢之间）
      const sag = Math.sin(angle * 6) * 0.085 * (1 - t * 0.65);
      const rBase = (maxRadius * Math.pow(1 - t * 0.92, 0.84) + 0.12) * (0.94 + Math.sin(angle * 3) * 0.06);

      const tx = Math.cos(angle) * rBase;
      const ty = yBase + sag;
      const tz = Math.sin(angle) * rBase;

      treePos[i * 3] = tx;
      treePos[i * 3 + 1] = ty;
      treePos[i * 3 + 2] = tz;
      wirePoints.push(new THREE.Vector3(tx, ty, tz));

      // 散落态化作梦幻漂浮暖光萤火
      const sR =
        ANIMATION_CONFIG.scatterRadiusMin * 0.9 +
        rand() * (ANIMATION_CONFIG.scatterRadiusMax - ANIMATION_CONFIG.scatterRadiusMin);
      const sA = angle + (rand() - 0.5) * 1.4;
      const sx = Math.cos(sA) * sR;
      const sy = Math.max(0.8, ty + (rand() - 0.45) * 5.2);
      const sz = Math.sin(sA) * sR;

      scatterPos[i * 3] = sx;
      scatterPos[i * 3 + 1] = sy;
      scatterPos[i * 3 + 2] = sz;

      ctrl1[i * 3] = tx + (sx - tx) * 0.34 + Math.cos(angle + 0.9) * 1.2;
      ctrl1[i * 3 + 1] = ty + (sy - ty) * 0.3 + 1.1;
      ctrl1[i * 3 + 2] = tz + (sz - tz) * 0.34 + Math.sin(angle + 0.9) * 1.2;

      ctrl2[i * 3] = tx + (sx - tx) * 0.72 + Math.cos(sA - 0.8) * 1.2;
      ctrl2[i * 3 + 1] = ty + (sy - ty) * 0.72 + 0.45;
      ctrl2[i * 3 + 2] = tz + (sz - tz) * 0.72 + Math.sin(sA - 0.8) * 1.2;

      // 65% 温馨暖黄/暖白灯 + 35% 经典红绿蓝节日彩灯
      const col = rand() < 0.65 ? palette[rand() < 0.5 ? 0 : rand() < 0.8 ? 1 : 5] : palette[2 + Math.floor(rand() * 3)];
      colorArr[i * 3] = col.r;
      colorArr[i * 3 + 1] = col.g;
      colorArr[i * 3 + 2] = col.b;

      phaseArr[i] = rand() * Math.PI * 2;
      staggerArr[i] = t * 0.24 + rand() * 0.1;
    }

    this.bulbGeometry.setAttribute('aTreePos', new THREE.InstancedBufferAttribute(treePos, 3));
    this.bulbGeometry.setAttribute('aScatterPos', new THREE.InstancedBufferAttribute(scatterPos, 3));
    this.bulbGeometry.setAttribute('aCtrl1', new THREE.InstancedBufferAttribute(ctrl1, 3));
    this.bulbGeometry.setAttribute('aCtrl2', new THREE.InstancedBufferAttribute(ctrl2, 3));
    this.bulbGeometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(colorArr, 3));
    this.bulbGeometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseArr, 1));
    this.bulbGeometry.setAttribute('aStagger', new THREE.InstancedBufferAttribute(staggerArr, 1));

    this.bulbMaterial = new THREE.ShaderMaterial({
      toneMapped: true,
      uniforms: {
        uTime: { value: 0 },
        uScatter: { value: 0 },
        uPhotoProgress: { value: 0 },
        uAudioGlow: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aTreePos;
        attribute vec3 aScatterPos;
        attribute vec3 aCtrl1;
        attribute vec3 aCtrl2;
        attribute vec3 aColor;
        attribute float aPhase;
        attribute float aStagger;

        uniform float uTime;
        uniform float uScatter;
        uniform float uPhotoProgress;
        uniform float uAudioGlow;

        varying vec3 vColor;
        varying float vBrightness;

        float easeInOutCubic(float t) {
          return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
        }

        vec3 cubicBezier(vec3 p0, vec3 p1, vec3 p2, vec3 p3, float t) {
          float u = 1.0 - t;
          return u*u*u*p0 + 3.0*u*u*t*p1 + 3.0*u*t*t*p2 + t*t*t*p3;
        }

        void main() {
          float localT = clamp((uScatter - aStagger) / max(0.001, 1.0 - aStagger), 0.0, 1.0);
          float e = easeInOutCubic(localT);
          vec3 center = cubicBezier(aTreePos, aCtrl1, aCtrl2, aScatterPos, e);

          // 树态轻晃与散落漂浮
          if (e < 0.05) {
            center.x += sin(uTime * 0.95 + aPhase) * 0.02;
          } else {
            center.y += sin(uTime * 0.85 + aPhase * 1.4) * 0.32 * e;
            center.x += cos(uTime * 0.62 + aPhase) * 0.25 * e;
          }

          if (uPhotoProgress > 0.002) {
            vec2 xz = center.xz;
            float r = max(0.01, length(xz));
            center.xz += (xz / r) * (uPhotoProgress * 2.2);
          }

          // 随机柔和呼吸闪烁 + 克制的音乐节拍暖光响应
          float twinkle = 0.72 + 0.28 * sin(uTime * (1.2 + fract(aPhase) * 1.5) + aPhase * 6.2831);
          float audioBoost = 1.0 + uAudioGlow * 0.28;
          vBrightness = twinkle * audioBoost * (1.15 + e * 0.25);
          vColor = aColor;

          float pulseScale = 0.92 + 0.14 * twinkle;
          vec4 wp = modelMatrix * vec4(center + position * pulseScale, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vBrightness;
        void main() {
          // 超过 Bloom 阈值（0.82）的柔亮灯珠，产生自然温暖的节日辉光
          vec3 col = vColor * vBrightness * 1.42;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.bulbMesh = new THREE.Mesh(this.bulbGeometry, this.bulbMaterial);
    this.bulbMesh.frustumCulled = false;
    this.setActiveCount(activeCount);
    parent.add(this.bulbMesh);

    // 暗绿灯串细线（树态自然串联灯珠，散落时渐隐）
    this.wireGeometry = new THREE.BufferGeometry().setFromPoints(wirePoints);
    this.wireMaterial = new THREE.LineBasicMaterial({
      color: 0x183823,
      transparent: true,
      opacity: 0.65,
    });
    this.wireLine = new THREE.Line(this.wireGeometry, this.wireMaterial);
    parent.add(this.wireLine);
  }

  setActiveCount(count: number): void {
    const clamped = Math.max(80, Math.min(this.maxCount, count));
    this.bulbGeometry.instanceCount = clamped;
  }

  update(elapsed: number, scatterProgress: number, photoProgress: number, audioGlow: number): void {
    this.bulbMaterial.uniforms.uTime.value = elapsed;
    this.bulbMaterial.uniforms.uScatter.value = scatterProgress;
    this.bulbMaterial.uniforms.uPhotoProgress.value = photoProgress;
    this.bulbMaterial.uniforms.uAudioGlow.value = audioGlow;

    const wireOpacity = Math.max(0, 0.62 * (1 - scatterProgress * 2.4));
    this.wireMaterial.opacity = wireOpacity;
    this.wireLine.visible = wireOpacity > 0.02;
  }

  dispose(): void {
    this.bulbGeometry.dispose();
    this.bulbMaterial.dispose();
    this.wireGeometry.dispose();
    this.wireMaterial.dispose();
  }
}
