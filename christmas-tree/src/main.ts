import './style.css';
import * as THREE from 'three';
import {
  ANIMATION_CONFIG,
  QUALITY_PRESETS,
  detectDefaultQuality,
  type QualityTier,
} from './config/config';
import { clamp, damp } from './core/AnimationEngine';
import { RendererManager } from './core/RendererManager';
import { SceneManager } from './core/SceneManager';
import { AnimationStateMachine } from './core/StateMachine';
import { generateTreeSkeleton } from './tree/ProceduralTreeData';
import { TrunkSystem } from './tree/TrunkSystem';
import { BranchSystem } from './tree/BranchSystem';
import { NeedleSystem } from './tree/NeedleSystem';
import { OrnamentSystem } from './tree/OrnamentSystem';
import { LightStringSystem } from './tree/LightStringSystem';
import { StarSystem } from './tree/StarSystem';
import { GiftSystem } from './tree/GiftSystem';
import { PhotoSystem } from './tree/PhotoSystem';
import { SnowSystem } from './tree/SnowSystem';
import { AudioManager } from './audio/AudioManager';
import { GestureController } from './gesture/GestureController';
import type { GestureFrameResult } from './gesture/GestureTypes';
import { UIManager } from './ui/UIManager';

class ChristmasTreeApp {
  private container: HTMLElement;
  private quality: QualityTier = detectDefaultQuality();

  private sceneManager: SceneManager;
  private rendererManager: RendererManager;
  private stateMachine: AnimationStateMachine;
  private audioManager: AudioManager;
  private ui: UIManager;
  private gestureController: GestureController;

  // 圣诞树九大独立子系统
  private trunkSystem: TrunkSystem;
  private branchSystem: BranchSystem;
  private needleSystem: NeedleSystem;
  private ornamentSystem: OrnamentSystem;
  private lightStringSystem: LightStringSystem;
  private starSystem: StarSystem;
  private giftSystem: GiftSystem;
  private photoSystem: PhotoSystem;
  private snowSystem: SnowSystem;

  // 相机平滑阻尼状态（严禁直接硬跳坐标）
  private camAzimuth: number = ANIMATION_CONFIG.cameraDefaultAzimuth;
  private camAzimuthTarget: number = ANIMATION_CONFIG.cameraDefaultAzimuth;
  private camAzimuthVel = 0;

  private camElevation: number = ANIMATION_CONFIG.cameraDefaultElevation;
  private camElevationTarget: number = ANIMATION_CONFIG.cameraDefaultElevation;

  private camDistance: number = ANIMATION_CONFIG.cameraDefaultDistance;
  private camDistanceTarget: number = ANIMATION_CONFIG.cameraDefaultDistance;

  private readonly lookAtTarget = new THREE.Vector3(0, 4.65, 0);
  private treeSpinAngle = 0;

  // 指针 / 触屏拖拽状态
  private pointerDown = false;
  private pointerMoved = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pinchTouchDist = 0;

  // 统一时间系统
  private rafId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private disposed = false;

