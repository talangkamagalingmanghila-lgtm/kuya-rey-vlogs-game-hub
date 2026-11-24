class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.65;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public playTick(pitchMultiplier = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.035);

    gain.gain.setValueAtTime(0.18 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playQuack() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(250, now + 0.12);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    filter.Q.value = 4.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * this.volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playSplash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const bufferSize = ctx.sampleRate * 0.18;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;

    const gain = ctx.createGain();
    gain.gain.value = 0.18 * this.volume;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public playShuffle() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 + Math.random() * 220, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.045);

    gain.gain.setValueAtTime(0.11 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playDrumroll() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    for (let i = 0; i < 8; i++) {
      const start = ctx.currentTime + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 + i * 12, start);
      osc.frequency.exponentialRampToValueAtTime(75, start + 0.045);

      gain.gain.setValueAtTime(0.12 * this.volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.055);
    }
  }

  public playTileClick() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.04);
    gain.gain.setValueAtTime(0.14 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playTimerTick(urgent = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = urgent ? 'square' : 'sine';
    osc.frequency.setValueAtTime(urgent ? 880 : 640, now);
    gain.gain.setValueAtTime((urgent ? 0.14 : 0.08) * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playReveal() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.16 * this.volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playVictory() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // Bright game-show brass & bell celebratory fanfare
    const chord = [
      { freq: 523.25, delay: 0.0, dur: 0.16, type: 'triangle' as OscillatorType, gainAmt: 0.2 },
      { freq: 659.25, delay: 0.1, dur: 0.16, type: 'triangle' as OscillatorType, gainAmt: 0.2 },
      { freq: 783.99, delay: 0.2, dur: 0.18, type: 'triangle' as OscillatorType, gainAmt: 0.21 },
      { freq: 1046.5, delay: 0.31, dur: 0.72, type: 'triangle' as OscillatorType, gainAmt: 0.24 },
      { freq: 783.99, delay: 0.31, dur: 0.72, type: 'sine' as OscillatorType, gainAmt: 0.18 },
      { freq: 523.25, delay: 0.31, dur: 0.72, type: 'sine' as OscillatorType, gainAmt: 0.18 },
      { freq: 1318.51, delay: 0.45, dur: 0.65, type: 'sine' as OscillatorType, gainAmt: 0.16 },
      { freq: 1567.98, delay: 0.58, dur: 0.65, type: 'sine' as OscillatorType, gainAmt: 0.12 },
    ];
    chord.forEach(({ freq, delay, dur, type, gainAmt }) => {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(gainAmt * this.volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.04);
    });

    // Synthesized crowd applause / cheer shimmer
    const applauseDur = 1.6;
    const bufferSize = Math.floor(ctx.sampleRate * applauseDur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / ctx.sampleRate;
      const envelope = Math.sin(Math.min(1, t / 0.22) * (Math.PI / 2)) * Math.exp(-Math.max(0, t - 0.3) * 1.45);
      // Modulate claps slightly for realistic crowd texture
      const clapPulse = 0.65 + 0.35 * Math.sin(t * 58) * Math.cos(t * 37);
      data[i] = (Math.random() * 2 - 1) * envelope * clapPulse;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1850;
    bandpass.Q.value = 0.75;

    const appGain = ctx.createGain();
    appGain.gain.value = 0.24 * this.volume;

    noise.connect(bandpass);
    bandpass.connect(appGain);
    appGain.connect(ctx.destination);
    noise.start(ctx.currentTime + 0.16);
  }

  public playIntroFanfare() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    // Upbeat game-show brass/chime intro fanfare
    const sequence = [
      { freq: 392.0, delay: 0.0, dur: 0.14, type: 'triangle' as OscillatorType },
      { freq: 523.25, delay: 0.09, dur: 0.14, type: 'triangle' as OscillatorType },
      { freq: 659.25, delay: 0.18, dur: 0.16, type: 'triangle' as OscillatorType },
      { freq: 783.99, delay: 0.27, dur: 0.22, type: 'triangle' as OscillatorType },
      { freq: 1046.5, delay: 0.38, dur: 0.75, type: 'triangle' as OscillatorType },
      { freq: 783.99, delay: 0.38, dur: 0.75, type: 'sine' as OscillatorType },
      { freq: 523.25, delay: 0.38, dur: 0.75, type: 'sine' as OscillatorType },
      { freq: 1318.51, delay: 0.52, dur: 0.65, type: 'sine' as OscillatorType },
    ];
    sequence.forEach(({ freq, delay, dur, type }) => {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2 * this.volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.04);
    });
  }

  public cancelSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public announceWinner(winnerName: string, spokenOverride?: string) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const phrase = spokenOverride || `Congratulations, ${winnerName}!`;
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.rate = 1.02;
      utterance.pitch = 1.08;
      utterance.volume = Math.min(1, Math.max(0.25, this.volume));
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en') && /natural|google|samantha|daniel/i.test(v.name)) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) utterance.voice = preferred;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis restrictions
    }
  }

  public announceWelcome(channelName: string, customVoiceUrl?: string) {
    if (this.muted || typeof window === 'undefined') return;

    const speakFallback = () => {
      if (!('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(`Welcome, ${channelName}!`);
        utterance.rate = 1.02;
        utterance.pitch = 1.08;
        utterance.volume = Math.min(1, Math.max(0.2, this.volume));
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => v.lang.startsWith('en') && /natural|google|samantha|daniel/i.test(v.name)) ||
          voices.find((v) => v.lang.startsWith('en'));
        if (preferred) utterance.voice = preferred;
        window.speechSynthesis.speak(utterance);
      } catch {
        // ignore speech synthesis restrictions
      }
    };

    if (customVoiceUrl && customVoiceUrl.trim()) {
      try {
        const audio = new Audio(customVoiceUrl);
        audio.volume = this.volume;
        audio.play().catch(() => {
          speakFallback();
        });
        return;
      } catch {
        speakFallback();
        return;
      }
    }

    speakFallback();
  }
}

export const audioEngine = new WebAudioEngine();
