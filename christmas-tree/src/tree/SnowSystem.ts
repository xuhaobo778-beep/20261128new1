import * as THREE from 'three';
import { createSeededRandom } from '../core/AnimationEngine';

export class SnowSystem {
  readonly points: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private maxCount: number;

  constructor(scene: THREE.Scene, maxCount: number, activeCount: number) {
    this.maxCount = maxCount;
    const rand = createSeededRandom(20260101);

    const positions = new Float32Array(maxCount * 3);
    const speeds = new Float32Array(maxCount);
    const phases = new Float32Array(maxCount);
    const sizes = new Float32Array(maxCount);

    for (let i = 0; i < maxCount; i++) {
      positions[i * 3] = (rand() - 0.5) * 38;
      positions[i * 3 + 1] = rand() * 20;
      positions[i * 3 + 2] = (rand() - 0.5) * 38;
      speeds[i] = 0.55 + rand() * 0.95;
      phases[i] = rand() * Math.PI * 2;
      sizes[i] = 10 + rand() * 22;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: true,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSpeed;
        attribute float aPhase;
        attribute float aSize;

        uniform float uTime;
        uniform float uPixelRatio;

        varying float vAlpha;

        void main() {
          vec3 p = position;
          // 持续自然缓慢飘落并无缝循环
          float hSpan = 20.0;
          p.y = mod(p.y - uTime * aSpeed, hSpan);
          p.x += sin(uTime * 0.55 + aPhase + p.y * 0.35) * 0.72;
          p.z += cos(uTime * 0.48 + aPhase * 1.3 + p.y * 0.28) * 0.55;

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          float dist = max(1.5, -mvPos.z);
          gl_PointSize = clamp((aSize * uPixelRatio) * (10.0 / dist), 1.5, 16.0);

          // 接近地面和极远距离自然淡出
          float groundFade = smoothstep(0.0, 1.2, p.y) * smoothstep(20.0, 18.2, p.y);
          float distFade = smoothstep(32.0, 8.0, dist);
          vAlpha = groundFade * distFade * 0.78;

          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          // 柔和羽化雪花晶点
          float soft = pow(1.0 - r * 2.0, 1.55);
          gl_FragColor = vec4(0.93, 0.96, 1.0, soft * vAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.setActiveCount(activeCount);
    scene.add(this.points);
  }

  setActiveCount(count: number): void {
    const clamped = Math.max(200, Math.min(this.maxCount, count));
    this.geometry.setDrawRange(0, clamped);
  }

  update(elapsed: number, pixelRatio: number): void {
    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