  constructor() {
    this.container = document.getElementById('canvas-container')!;
    const aspect = (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight);

    this.stateMachine = new AnimationStateMachine();
    this.audioManager = new AudioManager();

    this.ui = new UIManager({
      onUploadPhotos: (files) => void this.handleUploadPhotos(files),
      onToggleCamera: () => void this.handleToggleCamera(),
      onToggleMusic: () => void this.handleToggleMusic(),
      onUploadMusic: (file) => void this.handleUploadMusic(file),
      onVolumeChange: (v) => this.audioManager.setVolume(v),
      onToggleLoop: () => this.handleToggleLoop(),
      onToggleMode: () => this.stateMachine.toggleScatterRebuild(),
      onSelectQuality: (tier) => this.applyQuality(tier, true),
      onExitPhoto: () => this.stateMachine.exitPhoto(),
      onCyclePhoto: (delta) => this.cycleFocusedPhoto(delta),
    });

    this.ui.setLoadProgress(30);
    this.ui.setQualityUI(this.quality);

    // 1. 渲染与冬日雪夜场景
    this.sceneManager = new SceneManager(aspect);
    this.rendererManager = new RendererManager(
      this.container,
      this.sceneManager.scene,
      this.sceneManager.camera,
      this.quality
    );
    this.sceneManager.setupEnvironment(this.rendererManager.renderer);
    this.rendererManager.setAutoDowngradeCallback((tier) => {
      this.applyQuality(tier, false);
      this.ui.showToast(`已自动切换为${tier === 'medium' ? '均衡' : '流畅'}画质以保证流畅体验`);
    });

    this.ui.setLoadProgress(55);

    // 2. 程序化生成真实挪威云杉骨架与九大独立子系统（一次分配 GPU 资源，后续全部复用）
    const highPreset = QUALITY_PRESETS.high;
    const activePreset = QUALITY_PRESETS[this.quality];
    const skeleton = generateTreeSkeleton(12252026);

    this.trunkSystem = new TrunkSystem(this.sceneManager.treeRoot);
    this.branchSystem = new BranchSystem(this.sceneManager.treeRoot, skeleton.branches);
    this.needleSystem = new NeedleSystem(
      this.sceneManager.treeRoot,
      skeleton.branches,
      highPreset.needleClusters,
      activePreset.needleClusters
    );
    this.ornamentSystem = new OrnamentSystem(
      this.sceneManager.treeRoot,
      skeleton.ornamentAnchors,
      highPreset.baubleCount,
      activePreset.baubleCount
    );
    this.lightStringSystem = new LightStringSystem(
      this.sceneManager.treeRoot,
      highPreset.bulbCount,
      activePreset.bulbCount
    );
    this.starSystem = new StarSystem(this.sceneManager.treeRoot);
    this.giftSystem = new GiftSystem(this.sceneManager.treeRoot);
    this.photoSystem = new PhotoSystem(this.sceneManager.treeRoot, skeleton.photoAnchors);
    this.snowSystem = new SnowSystem(this.sceneManager.scene, highPreset.snowCount, activePreset.snowCount);

    this.ui.setLoadProgress(85);

    // 3. 状态机监听
    this.stateMachine.onChange((snap) => {
      this.ui.updateModeUI(snap.mode);
      if (snap.mode === 'PHOTO' && snap.focusedPhotoIndex >= 0) {
        this.photoSystem.setFocusedIndex(snap.focusedPhotoIndex);
        this.ui.setPhotoCaption(this.photoSystem.getPhotoName(snap.focusedPhotoIndex));
      } else {
        this.photoSystem.setFocusedIndex(-1);
      }
    });

    // 4. MediaPipe 手势控制器
    this.gestureController = new GestureController(this.ui.videoEl, this.ui.handOverlay, {
      onFrame: (res) => this.handleGestureFrame(res),
      onStatus: (text) => this.ui.setCameraBadge(text),
    });
    this.gestureController.setTargetFps(activePreset.gestureFps);

    // 5. 绑定鼠标、触屏、键盘与窗口缩放
    this.bindViewportEvents();
    this.updateCameraTransform(1);

    // 暴露轻量调试句柄，方便自动化测试检查 FPS 与状态
    (window as unknown as Record<string, unknown>).__christmasApp = {
      getState: () => this.stateMachine.getSnapshot(),
      setMode: (m: 'TREE' | 'SCATTER' | 'REBUILD') => {
        if (m === 'SCATTER') this.stateMachine.toScatter();
        else this.stateMachine.toRebuild();
      },
      setQuality: (q: QualityTier) => this.applyQuality(q, false),
      getQuality: () => this.quality,
      getPhotoCount: () => this.photoSystem.getCount(),
    };

    this.ui.setLoadProgress(100);
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private applyQuality(tier: QualityTier, showFeedback: boolean): void {
    this.quality = tier;
    const preset = QUALITY_PRESETS[tier];
    this.rendererManager.applyQuality(tier);
    this.needleSystem.setActiveCount(preset.needleClusters);
    this.ornamentSystem.setActiveBaubleCount(preset.baubleCount);
    this.lightStringSystem.setActiveCount(preset.bulbCount);
    this.snowSystem.setActiveCount(preset.snowCount);
    this.gestureController.setTargetFps(preset.gestureFps);
    this.ui.setQualityUI(tier);
    if (showFeedback) {
      const label = tier === 'high' ? '高画质' : tier === 'medium' ? '均衡画质' : '流畅画质';
      this.ui.showToast(`已切换至${label}`);
    }
  }

  private async handleUploadPhotos(files: FileList): Promise<void> {
    const count = await this.photoSystem.loadFiles(files);
    this.ui.setPhotoCount(count);
    if (count > 0) {
      this.ui.showToast(`已将 ${count} 张纪念照片挂上圣诞树，点击或捏合手指即可放大欣赏！`);
    } else {
      this.ui.showToast('未读取到有效的图片文件');
    }
  }

  private async handleToggleCamera(): Promise<void> {
    if (this.gestureController.isRunning()) {
      this.gestureController.stop();
      this.ui.setCameraActive(false);
      this.ui.showToast('已关闭摄像头手势控制');
      return;
    }

    this.ui.setCameraActive(true);
    const res = await this.gestureController.start();
    if (!res.ok) {
      this.ui.setCameraActive(false);
      this.ui.showToast(res.error || '摄像头未能启动');
    } else {
      this.ui.showToast('手势识别已启动：张开手掌散落，握拳重组，左右移动旋转');
    }
  }

  private async handleToggleMusic(): Promise<void> {
    try {
      const playing = await this.audioManager.toggle();
      this.ui.setMusicState(playing, this.audioManager.getTrackName(), this.audioManager.isLoop());
    } catch {
      this.ui.showToast('音频播放被浏览器拦截，请再次点击播放');
    }
  }

  private async handleUploadMusic(file: File): Promise<void> {
    const name = this.audioManager.loadLocalFile(file);
    try {
      await this.audioManager.play();
      this.ui.setMusicState(true, name, this.audioManager.isLoop());
      this.ui.showToast(`正在播放：${name}`);
    } catch {
      this.ui.setMusicState(false, name, this.audioManager.isLoop());
    }
  }

  private handleToggleLoop(): void {
    const next = !this.audioManager.isLoop();
    this.audioManager.setLoop(next);
    this.ui.setMusicState(this.audioManager.isPlaying(), this.audioManager.getTrackName(), next);
  }

  private handleGestureFrame(res: GestureFrameResult): void {
    if (!res.handPresent) {
      this.ui.setCameraBadge('未检测到手部（保持当前状态）');
      return;
    }

    const gestureText =
      res.stableGesture === 'OPEN_PALM'
        ? '🖐 张开手掌 · 散落'
        : res.stableGesture === 'FIST'
        ? '✊ 握紧拳头 · 重组'
        : res.stableGesture === 'PINCH'
        ? '🤏 捏合选中照片'
        : '✋ 手掌移动控制视角';
    this.ui.setCameraBadge(gestureText);

    // 连续平滑阻尼旋转与俯仰（绝不硬映射手部坐标）
    if (this.stateMachine.getMode() !== 'PHOTO') {
      this.camAzimuthVel += res.panVelocityX * 2.2;
      this.camElevationTarget = clamp(
        this.camElevationTarget + res.panVelocityY * 0.45,
        ANIMATION_CONFIG.cameraMinElevation,
        ANIMATION_CONFIG.cameraMaxElevation
      );
    }

    if (res.triggeredAction === 'TO_SCATTER') {
      this.stateMachine.toScatter();
    } else if (res.triggeredAction === 'TO_REBUILD') {
      this.stateMachine.toRebuild();
    } else if (res.triggeredAction === 'ENTER_PHOTO') {
      if (this.photoSystem.getCount() > 0) {
        const idx = this.photoSystem.pickNearestToCenter(this.sceneManager.camera);
        if (idx >= 0) this.stateMachine.enterPhoto(idx);
      } else {
        this.ui.showToast('请先点击底部「上传照片」挂上你的圣诞回忆！');
      }
    } else if (res.triggeredAction === 'EXIT_PHOTO') {
      this.stateMachine.exitPhoto();
    }
  }

  private cycleFocusedPhoto(delta: number): void {
    const count = this.photoSystem.getCount();
    if (count === 0) return;
    const cur = this.stateMachine.getFocusedPhotoIndex();
    const next = (cur + delta + count) % count;
    this.stateMachine.enterPhoto(next);
  }

  private bindViewportEvents(): void {
    const dom = this.rendererManager.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.pointerDown = true;
      this.pointerMoved = false;
      this.pointerStartX = this.lastPointerX = e.clientX;
      this.pointerStartY = this.lastPointerY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.pointerDown) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      if (Math.hypot(e.clientX - this.pointerStartX, e.clientY - this.pointerStartY) > 6) {
        this.pointerMoved = true;
      }

      if (this.stateMachine.getMode() !== 'PHOTO') {
        this.camAzimuthTarget -= dx * 0.0068;
        this.camElevationTarget = clamp(
          this.camElevationTarget + dy * 0.0045,
          ANIMATION_CONFIG.cameraMinElevation,
          ANIMATION_CONFIG.cameraMaxElevation
        );
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      if (!this.pointerMoved) {
        this.handleCanvasTap(e.clientX, e.clientY);
      }
    });

    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.camDistanceTarget = clamp(
          this.camDistanceTarget + e.deltaY * 0.0085,
          ANIMATION_CONFIG.cameraMinDistance,
          ANIMATION_CONFIG.cameraMaxDistance
        );
      },
      { passive: false }
    );

    // 移动端双指捏合缩放
    dom.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          this.pointerDown = false;
          this.pinchTouchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      },
      { passive: true }
    );

    dom.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2) {
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const diff = this.pinchTouchDist - d;
          this.pinchTouchDist = d;
          this.camDistanceTarget = clamp(
            this.camDistanceTarget + diff * 0.03,
            ANIMATION_CONFIG.cameraMinDistance,
            ANIMATION_CONFIG.cameraMaxDistance
          );
        }
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.stateMachine.toggleScatterRebuild();
      } else if (e.code === 'Escape') {
        if (this.stateMachine.getMode() === 'PHOTO') {
          this.stateMachine.exitPhoto();
        }
      } else if (e.code === 'KeyF') {
        this.ui.toggleFullscreen();
      } else if (e.code === 'KeyH') {
        this.ui.toggleUiHidden();
      } else if (e.code === 'ArrowLeft') {
        if (this.stateMachine.getMode() === 'PHOTO') this.cycleFocusedPhoto(-1);
        else this.camAzimuthTarget -= 0.25;
      } else if (e.code === 'ArrowRight') {
        if (this.stateMachine.getMode() === 'PHOTO') this.cycleFocusedPhoto(1);
        else this.camAzimuthTarget += 0.25;
      } else if (e.code === 'ArrowUp') {
        this.camElevationTarget = clamp(
          this.camElevationTarget + 0.08,
          ANIMATION_CONFIG.cameraMinElevation,
          ANIMATION_CONFIG.cameraMaxElevation
        );
      } else if (e.code === 'ArrowDown') {
        this.camElevationTarget = clamp(
          this.camElevationTarget - 0.08,
          ANIMATION_CONFIG.cameraMinElevation,
          ANIMATION_CONFIG.cameraMaxElevation
        );
      }
    });

    window.addEventListener('resize', () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.sceneManager.camera.aspect = w / h;
      this.sceneManager.camera.updateProjectionMatrix();
      this.rendererManager.resize();
    });

    window.addEventListener('beforeunload', () => this.dispose());
  }

  private handleCanvasTap(clientX: number, clientY: number): void {
    const rect = this.rendererManager.renderer.domElement.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    const hitIdx = this.photoSystem.pickByPointer(ndcX, ndcY, this.sceneManager.camera);
    if (hitIdx >= 0) {
      this.stateMachine.enterPhoto(hitIdx);
    } else if (this.stateMachine.getMode() === 'PHOTO') {
      this.stateMachine.exitPhoto();
    }
  }

  private updateCameraTransform(dt: number): void {
    // 施加手势旋转惯性并自然阻尼衰减
    this.camAzimuthTarget += this.camAzimuthVel * dt;
    this.camAzimuthVel = damp(this.camAzimuthVel, 0, ANIMATION_CONFIG.cameraSpinImpulseDamping, dt);

    const lambda = ANIMATION_CONFIG.cameraDamping;
    this.camAzimuth = damp(this.camAzimuth, this.camAzimuthTarget, lambda, dt);
    this.camElevation = damp(this.camElevation, this.camElevationTarget, lambda, dt);
    this.camDistance = damp(this.camDistance, this.camDistanceTarget, lambda, dt);

    const cosE = Math.cos(this.camElevation);
    const camX = Math.sin(this.camAzimuth) * cosE * this.camDistance;
    const camY = this.lookAtTarget.y + Math.sin(this.camElevation) * this.camDistance;
    const camZ = Math.cos(this.camAzimuth) * cosE * this.camDistance;

    this.sceneManager.camera.position.set(camX, Math.max(1.15, camY), camZ);
    this.sceneManager.camera.lookAt(this.lookAtTarget);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = clamp(rawDt, 0.0001, 0.05);
    this.elapsed += dt;

    // 1. 性能自适应监控
    this.rendererManager.monitorPerformance(rawDt);

    // 2. 更新核心动画状态机（统一时间系统）
    const snap = this.stateMachine.update(dt);

    // 3. 音频克制节拍包络
    const audioGlow = this.audioManager.sampleGlow(dt);

    // 4. 圣诞树缓慢匀速自转（照片聚焦时自然放慢稳定视角）
    const spinSpeed = ANIMATION_CONFIG.idleRotationSpeed * (1 - snap.photoProgress * 0.92);
    this.treeSpinAngle += spinSpeed * dt;
    this.sceneManager.treeRoot.rotation.y = this.treeSpinAngle;

    // 5. 平滑阻尼相机更新
    this.updateCameraTransform(dt);

    // 6. 更新所有九大子系统（复用全部 GPU 资源，零重建）
    this.sceneManager.update(this.elapsed, snap.scatterProgress, audioGlow);
    this.trunkSystem.update(snap.scatterProgress);
    this.branchSystem.update(this.elapsed, snap.scatterProgress, snap.photoProgress);
    this.needleSystem.update(this.elapsed, snap.scatterProgress, snap.photoProgress, audioGlow);
    this.ornamentSystem.update(this.elapsed, snap.scatterProgress, snap.photoProgress);
    this.lightStringSystem.update(this.elapsed, snap.scatterProgress, snap.photoProgress, audioGlow);
    this.starSystem.update(this.elapsed, snap.scatterProgress, audioGlow);
    this.giftSystem.update(this.elapsed, snap.scatterProgress, snap.photoProgress);
    this.photoSystem.update(dt, this.elapsed, snap.scatterProgress, snap.photoProgress, this.sceneManager.camera);
    this.snowSystem.update(this.elapsed, this.rendererManager.renderer.getPixelRatio());

    // 7. 渲染（含后期辉光）
    this.rendererManager.render(this.sceneManager.scene, this.sceneManager.camera, snap.photoProgress);
  };

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.gestureController.stop();
    this.audioManager.dispose();
    this.trunkSystem.dispose();
    this.branchSystem.dispose();
    this.needleSystem.dispose();
    this.ornamentSystem.dispose();
    this.lightStringSystem.dispose();
    this.starSystem.dispose();
    this.giftSystem.dispose();
    this.photoSystem.dispose();
    this.snowSystem.dispose();
    this.sceneManager.dispose();
    this.rendererManager.dispose();
  }
}

new ChristmasTreeApp();
