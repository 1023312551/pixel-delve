// 轻量 WebAudio 合成音效

export const AudioFX = {
  muted: false,
  /** 0..1 主音量（作用于所有音效） */
  volume: 1,
  ac: null as AudioContext | null,

  ensure(): void {
    if (!this.ac) {
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) this.ac = new AC();
      } catch {
        this.ac = null;
      }
    }
    if (this.ac && this.ac.state === 'suspended') void this.ac.resume();
  },

  tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.035, slide = 0): void {
    if (this.muted) return;
    this.ensure();
    const ac = this.ac;
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    const outVol = Math.max(0.0001, vol * this.volume);
    gain.gain.setValueAtTime(outVol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  swing(): void { this.tone(320, 0.06, 'triangle', 0.03, -160); },
  hit(): void { this.tone(180, 0.06, 'square', 0.04, -100); },
  crit(): void { this.tone(520, 0.09, 'square', 0.045, -260); },
  kill(): void { this.tone(140, 0.12, 'sawtooth', 0.04, -90); },
  hurt(): void { this.tone(120, 0.18, 'sawtooth', 0.06, -60); },
  dash(): void { this.tone(480, 0.08, 'sine', 0.03, 260); },
  coin(): void { this.tone(880, 0.05, 'square', 0.03, 220); },
  heart(): void { this.tone(660, 0.1, 'triangle', 0.04, 220); },
  buy(): void { this.tone(520, 0.1, 'triangle', 0.05, 260); },
  deny(): void { this.tone(160, 0.12, 'square', 0.04, -40); },
  stairs(): void { this.tone(300, 0.18, 'sine', 0.04, 300); },
  boss(): void { this.tone(90, 0.4, 'sawtooth', 0.05, -30); },
  death(): void { this.tone(200, 0.5, 'sawtooth', 0.06, -150); },
};
