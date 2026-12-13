import type { QualityTier } from '../config/config';
import type { SceneMode } from '../core/StateMachine';

export interface UIHandlers {
  onUploadPhotos: (files: FileList) => void;
  onToggleCamera: () => void;
  onToggleMusic: () => void;
  onUploadMusic: (file: File) => void;
  onVolumeChange: (vol: number) => void;
  onToggleLoop: () => void;
  onToggleMode: () => void;
  onSelectQuality: (tier: QualityTier) => void;
  onExitPhoto: () => void;
  onCyclePhoto: (delta: number) => void;
}

export class UIManager {
  readonly videoEl = document.getElementById('webcam-video') as HTMLVideoElement;
  readonly handOverlay = document.getElementById('hand-overlay') as HTMLCanvasElement;

  private statePill = document.getElementById('state-pill')!;
  private stateLabel = document.getElementById('state-label')!;
  private gestureLabel = document.getElementById('gesture-label')!;
  private cameraPip = document.getElementById('camera-pip')!;
  private cameraGestureBadge = document.getElementById('camera-gesture-badge')!;
  private gestureGuide = document.getElementById('gesture-guide')!;

  private photoFocusBar = document.getElementById('photo-focus-bar')!;
  private photoCaption = document.getElementById('photo-caption')!;

  private musicPopover = document.getElementById('music-popover')!;
  private musicTrackName = document.getElementById('music-track-name')!;
  private musicVolume = document.getElementById('music-volume') as HTMLInputElement;
  private btnLoopMusic = document.getElementById('btn-loop-music')!;

  private inputPhotos = document.getElementById('input-photos') as HTMLInputElement;
  private inputMusic = document.getElementById('input-music') as HTMLInputElement;

  private btnPhotos = document.getElementById('btn-photos')!;
  private photosBtnText = document.getElementById('photos-btn-text')!;
  private btnCamera = document.getElementById('btn-camera')!;
  private cameraBtnText = document.getElementById('camera-btn-text')!;
  private btnMusic = document.getElementById('btn-music')!;
  private musicBtnText = document.getElementById('music-btn-text')!;
  private btnMode = document.getElementById('btn-mode')!;
  private modeBtnText = document.getElementById('mode-btn-text')!;
  private modeIcon = document.getElementById('mode-icon')!;
  private btnFullscreen = document.getElementById('btn-fullscreen')!;
  private btnHideUi = document.getElementById('btn-hide-ui')!;
  private btnRestoreUi = document.getElementById('btn-restore-ui')!;

  private qualityBtns = document.querySelectorAll<HTMLButtonElement>('#quality-switch .q-btn');
  private toastEl = document.getElementById('toast')!;
  private loaderEl = document.getElementById('loader')!;
  private loaderFill = document.getElementById('loader-fill')!;
  private toastTimer: number | null = null;
  private uiHidden = false;

  constructor(handlers: UIHandlers) {
    this.btnPhotos.addEventListener('click', () => this.inputPhotos.click());
    this.inputPhotos.addEventListener('change', () => {
      if (this.inputPhotos.files && this.inputPhotos.files.length > 0) {
        handlers.onUploadPhotos(this.inputPhotos.files);
        this.inputPhotos.value = '';
      }
    });

    this.btnCamera.addEventListener('click', () => handlers.onToggleCamera());
    document.getElementById('btn-close-cam')?.addEventListener('click', () => handlers.onToggleCamera());

    this.btnMusic.addEventListener('click', () => {
      handlers.onToggleMusic();
      this.musicPopover.classList.remove('hidden');
    });
    document.getElementById('btn-upload-music')?.addEventListener('click', () => this.inputMusic.click());
    this.inputMusic.addEventListener('change', () => {
      const f = this.inputMusic.files?.[0];
      if (f) {
        handlers.onUploadMusic(f);
        this.inputMusic.value = '';
      }
    });

    this.musicVolume.addEventListener('input', () => {
      handlers.onVolumeChange(Number(this.musicVolume.value));
    });
    this.btnLoopMusic.addEventListener('click', () => handlers.onToggleLoop());

    // 点击画布空白处收起音乐浮层
    document.getElementById('canvas-container')?.addEventListener('pointerdown', () => {
      this.musicPopover.classList.add('hidden');
    });

    this.btnMode.addEventListener('click', () => handlers.onToggleMode());
    this.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());
    this.btnHideUi.addEventListener('click', () => this.setUiHidden(true));
    this.btnRestoreUi.addEventListener('click', () => this.setUiHidden(false));

