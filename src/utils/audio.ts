class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public voiceEnabled = true;
  private lastSpeechAt = 0;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, centerFreq: number, q: number, volume: number, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.08, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  playClick() {
    this.tone(520, 0.06, 'triangle', 0.05);
  }

  playWhistle() {
    // Classic twin-tone pea referee whistle with trilled modulation
    this.tone(2520, 0.14, 'sine', 0.075, 0);
    this.tone(2690, 0.14, 'triangle', 0.04, 0.02);
    this.tone(2640, 0.28, 'sine', 0.065, 0.16);
    this.tone(2810, 0.26, 'triangle', 0.035, 0.18);
  }

  playCardAlert(isRed = false) {
    if (this.muted) return;
    // Sharp referee double-blast + crowd gasp
    this.tone(2750, 0.11, 'sine', 0.08, 0);
    this.tone(2750, isRed ? 0.28 : 0.12, 'sine', 0.08, 0.14);
    this.noiseBurst(0.55, isRed ? 950 : 680, 1.4, isRed ? 0.12 : 0.07, 0.06);
  }

  playCrowdRoar() {
    if (this.muted) return;
    // Stadium swell + terrace roar harmonics
    this.noiseBurst(1.35, 740, 1.1, 0.18, 0);
    this.noiseBurst(1.1, 1420, 1.5, 0.12, 0.12);
    this.tone(196, 0.58, 'sawtooth', 0.048, 0.04);
    this.tone(293.66, 0.65, 'triangle', 0.045, 0.1);
  }

  playCrowdChantPulse() {
    if (this.muted) return;
    // Rhythmic "BOOM-BOOM-CLAP!" stadium chant cadence
    this.tone(92, 0.16, 'sine', 0.12, 0);
    this.tone(92, 0.16, 'sine', 0.12, 0.22);
    this.noiseBurst(0.11, 1650, 2.2, 0.09, 0.44);
    this.noiseBurst(0.5, 820, 1.4, 0.06, 0.52);
  }

  playGoal() {
    this.tone(440, 0.16, 'triangle', 0.1, 0);
    this.tone(554.37, 0.16, 'triangle', 0.1, 0.08);
    this.tone(659.25, 0.25, 'triangle', 0.11, 0.16);
    this.tone(880, 0.48, 'sawtooth', 0.07, 0.24);
    this.playCrowdRoar();
  }

  playTrophyFanfare() {
    this.tone(523.25, 0.18, 'triangle', 0.09, 0);
    this.tone(659.25, 0.18, 'triangle', 0.09, 0.12);
    this.tone(783.99, 0.22, 'triangle', 0.1, 0.24);
    this.tone(1046.5, 0.55, 'sawtooth', 0.06, 0.36);
    this.playCrowdRoar();
  }

  playMaverickBonus() {
    this.tone(587.33, 0.12, 'sine', 0.09, 0);
    this.tone(739.99, 0.12, 'sine', 0.09, 0.08);
    this.tone(880, 0.14, 'sine', 0.1, 0.16);
    this.tone(1174.66, 0.3, 'triangle', 0.1, 0.24);
  }

  playDealSigned() {
    this.tone(660, 0.1, 'sine', 0.07, 0);
    this.tone(880, 0.2, 'triangle', 0.08, 0.08);
  }

  playUpgrade() {
    this.tone(330, 0.12, 'square', 0.04, 0);
    this.tone(440, 0.14, 'triangle', 0.07, 0.09);
    this.tone(660, 0.22, 'triangle', 0.08, 0.18);
  }

  speakMatchCommentary(text: string, priority: 'GOAL' | 'HIGH' | 'NORMAL' = 'NORMAL') {
    if (this.muted || !this.voiceEnabled || typeof window === 'undefined') return;
    const now = Date.now();
    if (priority === 'NORMAL' && now - this.lastSpeechAt < 3400) {
      return;
    }
    this.lastSpeechAt = now;

    // Web Audio broadcast chime / excitement sweep so mobile browsers get immediate audio feedback
    if (priority === 'GOAL') {
      this.tone(587.33, 0.1, 'triangle', 0.06, 0);
      this.tone(880, 0.14, 'triangle', 0.065, 0.07);
      this.tone(1174.66, 0.2, 'sawtooth', 0.045, 0.14);
    } else if (priority === 'HIGH') {
      this.tone(784, 0.09, 'triangle', 0.05, 0);
      this.tone(1046.5, 0.12, 'triangle', 0.05, 0.07);
    } else {
      this.tone(622.25, 0.06, 'sine', 0.03, 0);
    }

    try {
      const synth = window.speechSynthesis;
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;
      if (priority === 'GOAL' || priority === 'HIGH') {
        synth.cancel();
      } else if (synth.speaking || synth.pending) {
        return;
      }

      const voices = synth.getVoices?.() ?? [];
      const engVoice =
        voices.find((v) => /en-GB|en-US|en-AU/i.test(v.lang)) ??
        voices.find((v) => /en/i.test(v.lang));
      const esVoice = voices.find((v) => /^es/i.test(v.lang));

      if (priority === 'GOAL') {
        // Split goal call into energetic ascending LaLiga + Arabic bursts
        const parts = text
          .split(/(?<=[!?.])\s+/)
          .map((p) => p.trim())
          .filter(Boolean)
          .slice(0, 4);

        parts.forEach((segment, idx) => {
          const utter = new SpeechSynthesisUtterance(segment);
          const isSpanishBurst = /GO+L|GOLAZO|MADRE|INCRE/i.test(segment);
          const isArabicBurst = /SALAM|ALLAH|RABBI|MASHALLAH/i.test(segment);
          utter.rate = isSpanishBurst ? 1.24 : isArabicBurst ? 1.22 : 1.15;
          utter.pitch = isSpanishBurst ? 1.35 : isArabicBurst ? 1.28 : 1.18;
          utter.volume = 0.96;
          if (isSpanishBurst && esVoice) {
            utter.voice = esVoice;
          } else if (engVoice) {
            utter.voice = engVoice;
          }
          if (idx === 0 && !isSpanishBurst && !isArabicBurst) {
            utter.pitch = 1.26;
          }
          synth.speak(utter);
        });
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = priority === 'HIGH' ? 1.16 : 1.1;
      utter.pitch = priority === 'HIGH' ? 1.22 : 1.12;
      utter.volume = 0.88;
      if (engVoice) utter.voice = engVoice;
      synth.speak(utter);
    } catch {
      // Graceful no-op when SpeechSynthesis is blocked or unsupported
    }
  }

  stopCommentary() {
    if (typeof window === 'undefined') return;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
  }
}

export const soundEngine = new SoundEngine();
