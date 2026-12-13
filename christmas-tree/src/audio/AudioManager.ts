import { damp } from '../core/AnimationEngine';

/**
 * 圣诞音乐管理器：
 * - 支持上传本地音频文件（HTML5 Audio 播放、暂停、音量、循环）
 * - 未上传前点击播放可自动演奏柔和的内置圣诞八音盒旋律（《平安夜》温情选段）
 * - Web Audio AnalyserNode 提取平滑节拍能量，自然克制地联动灯串亮度
 */
export class AudioManager {
  private audioEl: HTMLAudioElement;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  private customUrl: string | null = null;
  private trackName = '内置圣诞八音盒 · Silent Night';
  private playing = false;
  private loop = true;
  private volume = 0.65;

  // 内置八音盒调度
  private boxTimer: number | null = null;
  private boxStep = 0;
  private boxEnergy = 0;
  private smoothedGlow = 0;

  // 经典温柔圣诞旋律（Hz, 拍数）
  private readonly melody: Array<[number, number]> = [
    [392.0, 1.5], [440.0, 0.5], [392.0, 1.0], [329.63, 2.6],
    [392.0, 1.5], [440.0, 0.5], [392.0, 1.0], [329.63, 2.6],
    [587.33, 2.0], [587.33, 1.0], [493.88, 2.6],
    [523.25, 2.0], [523.25, 1.0], [392.0, 2.6],
    [440.0, 2.0], [440.0, 1.0], [523.25, 1.5], [493.88, 0.5], [440.0, 1.0],
    [392.0, 1.5], [440.0, 0.5], [392.0, 1.0], [329.63, 2.6],
  ];

  constructor() {
    this.audioEl = new Audio();
    this.audioEl.loop = this.loop;
    this.audioEl.volume = this.volume;
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.addEventListener('ended', () => {
      if (!this.loop) {
        this.playing = false;
      }
    });
  }

  getTrackName(): string {
    return this.trackName;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  isLoop(): boolean {
    return this.loop;
  }

  getVolume(): number {
    return this.volume;
  }

  private ensureAudioContext(): void {
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.smoothingTimeConstant = 0.86;
        this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  private bindMediaSource(): void {
    if (!this.audioCtx || !this.analyser || this.mediaSource) return;
    this.mediaSource = this.audioCtx.createMediaElementSource(this.audioEl);
    this.mediaSource.connect(this.analyser);
    this.analyser.connect(this.audioCtx.destination);
  }

  loadLocalFile(file: File): string {
    if (this.customUrl) {
      URL.revokeObjectURL(this.customUrl);
    }
    this.stopMusicBox();
    this.customUrl = URL.createObjectURL(file);
    this.audioEl.src = this.customUrl;
    this.audioEl.loop = this.loop;
    this.audioEl.volume = this.volume;
    this.trackName = file.name.replace(/\.[^.]+$/, '');
    return this.trackName;
  }

  async play(): Promise<void> {
    this.ensureAudioContext();
    this.playing = true;

    if (this.customUrl) {
      this.stopMusicBox();
      this.bindMediaSource();
      await this.audioEl.play();
    } else {
      this.startMusicBox();
    }
  }

  pause(): void {
    this.playing = false;
    this.audioEl.pause();
    this.stopMusicBox();
  }

  async toggle(): Promise<boolean> {
    if (this.playing) {
      this.pause();
    } else {
      await this.play();
    }
    return this.playing;
  }

  setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
    this.audioEl.volume = this.volume;
  }

  setLoop(enabled: boolean): void {
    this.loop = enabled;
    this.audioEl.loop = enabled;
  }

  private startMusicBox(): void {
    if (this.boxTimer !== null) return;
    const playStep = () => {
      if (!this.playing || this.customUrl) return;
      const [freq, beats] = this.melody[this.boxStep % this.melody.length];
      this.playBoxNote(freq);
      this.boxStep++;
      if (!this.loop && this.boxStep >= this.melody.length) {
        this.boxStep = 0;
        this.playing = false;
        this.boxTimer = null;
        return;
      }
      this.boxTimer = window.setTimeout(playStep, beats * 520);
    };
    playStep();
  }

  private stopMusicBox(): void {
    if (this.boxTimer !== null) {
      clearTimeout(this.boxTimer);
      this.boxTimer = null;
    }
  }

  private playBoxNote(freq: number): void {
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const overtone = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = 'sine';
    overtone.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    overtone.frequency.setValueAtTime(freq * 2, now);

    const amp = 0.09 * this.volume;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    const overGain = this.audioCtx.createGain();
    overGain.gain.value = 0.18;

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.audioCtx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 1.4);
    overtone.stop(now + 1.4);

    this.boxEnergy = 0.72;
  }

  /**
   * 返回克制、平滑的灯串亮度联动系数（0..1），绝不产生刺眼频闪
   */
  sampleGlow(dt: number): number {
    let raw = 0;
    if (this.playing) {
      if (this.customUrl && this.analyser && this.freqData) {
        this.analyser.getByteFrequencyData(this.freqData);
        let sum = 0;
        const bins = Math.min(18, this.freqData.length);
        for (let i = 0; i < bins; i++) sum += this.freqData[i];
        raw = Math.min(1, (sum / (bins * 255)) * 1.15);
      } else {
        this.boxEnergy = Math.max(0, this.boxEnergy - dt * 1.1);
        raw = this.boxEnergy;
      }
    }

    this.smoothedGlow = damp(this.smoothedGlow, raw, 4.2, dt);
    return this.smoothedGlow;
  }

  dispose(): void {
    this.pause();
    if (this.customUrl) URL.revokeObjectURL(this.customUrl);
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
    }
  }
}
