import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { QUALITY_PRESETS, type QualityPreset, type QualityTier } from '../config/config';

export class RendererManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly bloomPass: UnrealBloomPass;
  private renderPass: RenderPass;
  private outputPass: OutputPass;

  private container: HTMLElement;
  private preset: QualityPreset;
  private dynamicResolutionScale = 1.0;

  // 自适应帧率监控（平滑降载，避免频繁抖动切换）
  private frameTimes: number[] = [];
  private lowFpsAccum = 0;
  private highFpsAccum = 0;
  private onAutoDowngrade?: (tier: QualityTier) => void;

  constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    initialTier: QualityTier
  ) {
    this.container = container;
    this.preset = QUALITY_PRESETS[initialTier];

    this.renderer = new THREE.WebGLRenderer({
      antialias: initialTier !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = this.preset.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.applyPixelRatio();
    container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      this.preset.bloomStrength,
      this.preset.bloomRadius,
      this.preset.bloomThreshold
    );
    this.bloomPass.enabled = this.preset.bloomEnabled;
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  setAutoDowngradeCallback(cb: (tier: QualityTier) => void): void {
    this.onAutoDowngrade = cb;
  }

  getPreset(): QualityPreset {
    return this.preset;
  }

  applyQuality(tier: QualityTier): void {
    this.preset = QUALITY_PRESETS[tier];
    this.dynamicResolutionScale = 1.0;
    this.lowFpsAccum = 0;
    this.highFpsAccum = 0;

    this.renderer.shadowMap.enabled = this.preset.shadowsEnabled;
    this.bloomPass.enabled = this.preset.bloomEnabled;
    this.bloomPass.strength = this.preset.bloomStrength;
    this.bloomPass.radius = this.preset.bloomRadius;
    this.bloomPass.threshold = this.preset.bloomThreshold;

    this.applyPixelRatio();
    this.resize();
  }

  private applyPixelRatio(): void {
    const rawDpr = window.devicePixelRatio || 1;
    const target = Math.min(rawDpr, this.preset.maxDpr) * this.dynamicResolutionScale;
    const clamped = Math.max(0.75, target);
    this.renderer.setPixelRatio(clamped);
    if (this.composer) {
      this.composer.setPixelRatio(clamped);
    }
  }

  resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  /**
   * 帧率监控：持续低于 34 FPS 时先平滑缩放动态分辨率，仍吃紧则通知降档
   */
  monitorPerformance(dt: number): void {
    if (dt <= 0 || dt > 0.25) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 45) {
      this.frameTimes.shift();
    }
    if (this.frameTimes.length < 30) return;

    let sum = 0;
    for (let i = 0; i < this.frameTimes.length; i++) sum += this.frameTimes[i];
    const avgFps = this.frameTimes.length / sum;

    if (avgFps < 34) {
      this.lowFpsAccum += dt;
      this.highFpsAccum = 0;
      if (this.lowFpsAccum > 3.0) {
        this.lowFpsAccum = 0;
        if (this.dynamicResolutionScale > 0.78) {
          this.dynamicResolutionScale = Math.max(0.75, this.dynamicResolutionScale - 0.12);
          this.applyPixelRatio();
        } else if (this.preset.tier === 'high') {
          this.onAutoDowngrade?.('medium');
        } else if (this.preset.tier === 'medium') {
          this.onAutoDowngrade?.('low');
        }
      }
    } else if (avgFps > 54 && this.dynamicResolutionScale < 1.0) {
      this.highFpsAccum += dt;
      this.lowFpsAccum = 0;
      if (this.highFpsAccum > 5.0) {
        this.highFpsAccum = 0;
        this.dynamicResolutionScale = Math.min(1.0, this.dynamicResolutionScale + 0.08);
        this.applyPixelRatio();
      }
    } else {
      this.lowFpsAccum = Math.max(0, this.lowFpsAccum - dt * 0.5);
    }
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, photoBlurAmount = 0): void {
    // 照片聚焦时柔和收紧曝光与辉光，让照片清晰突出
    this.renderer.toneMappingExposure = 1.12 - photoBlurAmount * 0.16;
    if (this.preset.bloomEnabled) {
      this.bloomPass.strength = this.preset.bloomStrength * (1 - photoBlurAmount * 0.45);
      this.composer.render();
    } else {
      this.renderer.render(scene, camera);
    }
  }

  dispose(): void {
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
