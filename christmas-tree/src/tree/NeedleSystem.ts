import * as THREE from 'three';
import { ANIMATION_CONFIG, TRADITIONAL_PALETTE, TREE_METRICS } from '../config/config';
import { createSeededRandom } from '../core/AnimationEngine';
import { evalQuadraticPoint, type BranchSegment } from './ProceduralTreeData';

/**
 * 程序化生成逼真云杉松针小枝纹理（透明镂空松针簇 + 木质细茎）
 * 彻底避免“规则绿锥”或“发光圆点云”的假象，呈现真实松针锯齿质感
 */
function createPineSprigTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const rand = createSeededRandom(778899);

  // 中央细木质枝芯（高亮度基调，着色时由实例 vColor 精准还原松翠色彩）
  ctx.strokeStyle = '#735842';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.94);
  ctx.lineTo(size * 0.5, size * 0.14);
  ctx.stroke();

  // 沿细枝两侧密集斜生的细腻松针（明亮中性绿亮度底图，避免与线性顶点色二次压暗）
  const needlePairs = 58;
  for (let i = 0; i < needlePairs; i++) {
    const t = i / (needlePairs - 1); // 0 根部 -> 1 梢尖
    const y = size * (0.93 - t * 0.79);
    const maxLen = size * (0.44 * (1 - t * 0.58) + 0.11);

    for (const side of [-1, 1]) {
      const angle = side * (0.44 + (1 - t) * 0.44 + (rand() - 0.5) * 0.24);
      const len = maxLen * (0.74 + rand() * 0.44);
      const ex = size * 0.5 + Math.sin(angle) * len;
      const ey = y - Math.cos(angle) * len;

      const shade = rand();
      ctx.strokeStyle =
        shade < 0.3 ? '#88b392' : shade < 0.7 ? '#b2dbba' : '#d6f5dc';
      ctx.lineWidth = 2.9 + (1 - t) * 1.4;
      ctx.beginPath();
      ctx.moveTo(size * 0.5, y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }

  // 顶端放射状新芽松针
  for (let k = -3; k <= 3; k++) {
    const a = k * 0.22;
    const len = 30 + rand() * 16;
    ctx.strokeStyle = '#d4f5db';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.15);
    ctx.lineTo(size * 0.5 + Math.sin(a) * len, size * 0.15 - Math.cos(a) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 构造三维交叉立体松枝簇几何（3 片不同倾角交叉的微型松枝面片）
 * 任意角度观看均立体饱满、不扁平
 */
function createSprigClusterGeometry(): THREE.BufferGeometry {
  const planes: THREE.PlaneGeometry[] = [];
  const angles = [
    { rx: 0.18, ry: 0, rz: 0 },
    { rx: -0.14, ry: Math.PI / 3, rz: 0.15 },
    { rx: 0.12, ry: -Math.PI / 3, rz: -0.15 },
  ];

  for (const ang of angles) {
    const p = new THREE.PlaneGeometry(0.64, 0.74, 1, 2);
    p.translate(0, 0.32, 0);
    // 轻微弧度令松枝更蓬松
    const pos = p.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      pos.setZ(i, pos.getZ(i) + py * py * 0.18);
    }
    p.rotateX(ang.rx);
    p.rotateY(ang.ry);
    p.rotateZ(ang.rz);
    p.computeVertexNormals();
    planes.push(p);
  }

  // 合并为单一 BufferGeometry
  const totalVerts = planes.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices: number[] = [];

  let vOffset = 0;
  for (const g of planes) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, vOffset * 3);
    normals.set(norm.array as Float32Array, vOffset * 3);
    uvs.set(uv.array as Float32Array, vOffset * 2);
    const idx = g.index!;
    for (let i = 0; i < idx.count; i++) {
      indices.push(idx.getX(i) + vOffset);
    }
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  return merged;
}

export class NeedleSystem {
  readonly mesh: THREE.Mesh;
  private geometry: THREE.InstancedBufferGeometry;
  private material: THREE.ShaderMaterial;
  private texture: THREE.CanvasTexture;
  private maxCount: number;

  constructor(parent: THREE.Object3D, branches: BranchSegment[], maxCount: number, initialCount: number) {
    this.maxCount = maxCount;
    const baseGeo = createSprigClusterGeometry();

    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.index = baseGeo.index;
    this.geometry.attributes.position = baseGeo.attributes.position;
    this.geometry.attributes.normal = baseGeo.attributes.normal;
    this.geometry.attributes.uv = baseGeo.attributes.uv;
    baseGeo.dispose();

    const treePos = new Float32Array(maxCount * 3);
    const treeQuat = new Float32Array(maxCount * 4);
    const scaleArr = new Float32Array(maxCount);
    const colorArr = new Float32Array(maxCount * 3);
    const snowArr = new Float32Array(maxCount);
    const scatterPos = new Float32Array(maxCount * 3);
    const ctrl1Arr = new Float32Array(maxCount * 3);
    const ctrl2Arr = new Float32Array(maxCount * 3);
    const staggerArr = new Float32Array(maxCount);
    const phaseArr = new Float32Array(maxCount);

    const rand = createSeededRandom(20261213);
    const colorDark = new THREE.Color(TRADITIONAL_PALETTE.pineDark);
    const colorMid = new THREE.Color(TRADITIONAL_PALETTE.pineMid);
    const colorBright = new THREE.Color(TRADITIONAL_PALETTE.pineBright);
    const tmpCol = new THREE.Color();
    const tmpPt = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const tmpSide = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpUp = new THREE.Vector3(0, 1, 0);
    const tmpEuler = new THREE.Euler();
    const tmpJitterQ = new THREE.Quaternion();

    // 按枝长加权分配松针簇，令底枝丰茂、顶梢精致、层间有自然呼吸感
    const branchWeights = branches.map((b) => Math.pow(b.length, 1.18) + 0.18);
    const totalWeight = branchWeights.reduce((a, b) => a + b, 0);

    // 预留约 4% 集中在树顶冠尖，构成挺拔自然的树冠顶尖
    const crownReserve = Math.floor(maxCount * 0.04);
    const branchClusters = maxCount - crownReserve;

    for (let i = 0; i < maxCount; i++) {
      let heightNorm = 0;
      let azimuth = 0;
      let radialNorm = 0;
      let hasSnowBranch = true;

      if (i < branchClusters) {
        // 加权抽取一条主枝
        let rPick = rand() * totalWeight;
        let bIdx = 0;
        for (let k = 0; k < branches.length; k++) {
          rPick -= branchWeights[k];
          if (rPick <= 0) {
            bIdx = k;
            break;
          }
        }
        const br = branches[bIdx];
        heightNorm = br.heightNorm;
        azimuth = br.azimuth;
        hasSnowBranch = br.hasSnow;

        // 沿主枝采样，越靠近外段越向左右侧生细枝展开（呈真实羽状松枝）
        const along = 0.14 + Math.pow(rand(), 0.78) * 0.86;
        radialNorm = along;
        evalQuadraticPoint(br.start, br.mid, br.end, along, tmpPt);

        // 侧向羽状分支偏移
        const sideSign = rand() < 0.5 ? -1 : 1;
        const lateralMax = (0.14 + (1 - heightNorm) * 0.48) * (1 - Math.abs(along - 0.58) * 0.7);
        const lateral = sideSign * (0.06 + rand() * lateralMax);
        const perpX = -Math.sin(azimuth);
        const perpZ = Math.cos(azimuth);

        tmpPt.x += perpX * lateral + (rand() - 0.5) * 0.12;
        tmpPt.y += (rand() - 0.42) * (0.14 + (1 - heightNorm) * 0.16);
        tmpPt.z += perpZ * lateral + (rand() - 0.5) * 0.12;

        // 松枝簇朝向沿主枝 + 侧枝斜向外伸展，自然蓬松
        tmpSide.set(
          Math.cos(azimuth) * 0.85 + perpX * sideSign * 0.55,
          0.18 + heightNorm * 0.35 + (rand() - 0.5) * 0.32,
          Math.sin(azimuth) * 0.85 + perpZ * sideSign * 0.55
        ).normalize();
        tmpQuat.setFromUnitVectors(tmpUp, tmpSide);
      } else {
        // 树冠最顶端丰满的收尖嫩枝
        const ct = rand();
        heightNorm = 0.92 + ct * 0.08;
        azimuth = rand() * Math.PI * 2;
        radialNorm = 0.4 + rand() * 0.6;
        const cr = (1 - ct) * 0.32 + 0.03;
        tmpPt.set(
          Math.cos(azimuth) * cr,
          TREE_METRICS.treeTopY - 0.55 + ct * 0.68,
          Math.sin(azimuth) * cr
        );
        tmpDir.set(Math.cos(azimuth) * 0.45, 0.9, Math.sin(azimuth) * 0.45).normalize();
        tmpQuat.setFromUnitVectors(tmpUp, tmpDir);
      }

      tmpEuler.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
      tmpJitterQ.setFromEuler(tmpEuler);
      tmpQuat.multiply(tmpJitterQ);

      treePos[i * 3] = tmpPt.x;
      treePos[i * 3 + 1] = tmpPt.y;
      treePos[i * 3 + 2] = tmpPt.z;

      treeQuat[i * 4] = tmpQuat.x;
      treeQuat[i * 4 + 1] = tmpQuat.y;
      treeQuat[i * 4 + 2] = tmpQuat.z;
      treeQuat[i * 4 + 3] = tmpQuat.w;

      // 尺度：底层丰满厚实，顶部精致纤细
      scaleArr[i] = (0.72 + (1 - heightNorm) * 0.58) * (0.76 + rand() * 0.52);

      // 颜色：内侧近干呈深松绿，中段呈经典松翠，梢尖更鲜活
      if (radialNorm < 0.45) {
        tmpCol.copy(colorDark).lerp(colorMid, radialNorm / 0.45);
      } else {
        tmpCol.copy(colorMid).lerp(colorBright, (radialNorm - 0.45) / 0.55);
      }
      const colorJitter = 0.9 + rand() * 0.2;
      colorArr[i * 3] = tmpCol.r * colorJitter;
      colorArr[i * 3 + 1] = tmpCol.g * colorJitter;
      colorArr[i * 3 + 2] = tmpCol.b * colorJitter;

      // 少量积雪自然覆在部分外露枝梢上方
      snowArr[i] = hasSnowBranch && radialNorm > 0.52 && rand() < 0.34 ? 0.35 + rand() * 0.6 : 0.0;

      // 散落目标位置 + 三次贝塞尔曲线控制点（弧形柔缓散开）
      const sRad =
        ANIMATION_CONFIG.scatterRadiusMin +
        rand() * (ANIMATION_CONFIG.scatterRadiusMax - ANIMATION_CONFIG.scatterRadiusMin);
      const sAz = azimuth + (rand() - 0.5) * 1.4;
      const sx = Math.cos(sAz) * sRad;
      const sy = Math.max(0.6, tmpPt.y + (rand() - 0.45) * 5.4);
      const sz = Math.sin(sAz) * sRad;

      scatterPos[i * 3] = sx;
      scatterPos[i * 3 + 1] = sy;
      scatterPos[i * 3 + 2] = sz;

      // 控制点 1：沿径向微上扬 + 螺旋偏转，使散落与聚合呈现丝带般自然弧线
      const swirl1 = azimuth + 0.65;
      ctrl1Arr[i * 3] = tmpPt.x + (sx - tmpPt.x) * 0.32 + Math.cos(swirl1) * 1.1;
      ctrl1Arr[i * 3 + 1] = tmpPt.y + (sy - tmpPt.y) * 0.3 + 0.9 + rand() * 0.9;
      ctrl1Arr[i * 3 + 2] = tmpPt.z + (sz - tmpPt.z) * 0.32 + Math.sin(swirl1) * 1.1;

      const swirl2 = sAz - 0.55;
      ctrl2Arr[i * 3] = tmpPt.x + (sx - tmpPt.x) * 0.72 + Math.cos(swirl2) * 1.2;
      ctrl2Arr[i * 3 + 1] = tmpPt.y + (sy - tmpPt.y) * 0.75 + 0.4;
      ctrl2Arr[i * 3 + 2] = tmpPt.z + (sz - tmpPt.z) * 0.72 + Math.sin(swirl2) * 1.2;

      // 错峰参数（不同高度与深度的松针依次启动和回落）
      staggerArr[i] = clamp01(heightNorm * 0.52 + (1 - radialNorm) * 0.24 + rand() * 0.24) * ANIMATION_CONFIG.maxStaggerRatio;
      phaseArr[i] = rand() * Math.PI * 2;
    }

    this.geometry.setAttribute('aTreePos', new THREE.InstancedBufferAttribute(treePos, 3));
    this.geometry.setAttribute('aTreeQuat', new THREE.InstancedBufferAttribute(treeQuat, 4));
    this.geometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(scaleArr, 1));
    this.geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(colorArr, 3));
    this.geometry.setAttribute('aSnow', new THREE.InstancedBufferAttribute(snowArr, 1));
    this.geometry.setAttribute('aScatterPos', new THREE.InstancedBufferAttribute(scatterPos, 3));
    this.geometry.setAttribute('aCtrl1', new THREE.InstancedBufferAttribute(ctrl1Arr, 3));
    this.geometry.setAttribute('aCtrl2', new THREE.InstancedBufferAttribute(ctrl2Arr, 3));
    this.geometry.setAttribute('aStagger', new THREE.InstancedBufferAttribute(staggerArr, 1));
    this.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseArr, 1));

    this.texture = createPineSprigTexture();

    this.material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      toneMapped: true,
      uniforms: {
        uMap: { value: this.texture },
        uTime: { value: 0 },
        uScatter: { value: 0 },
        uPhotoProgress: { value: 0 },
        uAudioGlow: { value: 0 },
        uSnowColor: { value: new THREE.Color(TRADITIONAL_PALETTE.snowFrost) },
        uFogColor: { value: new THREE.Color(TRADITIONAL_PALETTE.fogColor) },
        uFogDensity: { value: 0.023 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aTreePos;
        attribute vec4 aTreeQuat;
        attribute float aScale;
        attribute vec3 aColor;
        attribute float aSnow;
        attribute vec3 aScatterPos;
        attribute vec3 aCtrl1;
        attribute vec3 aCtrl2;
        attribute float aStagger;
        attribute float aPhase;

        uniform float uTime;
        uniform float uScatter;
        uniform float uPhotoProgress;

        varying vec2 vUv;
        varying vec3 vColor;
        varying float vSnow;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying float vScatterLocal;

        vec3 applyQuat(vec4 q, vec3 v) {
          return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
        }

        float easeInOutCubic(float t) {
          return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
        }

        vec3 cubicBezier(vec3 p0, vec3 p1, vec3 p2, vec3 p3, float t) {
          float u = 1.0 - t;
          return u*u*u*p0 + 3.0*u*u*t*p1 + 3.0*u*t*t*p2 + t*t*t*p3;
        }

        mat3 rotY(float a) {
          float c = cos(a), s = sin(a);
          return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
        }

        void main() {
          vUv = uv;
          vColor = aColor;
          vSnow = aSnow;

          // 每簇松针独立错峰进度（不爆发、不齐步）
          float localT = clamp((uScatter - aStagger) / max(0.001, 1.0 - aStagger), 0.0, 1.0);
          float e = easeInOutCubic(localT);
          vScatterLocal = e;

          // GPU 三次贝塞尔路径插值
          vec3 center = cubicBezier(aTreePos, aCtrl1, aCtrl2, aScatterPos, e);

          // 树态轻柔冬风摆动（枝梢幅度略大于树干附近）
          float radialDist = length(aTreePos.xz);
          float wind = sin(uTime * 0.95 + aPhase + aTreePos.y * 0.55) * 0.042 * radialDist * (1.0 - e);
          center.x += wind;
          center.z += cos(uTime * 0.78 + aPhase) * 0.025 * radialDist * (1.0 - e);

          // 散落态轻盈梦幻漂浮与缓慢环绕
          if (e > 0.001) {
            float drift = e * 0.34;
            center.y += sin(uTime * 0.65 + aPhase * 1.7) * drift;
            center.x += cos(uTime * 0.48 + aPhase) * drift * 0.75;
            center.z += sin(uTime * 0.52 + aPhase * 1.3) * drift * 0.75;
          }

          // 照片聚焦时周围松针自然向外侧退让
          if (uPhotoProgress > 0.001) {
            vec2 radialXZ = center.xz;
            float rLen = max(0.01, length(radialXZ));
            center.xz += (radialXZ / rLen) * (uPhotoProgress * 2.1);
          }

          // 旋转松枝面片（散落时叠加柔和自转）
          vec3 localPos = position * (aScale * (1.0 - e * 0.24));
          vec3 rotPos = applyQuat(aTreeQuat, localPos);
          vec3 rotNorm = applyQuat(aTreeQuat, normal);

          if (e > 0.001) {
            float spinA = (uTime * 0.45 + aPhase) * e;
            mat3 spinM = rotY(spinA);
            rotPos = spinM * rotPos;
            rotNorm = spinM * rotNorm;
          }

          vec4 worldPos = modelMatrix * vec4(center + rotPos, 1.0);
          vWorldPos = worldPos.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * rotNorm);

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uSnowColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uAudioGlow;

        varying vec2 vUv;
        varying vec3 vColor;
        varying float vSnow;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying float vScatterLocal;

        void main() {
          vec4 tex = texture2D(uMap, vUv);
          if (tex.a < 0.36) discard;

          vec3 N = normalize(vWorldNormal);
          if (!gl_FrontFacing) N = -N;

          // 月光主照明 + 柔和半球环境光
          vec3 moonDir = normalize(vec3(0.45, 0.8, 0.52));
          float diff = max(dot(N, moonDir), 0.0);
          float hemi = N.y * 0.5 + 0.5;

          // 来自树干内部彩灯的温暖柔和漫反射
          vec3 toCore = vec3(0.0, clamp(vWorldPos.y, 1.2, 7.6), 0.0) - vWorldPos;
          float coreDist = length(toCore);
          float warmLight = exp(-coreDist * 0.58) * (0.48 + uAudioGlow * 0.14) * (1.0 - vScatterLocal * 0.55);

          vec3 foliage = tex.rgb * vColor * 1.55;

          // 上表面与针梢自然积雪覆白
          float snowMask = vSnow * smoothstep(0.24, 0.86, vUv.y) * smoothstep(-0.15, 0.62, N.y);
          vec3 albedo = mix(foliage, uSnowColor, clamp(snowMask, 0.0, 0.85));

          vec3 lit = albedo * (vec3(0.46, 0.56, 0.72) * (0.52 + 0.48 * hemi) + vec3(0.95, 0.98, 1.0) * diff * 0.92);
          lit += albedo * vec3(1.0, 0.82, 0.5) * warmLight * 1.15;

          // 顶部轻微雪夜冷色背光轮廓
          vec3 V = normalize(cameraPosition - vWorldPos);
          float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * 0.22;
          lit += vec3(0.58, 0.76, 0.98) * rim;

          // 距离雾效融合
          float viewDist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(viewDist * uFogDensity, 2.0));
          lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(lit, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.setActiveCount(initialCount);
    parent.add(this.mesh);
  }

  setActiveCount(count: number): void {
    const clamped = Math.max(1000, Math.min(this.maxCount, count));
    this.geometry.instanceCount = clamped;
  }

  update(elapsed: number, scatterProgress: number, photoProgress: number, audioGlow: number): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uScatter.value = scatterProgress;
    this.material.uniforms.uPhotoProgress.value = photoProgress;
    this.material.uniforms.uAudioGlow.value = audioGlow;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
