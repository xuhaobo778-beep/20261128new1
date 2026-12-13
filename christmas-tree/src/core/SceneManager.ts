import * as THREE from 'three';
import { TRADITIONAL_PALETTE } from '../config/config';
import { createSeededRandom } from './AnimationEngine';

export class SceneManager {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly treeRoot: THREE.Group;

  private skyMaterial: THREE.ShaderMaterial;
  private groundMaterial: THREE.ShaderMaterial;
  private warmBounceLight: THREE.PointLight;
  private starLight: THREE.PointLight;
  private disposables: Array<{ dispose(): void }> = [];

  constructor(aspect: number) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(TRADITIONAL_PALETTE.skyTop);
    this.scene.fog = new THREE.FogExp2(TRADITIONAL_PALETTE.fogColor, 0.023);

    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.15, 160);
    this.camera.position.set(0, 5.2, 13.8);

    this.treeRoot = new THREE.Group();
    this.scene.add(this.treeRoot);

    this.skyMaterial = this.createWinterSky();
    this.groundMaterial = this.createSnowyGround();
    this.createDistantPineForest();
    const { warmBounce, starLight } = this.setupLighting();
    this.warmBounceLight = warmBounce;
    this.starLight = starLight;
  }

  /**
   * 温馨冬日深蓝夜空球穹顶（GLSL 垂直渐变 + 稀疏柔光冬夜繁星）
   */
  private createWinterSky(): THREE.ShaderMaterial {
    const geo = new THREE.SphereGeometry(95, 32, 24);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: true,
      uniforms: {
        uTopColor: { value: new THREE.Color(TRADITIONAL_PALETTE.skyTop) },
        uMidColor: { value: new THREE.Color(TRADITIONAL_PALETTE.skyMid) },
        uHorizonColor: { value: new THREE.Color(TRADITIONAL_PALETTE.skyHorizon) },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.24, 0.88, h));

          // 柔和微弱冬夜星点，绝不喧宾夺主
          if (h > 0.14) {
            vec3 cell = floor(vWorldDir * 145.0);
            float n = hash(cell);
            if (n > 0.9945) {
              float twinkle = 0.55 + 0.45 * sin(uTime * 1.4 + n * 180.0);
              float starBright = smoothstep(0.14, 0.42, h) * twinkle * 0.72;
              col += vec3(0.86, 0.91, 1.0) * starBright;
            }
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    const sky = new THREE.Mesh(geo, mat);
    this.scene.add(sky);
    this.disposables.push(geo, mat);
    return mat;
  }

  /**
   * 覆盖柔软积雪的冬日雪地 + 树底暖黄灯光反射晕染
   */
  private createSnowyGround(): THREE.ShaderMaterial {
    const geo = new THREE.CircleGeometry(56, 72);
    geo.rotateX(-Math.PI / 2);

    // 轻微自然起伏的积雪表面（中心树底保持平整便于礼物盒稳妥摆放）
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 4.2) {
        const blend = Math.min(1, (r - 4.2) / 14);
        const mound =
          (Math.sin(x * 0.18) * Math.cos(z * 0.16) * 0.65 +
            Math.sin(x * 0.42 + z * 0.31) * 0.22) *
          blend;
        pos.setY(i, mound);
      }
    }
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      toneMapped: true,
      uniforms: {
        uTime: { value: 0 },
        uWarmGlow: { value: 1.0 },
        uSnowBase: { value: new THREE.Color(0xcad8ea) },
        uSnowShadow: { value: new THREE.Color(0x526b8c) },
        uWarmReflect: { value: new THREE.Color(0xffc978) },
        uFogColor: { value: new THREE.Color(TRADITIONAL_PALETTE.fogColor) },
        uFogDensity: { value: 0.023 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uWarmGlow;
        uniform vec3 uSnowBase;
        uniform vec3 uSnowShadow;
        uniform vec3 uWarmReflect;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          vec3 lightDir = normalize(vec3(0.35, 0.85, 0.42));
          float diff = clamp(dot(vNormal, lightDir) * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uSnowShadow, uSnowBase, diff);

          // 树底软阴影 + 暖黄色圣诞树灯光在雪地上的柔和反射
          float dist = length(vWorldPos.xz);
          float treeAO = smoothstep(0.6, 3.6, dist);
          col *= mix(0.62, 1.0, treeAO);

          float warmPool = exp(-dist * dist * 0.068) * (0.48 + 0.06 * sin(uTime * 1.6)) * uWarmGlow;
          col += uWarmReflect * warmPool * 0.42;

          // 轻微柔和的雪粒微晶反光
          vec2 cell = floor(vWorldPos.xz * 7.5);
          float spark = hash2(cell);
          if (spark > 0.985 && dist < 16.0) {
            float glint = (0.5 + 0.5 * sin(uTime * 2.2 + spark * 60.0)) * (1.0 - dist / 16.0);
            col += vec3(0.45, 0.52, 0.65) * glint * 0.35;
          }

          // 距离雾效融合
          float viewDist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(viewDist * uFogDensity, 2.0));
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.disposables.push(geo, mat);
    return mat;
  }

  /**
   * 远处模糊隐约的冬日积雪松树林环（单一 InstancedMesh 极低 Draw Call）
   */
  private createDistantPineForest(): void {
    const rand = createSeededRandom(20261225);
    const treeCount = 46;

    // 远景轮廓仅用 3 层错落圆锥叠成松树剪影（前景主树不使用圆锥！）
    const tiers = [
      { y: 2.1, r: 1.75, h: 3.4 },
      { y: 4.1, r: 1.35, h: 3.0 },
      { y: 5.8, r: 0.85, h: 2.4 },
    ];
    const matDark = new THREE.MeshStandardMaterial({
      color: 0x16313a,
      roughness: 0.95,
      metalness: 0.0,
    });
    const matSnowCap = new THREE.MeshStandardMaterial({
      color: 0xa6bed4,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.disposables.push(matDark, matSnowCap);

    const dummy = new THREE.Object3D();
    const transforms: Array<{ x: number; z: number; scale: number; rot: number }> = [];
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const dist = 24 + rand() * 20;
      const scale = 0.85 + rand() * 0.95;
      transforms.push({
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist,
        scale,
        rot: rand() * Math.PI * 2,
      });
    }

    tiers.forEach((tier, tIdx) => {
      const coneGeo = new THREE.ConeGeometry(tier.r, tier.h, 7);
      const mesh = new THREE.InstancedMesh(coneGeo, tIdx === 2 ? matSnowCap : matDark, treeCount);
      for (let i = 0; i < treeCount; i++) {
        const tf = transforms[i];
        dummy.position.set(tf.x, tier.y * tf.scale - 0.2, tf.z);
        dummy.rotation.set(0, tf.rot + tIdx * 0.5, 0);
        dummy.scale.setScalar(tf.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      this.disposables.push(coneGeo);
    });
  }

  private setupLighting(): { warmBounce: THREE.PointLight; starLight: THREE.PointLight } {
    // 柔和月光冷蓝环境 + 雪地微暖反光
    const hemi = new THREE.HemisphereLight(0x88aad6, 0x3b4958, 0.92);
    this.scene.add(hemi);

    // 柔和主月光（带轻微暖色调使深绿松针层次立体）
    const dir = new THREE.DirectionalLight(0xdde8f8, 1.15);
    dir.position.set(9, 16, 11);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 36;
    const d = 9;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d + 3;
    dir.shadow.camera.bottom = -3;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);

    // 侧后轮廓补光，凸显树枝空隙与立体边缘
    const rim = new THREE.DirectionalLight(0x7ca6d8, 0.65);
    rim.position.set(-10, 9, -9);
    this.scene.add(rim);

    // 树冠内部柔和暖黄节日氛围光
    const innerWarm = new THREE.PointLight(0xffc97a, 3.2, 14, 1.5);
    innerWarm.position.set(0, 3.8, 0.4);
    this.scene.add(innerWarm);

    // 树底照亮礼物盒与雪地反光的暖光
    const warmBounce = new THREE.PointLight(0xffb85c, 2.2, 11, 1.6);
    warmBounce.position.set(0.6, 1.5, 2.2);
    this.scene.add(warmBounce);

    // 顶部五角星柔光
    const starLight = new THREE.PointLight(0xffe184, 3.4, 10, 1.5);
    starLight.position.set(0, 9.1, 0);
    this.scene.add(starLight);

    return { warmBounce, starLight };
  }

  /**
   * 程序化生成温馨冬夜反射环境贴图（PMREM），让圣诞球、铃铛、五角星呈现真实玻璃与金属高光
   */
  setupEnvironment(renderer: THREE.WebGLRenderer): void {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x10213e);

    // 柔和月光冷穹顶 + 周围温暖圣诞灯箱反射面
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x1a3560, side: THREE.BackSide })
    );
    envScene.add(dome);

    const panels: Array<{ pos: [number, number, number]; color: number; size: number }> = [
      { pos: [6, 5, 6], color: 0xffd596, size: 5.5 },
      { pos: [-7, 4, 5], color: 0xffe2b0, size: 4.5 },
      { pos: [0, 9, -6], color: 0xaad0ff, size: 7.0 },
      { pos: [5, 2, -6], color: 0xff9b6a, size: 4.0 },
      { pos: [-5, 6, -5], color: 0xd2e6ff, size: 5.0 },
      { pos: [0, -5, 0], color: 0x5c7394, size: 12.0 },
    ];
    for (const p of panels) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(p.size, p.size),
        new THREE.MeshBasicMaterial({ color: p.color, side: THREE.DoubleSide })
      );
      m.position.set(p.pos[0], p.pos[1], p.pos[2]);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = 0.85;

    envScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
    pmrem.dispose();
    this.disposables.push(rt);
  }

  update(elapsed: number, scatterProgress: number, audioGlow: number): void {
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.groundMaterial.uniforms.uTime.value = elapsed;
    this.groundMaterial.uniforms.uWarmGlow.value = (1 - scatterProgress * 0.55) * (1 + audioGlow * 0.18);

    this.warmBounceLight.intensity = (2.1 + Math.sin(elapsed * 1.5) * 0.15 + audioGlow * 0.4) * (1 - scatterProgress * 0.45);
    this.starLight.intensity = (3.2 + Math.sin(elapsed * 2.4) * 0.35 + audioGlow * 0.65) * (1 - scatterProgress * 0.35);
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
