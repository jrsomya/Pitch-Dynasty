export type TeamMusicTrackId = 1 | 2 | 3;

export interface TeamMusicTrackMeta {
  slot: TeamMusicTrackId;
  title: string;
  subtitle: string;
  bpm: number;
  accentColor: string;
}

export const TEAM_MUSIC_TRACKS: Record<TeamMusicTrackId, TeamMusicTrackMeta> = {
  1: {
    slot: 1,
    title: 'North Stand Royal Chant',
    subtitle: 'Stadium Terrace Anthem & Drums · D Major',
    bpm: 112,
    accentColor: '#10B981',
  },
  2: {
    slot: 2,
    title: 'Crimson Ultras Roar',
    subtitle: 'Ole Terrace Drumline & Brass · A Minor',
    bpm: 120,
    accentColor: '#EF4444',
  },
  3: {
    slot: 3,
    title: 'Rapid Kop Carnival',
    subtitle: 'Samba Terrace Clap & Crowd Chant · G Major',
    bpm: 126,
    accentColor: '#F59E0B',
  },
};

interface TrackPattern {
  bpm: number;
  bassNotes: number[]; // 16-step pattern (0 = rest)
  padChords: number[][]; // 4 bars (1 chord per bar, changed every 8 eighth notes)
  leadNotes: number[]; // 16-step choral/brass terrace chant (0 = rest)
  padWave: OscillatorType;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  kickPattern: number[]; // 16-step stadium stomp drum 1/0
  clapPattern: number[]; // 16-step stadium crowd clap 1/0
  hatPattern: number[]; // 16-step 1/0
}

const TRACK_PATTERNS: Record<TeamMusicTrackId, TrackPattern> = {
  // Team 1: Majestic D Major North Stand Terrace Chant ("Ole-Ole-Ole")
  1: {
    bpm: 112,
    padWave: 'sawtooth',
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    padChords: [
      [293.66, 369.99, 440.0], // D major
      [246.94, 293.66, 369.99], // Bm
      [196.0, 246.94, 293.66], // G major
      [220.0, 277.18, 329.63], // A major
    ],
    bassNotes: [
      146.83, 0, 146.83, 146.83, 185.0, 0, 220.0, 0,
      123.47, 0, 123.47, 123.47, 196.0, 0, 220.0, 0,
    ],
    leadNotes: [
      293.66, 369.99, 440.0, 440.0, 369.99, 0, 293.66, 0,
      329.63, 369.99, 440.0, 493.88, 440.0, 0, 369.99, 0,
    ],
    kickPattern: [1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    clapPattern: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0],
    hatPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
  },
  // Team 2: Driving A Minor Crimson Ultras Chant
  2: {
    bpm: 120,
    padWave: 'sawtooth',
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    padChords: [
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [261.63, 329.63, 392.0], // C
      [196.0, 246.94, 293.66], // G
    ],
    bassNotes: [
      110.0, 110.0, 0, 110.0, 130.81, 0, 164.81, 0,
      87.31, 87.31, 0, 87.31, 98.0, 0, 123.47, 0,
    ],
    leadNotes: [
      220.0, 261.63, 329.63, 0, 329.63, 293.66, 261.63, 0,
      196.0, 220.0, 261.63, 293.66, 329.63, 0, 261.63, 0,
    ],
    kickPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
    clapPattern: [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hatPattern: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
  },
  // Team 3: G Major Rapid Kop Carnival Chant
  3: {
    bpm: 126,
    padWave: 'triangle',
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    padChords: [
      [196.0, 246.94, 293.66], // G
      [164.81, 196.0, 246.94], // Em
      [261.63, 329.63, 392.0], // C
      [293.66, 369.99, 440.0], // D
    ],
    bassNotes: [
      98.0, 0, 146.83, 98.0, 0, 123.47, 0, 146.83,
      82.41, 0, 123.47, 130.81, 0, 146.83, 196.0, 0,
    ],
    leadNotes: [
      196.0, 246.94, 293.66, 0, 392.0, 392.0, 329.63, 293.66,
      246.94, 0, 261.63, 293.66, 329.63, 0, 369.99, 0,
    ],
    kickPattern: [1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    clapPattern: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0],
    hatPattern: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1],
  },
};

export function resolveTeamMusicSlot(clubId?: string, brotherSlot?: number): TeamMusicTrackId {
  if (brotherSlot === 1 || clubId === 'human_1') return 1;
  if (brotherSlot === 2 || clubId === 'human_2') return 2;
  if (brotherSlot === 3 || clubId === 'human_3') return 3;
  return 1;
}

class TeamMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private clapBuffer: AudioBuffer | null = null;
  private schedulerId: number | null = null;
  private step = 0;
  private nextNoteTime = 0;
  private activeSlot: TeamMusicTrackId = 1;
  private enabled = true;
  private globalMuted = false;
  private matchMode = false;
  private volume = 0.22;
  private gestureAttached = false;

  public isPlaying = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(
        this.enabled && !this.globalMuted ? this.getEffectiveVolume() : 0.0001,
        this.ctx.currentTime
      );
      this.masterGain.connect(this.ctx.destination);

      // Prebuild filtered stadium clap noise buffer
      const bufLen = Math.floor(this.ctx.sampleRate * 0.14);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.clapBuffer = buf;
    }
    return this.ctx;
  }

  private getEffectiveVolume(): number {
    return this.matchMode ? Math.min(0.45, this.volume * 1.28) : this.volume;
  }

  public setMatchMode(active: boolean) {
    this.matchMode = active;
    if (this.ctx && this.masterGain && this.enabled && !this.globalMuted) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveVolume(), this.ctx.currentTime, 0.08);
    }
  }

  public isMatchMode(): boolean {
    return this.matchMode;
  }

  public attachAutoUnlock() {
    if (typeof window === 'undefined' || this.gestureAttached) return;
    this.gestureAttached = true;
    const unlock = () => {
      if (this.enabled && !this.globalMuted) {
        this.start();
      }
    };
    window.addEventListener('pointerdown', unlock, { once: false, passive: true });
    window.addEventListener('keydown', unlock, { once: false, passive: true });
  }

  public setTeamTrack(slot: TeamMusicTrackId) {
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.step = 0;
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
  }

  public getTeamTrack(): TeamMusicTrackId {
    return this.activeSlot;
  }

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (!next) {
      this.stop();
    } else if (!this.globalMuted) {
      this.start();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setGlobalMuted(muted: boolean) {
    this.globalMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled && !this.globalMuted ? this.getEffectiveVolume() : 0.0001,
        this.ctx.currentTime,
        0.06
      );
    }
    if (muted) {
      this.stop();
    } else if (this.enabled) {
      this.start();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0.02, Math.min(0.6, vol));
    if (this.ctx && this.masterGain && this.enabled && !this.globalMuted) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveVolume(), this.ctx.currentTime, 0.05);
    }
  }

  public start() {
    if (!this.enabled || this.globalMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveVolume(), ctx.currentTime, 0.08);
    }
    if (this.schedulerId !== null) {
      this.isPlaying = true;
      return;
    }

    this.nextNoteTime = ctx.currentTime + 0.05;
    this.isPlaying = true;
    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead();
    }, 55);
  }

  public stop() {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.isPlaying = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
  }

  private scheduleAhead() {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !this.enabled || this.globalMuted || ctx.state !== 'running') return;

    const pattern = TRACK_PATTERNS[this.activeSlot];
    const stepDur = 60 / pattern.bpm / 2; // 8th-note steps

    while (this.nextNoteTime < ctx.currentTime + 0.18) {
      this.triggerStep(ctx, master, pattern, this.step, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.step = (this.step + 1) % 32;
    }
  }

  private triggerStep(
    ctx: AudioContext,
    dest: GainNode,
    pattern: TrackPattern,
    stepIdx: number,
    time: number,
    stepDur: number
  ) {
    const localStep = stepIdx % 16;

    // Stadium crowd choral pad every 8 steps (1 bar)
    if (stepIdx % 8 === 0) {
      const chord = pattern.padChords[Math.floor(stepIdx / 8) % pattern.padChords.length];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = pattern.padWave;
        osc.frequency.setValueAtTime(freq, time);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(760, time);
        filter.Q.setValueAtTime(1.4, time);

        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(this.matchMode ? 0.075 : 0.05, time + 0.14);
        g.gain.exponentialRampToValueAtTime(0.0008, time + stepDur * 7.6);

        osc.connect(filter);
        filter.connect(g);
        g.connect(dest);
        osc.start(time);
        osc.stop(time + stepDur * 7.8);
      });
    }

    // Bass groove
    const bassFreq = pattern.bassNotes[localStep];
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = pattern.bassWave;
      osc.frequency.setValueAtTime(bassFreq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, time);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.14, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 0.9);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(time);
      osc.stop(time + stepDur * 0.95);
    }

    // Unison Stadium Terrace Chant (dual detuned choral/brass voices shaped by vowel formant filter)
    const leadFreq = pattern.leadNotes[localStep];
    if (leadFreq > 0) {
      [-5, 6].forEach((cents) => {
        const osc = ctx.createOscillator();
        const formant = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = pattern.leadWave;
        osc.frequency.setValueAtTime(leadFreq, time);
        osc.detune.setValueAtTime(cents, time);
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(this.matchMode ? 980 : 840, time);
        formant.Q.setValueAtTime(2.4, time);

        const peak = this.matchMode ? 0.075 : 0.052;
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(peak, time + 0.035);
        g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.45);
        osc.connect(formant);
        formant.connect(g);
        g.connect(dest);
        osc.start(time);
        osc.stop(time + stepDur * 1.5);
      });
    }

    // Terrace Stomp Drum (deep stadium bass drum)
    if (pattern.kickPattern[localStep]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(102, time);
      osc.frequency.exponentialRampToValueAtTime(40, time + 0.13);
      g.gain.setValueAtTime(this.matchMode ? 0.24 : 0.18, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(g);
      g.connect(dest);
      osc.start(time);
      osc.stop(time + 0.17);
    }

    // Stadium Crowd Hand Clap
    if (pattern.clapPattern[localStep] && this.clapBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.clapBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, time);
      bp.Q.setValueAtTime(1.6, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.matchMode ? 0.12 : 0.075, time);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(time);
      src.stop(time + 0.12);
    }

    // Crisp Hi-Hat tick
    if (pattern.hatPattern[localStep]) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(5600, time);
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(4800, time);
      g.gain.setValueAtTime(0.015, time);
      g.gain.exponentialRampToValueAtTime(0.0005, time + 0.038);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(time);
      osc.stop(time + 0.042);
    }
  }
}

export const teamMusicEngine = new TeamMusicEngine();