    document.getElementById('btn-exit-photo')?.addEventListener('click', () => handlers.onExitPhoto());
    document.getElementById('btn-prev-photo')?.addEventListener('click', () => handlers.onCyclePhoto(-1));
    document.getElementById('btn-next-photo')?.addEventListener('click', () => handlers.onCyclePhoto(1));

    this.qualityBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.q as QualityTier;
        if (tier) handlers.onSelectQuality(tier);
      });
    });
  }

  setLoadProgress(pct: number): void {
    this.loaderFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    if (pct >= 100) {
      window.setTimeout(() => this.loaderEl.classList.add('done'), 180);
    }
  }

  updateModeUI(mode: SceneMode): void {
    this.statePill.classList.remove('scatter', 'photo');
    if (mode === 'TREE') {
      this.stateLabel.textContent = '圣诞树模式';
      this.modeBtnText.textContent = '梦幻散落';
      this.modeIcon.textContent = '✨';
    } else if (mode === 'SCATTER') {
      this.statePill.classList.add('scatter');
      this.stateLabel.textContent = '梦幻散落模式';
      this.modeBtnText.textContent = '重组圣诞树';
      this.modeIcon.textContent = '🎄';
    } else if (mode === 'REBUILD') {
      this.stateLabel.textContent = '圣诞树重组中';
      this.modeBtnText.textContent = '梦幻散落';
      this.modeIcon.textContent = '✨';
    } else if (mode === 'PHOTO') {
      this.statePill.classList.add('photo');
      this.stateLabel.textContent = '照片聚焦模式';
      this.modeBtnText.textContent = '返回圣诞树';
      this.modeIcon.textContent = '🎄';
    }
    this.photoFocusBar.classList.toggle('hidden', mode !== 'PHOTO');
  }

  setPhotoCount(count: number): void {
    this.photosBtnText.textContent = count > 0 ? `照片 (${count})` : '上传照片';
    this.btnPhotos.classList.toggle('active', count > 0);
  }

  setPhotoCaption(text: string): void {
    this.photoCaption.textContent = text;
  }

  setCameraActive(active: boolean): void {
    this.btnCamera.classList.toggle('active', active);
    this.cameraBtnText.textContent = active ? '关闭摄像头' : '开启摄像头';
    this.cameraPip.classList.toggle('hidden', !active);
    this.gestureGuide.classList.toggle('hidden', !active);
    this.gestureLabel.textContent = active ? '摄像头手势控制中' : '鼠标 / 触屏交互';
  }

  setCameraBadge(text: string): void {
    this.cameraGestureBadge.textContent = text;
    if (!this.cameraPip.classList.contains('hidden')) {
      this.gestureLabel.textContent = text;
    }
  }

  setMusicState(playing: boolean, trackName: string, loop: boolean): void {
    this.btnMusic.classList.toggle('active', playing);
    this.musicBtnText.textContent = playing ? '暂停音乐' : '播放音乐';
    this.musicTrackName.textContent = trackName;
    this.btnLoopMusic.classList.toggle('active', loop);
    this.btnLoopMusic.textContent = loop ? '循环: 开' : '循环: 关';
  }

  setQualityUI(tier: QualityTier): void {
    this.qualityBtns.forEach((b) => b.classList.toggle('active', b.dataset.q === tier));
  }

  toggleUiHidden(): void {
    this.setUiHidden(!this.uiHidden);
  }

  setUiHidden(hidden: boolean): void {
    this.uiHidden = hidden;
    document.body.classList.toggle('ui-hidden', hidden);
    this.btnRestoreUi.classList.toggle('hidden', !hidden);
  }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        this.showToast('当前浏览器不支持自动全屏');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  showToast(message: string): void {
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastEl.textContent = message;
    this.toastEl.classList.add('show');
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 3200);
  }
}
