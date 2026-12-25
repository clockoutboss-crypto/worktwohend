// 專屬開發者商標宣告: 温小玉♪(´ε｀ )偷懶一下_yhn
// 背景音樂：自製 WebAudio 合成（無外部音源、無版權素材），依場景切換曲風。
// 城堡=溫暖弦樂墊+豎琴琶音；街道=輕快木琴；出國=明亮鋼琴旅行感；夜晚=低速月光墊。
export type MusicScene = "castle" | "street" | "travel" | "night";

interface SceneDef {
  root: number; // Hz
  scale: number[]; // 半音
  chords: number[][]; // 每小節和弦（半音偏移）
  tempo: number; // 每拍秒數
  padType: OscillatorType;
  leadType: OscillatorType;
  padGain: number;
  leadGain: number;
  density: number; // 主旋律出現機率
}
const SCENES: Record<MusicScene, SceneDef> = {
  castle: {
    root: 261.63, scale: [0, 2, 4, 7, 9, 12, 14, 16],
    chords: [[0, 4, 7], [-3, 0, 4], [-5, -1, 2], [-7, -3, 0]],
    tempo: 0.62, padType: "triangle", leadType: "sine",
    padGain: 0.05, leadGain: 0.075, density: 0.72,
  },
  street: {
    root: 293.66, scale: [0, 2, 4, 7, 9, 12, 14],
    chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [5, 9, 12]],
    tempo: 0.42, padType: "triangle", leadType: "square",
    padGain: 0.032, leadGain: 0.035, density: 0.85,
  },
  travel: {
    root: 329.63, scale: [0, 2, 4, 6, 7, 9, 11, 12, 14],
    chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]],
    tempo: 0.5, padType: "sine", leadType: "triangle",
    padGain: 0.04, leadGain: 0.07, density: 0.8,
  },
  night: {
    root: 220, scale: [0, 3, 5, 7, 10, 12, 15],
    chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]],
    tempo: 0.85, padType: "sine", leadType: "sine",
    padGain: 0.055, leadGain: 0.05, density: 0.45,
  },
};
export const MUSIC_SCENE_LABEL: Record<MusicScene, string> = {
  castle: "城堡", street: "街道", travel: "出國", night: "夜晚",
};

class MusicEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private scene: MusicScene = "castle";
  private bar = 0;
  private beat = 0;
  private nextAt = 0;
  private seed = 7;
  playing = false;
  /** 目前場景與已排程音符數（UI 標示與驗收實測用，皆為引擎真實狀態） */
  get currentScene(): MusicScene { return this.scene; }
  notesScheduled = 0;

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  private freq(semi: number): number {
    return SCENES[this.scene].root * Math.pow(2, semi / 12);
  }
  private tone(freq: number, at: number, dur: number, type: OscillatorType, gain: number) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + Math.min(0.08, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(this.master);
    this.notesScheduled++;
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
  private schedule() {
    if (!this.ctx) return;
    const def = SCENES[this.scene];
    while (this.nextAt < this.ctx.currentTime + 1.4) {
      const at = Math.max(this.nextAt, this.ctx.currentTime + 0.03);
      if (this.beat === 0) {
        const chord = def.chords[this.bar % def.chords.length] ?? [0, 4, 7];
        for (const semi of chord) {
          this.tone(this.freq(semi - 12), at, def.tempo * 4.2, def.padType, def.padGain);
          this.tone(this.freq(semi), at, def.tempo * 4.2, def.padType, def.padGain * 0.55);
        }
        this.tone(this.freq((chord[0] ?? 0) - 24), at, def.tempo * 3.6, "sine", def.padGain * 1.15);
      }
      // 琶音/主旋律：五聲音階隨機漫步，逐場景密度不同
      if (this.rand() < def.density) {
        const idx = Math.floor(this.rand() * def.scale.length);
        const semi = (def.scale[idx] ?? 0) + 12;
        this.tone(this.freq(semi), at, def.tempo * 1.7, def.leadType, def.leadGain);
        if (this.rand() < 0.3) {
          this.tone(this.freq(semi + 12), at + def.tempo * 0.5, def.tempo * 1.1, def.leadType, def.leadGain * 0.5);
        }
      }
      this.beat++;
      if (this.beat >= 4) { this.beat = 0; this.bar++; }
      this.nextAt = at + def.tempo;
    }
  }
  async start(scene: MusicScene) {
    this.scene = scene;
    if (!this.ctx) {
      const AC = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
    }
    await this.ctx.resume();
    if (this.playing) return true;
    this.playing = true;
    this.nextAt = this.ctx.currentTime + 0.06;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 420);
    return true;
  }
  setScene(scene: MusicScene) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.bar = 0;
    this.beat = 0;
    if (this.ctx && this.playing) this.nextAt = Math.min(this.nextAt, this.ctx.currentTime + 0.25);
  }
  stop() {
    this.playing = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.suspend();
  }
}

export const music = new MusicEngine();
