/**
 * Zero-lag Procedural Web Audio Engine for KUYA REY VLOGS Official Livestream Game Hub.
 * Provides:
 * - Out-of-the-box looping game-show BGM (Web Audio lookahead sequencer) + optional Custom MP3 player
 * - Independent SFX Mute/Unmute & smooth BGM volume control with auto-ducking
 * - Tailored per-game SFX for Roleta, Duck Race (incl. river ambience & overtake horn),
 *   Bunotan (3D tumbling drum rattles), Gartic (soft brush pops & ding-dong fanfare), & Words
 */

class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxMuted = false;
  private sfxVolume = 0.68;

  // BGM state
  private bgmEnabled = false;
  private bgmVolume = 0.34;
  private bgmDuckFactor = 1.0;
  private bgmGainNode: GainNode | null = null;
  private bgmTimerId: number | null = null;
  private bgmStep = 0;
  private bgmNextNoteTime = 0;
  private duckTimeoutId: number | null = null;

  // Custom uploaded MP3 BGM
  private customBgmAudio: HTMLAudioElement | null = null;
  private customBgmUrl = '';

  // Custom uploaded Congrats MP3 ("Congrats! Ang swerte mo naman!")
  private customCongratsUrl = '';
  private activeCongratsAudio: HTMLAudioElement | null = null;
  private congratsDelayTimerId: number | null = null;

  // Continuous river ambience nodes for Duck Race
  private riverSource: AudioBufferSourceNode | null = null;
  private riverGain: GainNode | null = null;
  private riverActive = false;

  // Cooldown tracker for suspense / brush sounds
  private lastSuspenseAt = 0;
  private lastBrushAt = 0;

  private ensureCtx(forBgm = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!forBgm && this.sfxMuted) return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Autoplay policy will unlock on next gesture
      });
    }
    return this.ctx;
  }

  private ensureBgmGain(): GainNode | null {
    const ctx = this.ensureCtx(true);
    if (!ctx) return null;
    if (!this.bgmGainNode) {
      this.bgmGainNode = ctx.createGain();
      this.bgmGainNode.gain.value = this.bgmEnabled ? this.bgmVolume * this.bgmDuckFactor : 0;
      this.bgmGainNode.connect(ctx.destination);
    }
    return this.bgmGainNode;
  }

  private syncBgmGain(rampSec = 0.12) {
    const effectiveVol = this.bgmEnabled ? this.bgmVolume * this.bgmDuckFactor : 0;
    if (this.customBgmAudio) {
      this.customBgmAudio.volume = Math.max(0, Math.min(1, effectiveVol));
    }
    if (this.ctx && this.bgmGainNode) {
      const now = this.ctx.currentTime;
      this.bgmGainNode.gain.cancelScheduledValues(now);
      this.bgmGainNode.gain.setValueAtTime(this.bgmGainNode.gain.value, now);
      this.bgmGainNode.gain.linearRampToValueAtTime(
        this.customBgmUrl ? 0 : effectiveVol,
        now + rampSec
      );
    }
  }

  public duckBgm(durationMs = 2200) {
    if (!this.bgmEnabled) return;
    this.bgmDuckFactor = 0.28;
    this.syncBgmGain(0.15);
    if (this.duckTimeoutId !== null) {
      window.clearTimeout(this.duckTimeoutId);
    }
    this.duckTimeoutId = window.setTimeout(() => {
      this.bgmDuckFactor = 1.0;
      this.syncBgmGain(0.65);
      this.duckTimeoutId = null;
    }, durationMs);
  }

  // ==================== BGM CONTROLS ====================

  public setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    this.syncBgmGain(0.06);
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public setCustomBgm(url: string) {
    this.customBgmUrl = url.trim();
    if (this.customBgmAudio) {
      this.customBgmAudio.pause();
      this.customBgmAudio.src = '';
      this.customBgmAudio = null;
    }

    if (this.customBgmUrl) {
      this.stopSynthScheduler();
      const audio = new Audio(this.customBgmUrl);
      audio.loop = true;
      audio.volume = Math.max(0, Math.min(1, this.bgmVolume * this.bgmDuckFactor));
      this.customBgmAudio = audio;
      if (this.bgmEnabled) {
        void audio.play().catch(() => {
          // Will start on next user gesture
        });
      }
    } else if (this.bgmEnabled) {
      this.startSynthScheduler();
    }
    this.syncBgmGain(0.1);
  }

  public setBgmEnabled(enabled: boolean) {
    this.bgmEnabled = enabled;
    if (enabled) {
      if (this.customBgmUrl && this.customBgmAudio) {
        this.stopSynthScheduler();
        this.customBgmAudio.volume = Math.max(0, Math.min(1, this.bgmVolume * this.bgmDuckFactor));
        void this.customBgmAudio.play().catch(() => {
          // Autoplay gesture wait
        });
      } else {
        this.startSynthScheduler();
      }
    } else {
      this.stopSynthScheduler();
      if (this.customBgmAudio) {
        this.customBgmAudio.pause();
      }
    }
    this.syncBgmGain(0.14);
  }

  /**
   * Called on a user gesture (e.g., clicking Enter Stream Hub or any interaction after refresh)
   * to unlock AudioContext and resume BGM if enabled.
   */
  public unlockAudioIfNeeded() {
    if (!this.bgmEnabled) return;
    if (this.customBgmUrl && this.customBgmAudio) {
      if (this.customBgmAudio.paused) {
        void this.customBgmAudio.play().catch(() => {});
      }
      return;
    }
    const ctx = this.ensureCtx(true);
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (this.bgmTimerId === null) {
      this.startSynthScheduler();
    }
  }

  private startSynthScheduler() {
    if (typeof window === 'undefined') return;
    const ctx = this.ensureCtx(true);
    const out = this.ensureBgmGain();
    if (!ctx || !out) return;

    if (this.bgmTimerId !== null) return;
    this.bgmNextNoteTime = ctx.currentTime + 0.06;

    // 124 BPM upbeat Pinoy game-show groove (16th-note step = 0.121s)
    const stepDur = 60 / 124 / 4;

    // 4-bar chord roots (C, G, Am, F) & upbeat marimba melody
    const bassNotes = [
      // Bar 1 (C)
      130.81, 0, 130.81, 0, 196.0, 0, 130.81, 0, 164.81, 0, 196.0, 0, 220.0, 0, 196.0, 0,
      // Bar 2 (G)
      98.0, 0, 98.0, 0, 146.83, 0, 98.0, 0, 123.47, 0, 146.83, 0, 164.81, 0, 146.83, 0,
      // Bar 3 (Am)
      110.0, 0, 110.0, 0, 164.81, 0, 110.0, 0, 130.81, 0, 164.81, 0, 196.0, 0, 164.81, 0,
      // Bar 4 (F -> G turnaround)
      87.31, 0, 87.31, 0, 130.81, 0, 87.31, 0, 98.0, 0, 146.83, 0, 196.0, 0, 146.83, 0,
    ];

    const leadNotes = [
      // Bar 1 (C)
      523.25, 0, 659.25, 0, 783.99, 0, 659.25, 523.25, 0, 659.25, 783.99, 0, 1046.5, 0, 783.99, 0,
      // Bar 2 (G)
      587.33, 0, 783.99, 0, 987.77, 0, 783.99, 587.33, 0, 783.99, 880.0, 0, 783.99, 0, 659.25, 0,
      // Bar 3 (Am)
      523.25, 0, 659.25, 0, 880.0, 0, 659.25, 523.25, 0, 659.25, 783.99, 0, 880.0, 0, 783.99, 0,
      // Bar 4 (F -> G)
      523.25, 0, 698.46, 0, 880.0, 0, 698.46, 587.33, 0, 783.99, 987.77, 0, 880.0, 783.99, 659.25, 0,
    ];

    const scheduleStep = (step: number, time: number) => {
      if (!this.ctx || !this.bgmGainNode) return;
      const idx = step % 64;
      const beatInBar = step % 16;

      // 1. Soft punchy kick on 0, 4, 8, 12
      if (beatInBar % 4 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(128, time);
        osc.frequency.exponentialRampToValueAtTime(42, time + 0.085);
        g.gain.setValueAtTime(0.32, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
        osc.connect(g);
        g.connect(this.bgmGainNode);
        osc.start(time);
        osc.stop(time + 0.11);
      }

      // 2. Crisp off-beat hi-hat shimmer on 2, 6, 10, 14
      if (beatInBar % 4 === 2) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(6400 + (idx % 3) * 420, time);
        filter.type = 'highpass';
        filter.frequency.value = 5000;
        g.gain.setValueAtTime(0.055, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.032);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.bgmGainNode);
        osc.start(time);
        osc.stop(time + 0.038);
      }

      // 3. Bouncy warm bassline
      const bassFreq = bassNotes[idx];
      if (bassFreq > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassFreq, time);
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(0.24, time + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.65);
        osc.connect(g);
        g.connect(this.bgmGainNode);
        osc.start(time);
        osc.stop(time + stepDur * 1.75);
      }

      // 4. Plucky game-show marimba/bell lead
      const leadFreq = leadNotes[idx];
      if (leadFreq > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(leadFreq, time);
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(0.14, time + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.45);
        osc.connect(g);
        g.connect(this.bgmGainNode);
        osc.start(time);
        osc.stop(time + stepDur * 1.55);
      }
    };

    const tickScheduler = () => {
      if (!this.ctx || !this.bgmEnabled || this.customBgmUrl) return;
      if (this.ctx.state !== 'running') {
        this.bgmNextNoteTime = this.ctx.currentTime + 0.06;
        return;
      }
      // Lookahead 140ms so timing stays tight even during WebGL renders
      while (this.bgmNextNoteTime < this.ctx.currentTime + 0.14) {
        scheduleStep(this.bgmStep, this.bgmNextNoteTime);
        this.bgmNextNoteTime += stepDur;
        this.bgmStep = (this.bgmStep + 1) % 64;
      }
    };

    this.bgmTimerId = window.setInterval(tickScheduler, 35);
    this.syncBgmGain(0.25);
  }

  private stopSynthScheduler() {
    if (this.bgmTimerId !== null) {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  // ==================== MASTER SFX CONTROLS ====================

  public setMuted(muted: boolean) {
    this.sfxMuted = muted;
    if (muted) {
      this.stopRiverAmbience();
      this.cancelSpeech();
    }
  }

  public isMuted(): boolean {
    return this.sfxMuted;
  }

  public setVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  // ==================== ROLETA SFX ====================

  /**
   * Realistic mechanical casino peg-click synced with wheel rotation speed.
   */
  public playPegClick(speedFactor = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clampedSpeed = Math.max(0.55, Math.min(1.65, speedFactor));

    // Woody/plastic click resonance
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760 * clampedSpeed, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.028);

    gain.gain.setValueAtTime(0.22 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.042);

    // Crisp micro transient snap
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = 'square';
    snapOsc.frequency.setValueAtTime(1650 * clampedSpeed, now);
    snapOsc.frequency.exponentialRampToValueAtTime(420, now + 0.012);
    snapGain.gain.setValueAtTime(0.08 * this.sfxVolume, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.02);
  }

  public playTick(pitchMultiplier = 1) {
    this.playPegClick(pitchMultiplier);
  }

  /**
   * Bright harmonic Plinko peg chime scaled across pentatonic steps.
   */
  public playPegChime(pitchStep = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const freq = scale[Math.abs(pitchStep) % scale.length];
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * this.sfxVolume, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Crisp rising synth shimmer when the dropping ball enters a recycle portal bumper.
   */
  public playPortalWhoosh() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * this.sfxVolume, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /**
   * Rising suspense shimmer tone during the final wheel deceleration zoom.
   */
  public playSuspenseRise(progress01 = 0.5) {
    const nowMs = performance.now();
    if (nowMs - this.lastSuspenseAt < 240) return;
    this.lastSuspenseAt = nowMs;

    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const baseFreq = 260 + Math.max(0, Math.min(1, progress01)) * 340;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.12, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085 * this.sfxVolume, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  // ==================== DUCK RACE SFX ====================

  public playQuack() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340 + Math.random() * 45, now);
    osc.frequency.exponentialRampToValueAtTime(245, now + 0.12);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    filter.Q.value = 4.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * this.sfxVolume, now + 0.02);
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

    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;

    const gain = ctx.createGain();
    gain.gain.value = 0.18 * this.sfxVolume;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public startRiverAmbience() {
    if (this.riverActive || this.sfxMuted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // 2.5s seamless rushing water noise buffer
    const duration = 2.5;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Smooth brown/pink water spectrum
      lastOut = (lastOut + 0.06 * white) / 1.06;
      const waveLfo = 0.8 + 0.2 * Math.sin((i / bufferSize) * Math.PI * 4);
      data[i] = lastOut * 2.4 * waveLfo;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 720;
    filter.Q.value = 0.65;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.11 * this.sfxVolume, ctx.currentTime + 0.35);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.riverSource = source;
    this.riverGain = gain;
    this.riverActive = true;
  }

  public stopRiverAmbience() {
    if (!this.riverActive) return;
    this.riverActive = false;
    const source = this.riverSource;
    const gain = this.riverGain;
    this.riverSource = null;
    this.riverGain = null;

    if (this.ctx && gain && source) {
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.22);
        source.stop(now + 0.25);
      } catch {
        // already stopped
      }
    }
  }

  /**
   * Dramatic quick drumroll + game-show brass horn cue during close Duck Race overtakes.
   */
  public playOvertakeDrama() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Fast snare roll
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.042;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175 + i * 16, t);
      osc.frequency.exponentialRampToValueAtTime(85, t + 0.032);
      g.gain.setValueAtTime(0.12 * this.sfxVolume, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.04);
    }

    // Exciting brass horn stab
    const hornStart = now + 0.24;
    [440, 554.37, 659.25].forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, hornStart);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, hornStart);
      filter.frequency.exponentialRampToValueAtTime(1100, hornStart + 0.28);
      g.gain.setValueAtTime(0.001, hornStart);
      g.gain.linearRampToValueAtTime(0.085 * this.sfxVolume, hornStart + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, hornStart + 0.3);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(hornStart);
      osc.stop(hornStart + 0.32);
    });
  }

  private lastBonkAt = 0;

  /**
   * Comedic rubbery bonk + squeak when ducks bump or get hit by Giant Boxing Glove.
   */
  public playDuckBonk(heavy = false) {
    const nowMs = performance.now();
    if (!heavy && nowMs - this.lastBonkAt < 260) return;
    this.lastBonkAt = nowMs;

    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Cartoon boing/bonk thud
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 240 : 310, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 95 : 140, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 420 : 540, now + 0.2);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime((heavy ? 0.24 : 0.14) * this.sfxVolume, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    // Funny rubber-duck squeak accent
    const sq = ctx.createOscillator();
    const sqGain = ctx.createGain();
    sq.type = 'triangle';
    sq.frequency.setValueAtTime(1150, now + 0.02);
    sq.frequency.exponentialRampToValueAtTime(760, now + 0.09);
    sqGain.gain.setValueAtTime(0.001, now + 0.02);
    sqGain.gain.linearRampToValueAtTime((heavy ? 0.12 : 0.08) * this.sfxVolume, now + 0.032);
    sqGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    sq.connect(sqGain);
    sqGain.connect(ctx.destination);
    sq.start(now + 0.02);
    sq.stop(now + 0.11);
  }

  /**
   * Turbo Rocket / Jet Pack ignition & upward speed whoosh.
   */
  public playRocketWhoosh() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.48);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.44);
    bp.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.value = 0.24 * this.sfxVolume;
    noise.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    noise.start(now);

    const tone = ctx.createOscillator();
    const tg = ctx.createGain();
    tone.type = 'sawtooth';
    tone.frequency.setValueAtTime(190, now);
    tone.frequency.exponentialRampToValueAtTime(780, now + 0.36);
    tg.gain.setValueAtTime(0.08 * this.sfxVolume, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    tone.connect(tg);
    tg.connect(ctx.destination);
    tone.start(now);
    tone.stop(now + 0.4);
  }

  /**
   * Punchy Water Bazooka / Bubble Blaster pop blast.
   */
  public playBazookaBlast() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);
    g.gain.setValueAtTime(0.24 * this.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    this.playSplash();
  }

  /**
   * Classic cartoon banana-peel slide whistle spin-out.
   */
  public playBananaSlip() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.26);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.36);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18 * this.sfxVolume, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /**
   * Surging Mini Tsunami wave rush sound effect.
   */
  public playTsunamiWave() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.55);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.08 * w) / 1.08;
      const env = Math.sin((i / len) * Math.PI);
      data[i] = last * 2.5 * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.35);
    bp.Q.value = 0.8;

    const g = ctx.createGain();
    g.gain.value = 0.26 * this.sfxVolume;
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }


  /**
   * Triumphant Duck Race finish-line trumpet fanfare.
   */
  public playTrumpetFanfare() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.duckBgm(2600);

    const notes = [
      { freq: 523.25, delay: 0.0, dur: 0.13 },
      { freq: 523.25, delay: 0.14, dur: 0.13 },
      { freq: 523.25, delay: 0.28, dur: 0.13 },
      { freq: 659.25, delay: 0.42, dur: 0.22 },
      { freq: 783.99, delay: 0.64, dur: 0.22 },
      { freq: 1046.5, delay: 0.86, dur: 0.72 },
    ];
    notes.forEach(({ freq, delay, dur }) => {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, start);
      filter.frequency.exponentialRampToValueAtTime(1400, start + dur);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14 * this.sfxVolume, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.04);
    });
  }

  // ==================== BUNOTAN SFX ====================

  /**
   * Realistic 3D tumbling raffle box/drum rattle & fluttering tickets sound.
   */
  public playRaffleTumble() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Wooden/acrylic drum clack
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320 + Math.random() * 240, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.045);
    g.gain.setValueAtTime(0.13 * this.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);

    // Paper ticket rustle burst
    const len = Math.floor(ctx.sampleRate * 0.055);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.4));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200 + Math.random() * 700;
    const ng = ctx.createGain();
    ng.gain.value = 0.09 * this.sfxVolume;
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
  }

  public playShuffle() {
    this.playRaffleTumble();
  }

  public playDrumroll() {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    for (let i = 0; i < 10; i++) {
      const start = ctx.currentTime + i * 0.058;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 + i * 14, start);
      osc.frequency.exponentialRampToValueAtTime(75, start + 0.045);

      gain.gain.setValueAtTime(0.13 * this.sfxVolume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.052);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.058);
    }
  }

  // ==================== GARTIC & UI SFX ====================

  /**
   * Soft pop UI click for Gartic color swatches, brush sizes, undo/clear, and Sort A-Z.
   */
  public playBrushPop(pitchMultiplier = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(840 * pitchMultiplier, now + 0.036);
    gain.gain.setValueAtTime(0.13 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /**
   * Soft tactile brush touch sound when starting a stroke on Gartic canvas.
   */
  public playSoftBrushStroke() {
    const nowMs = performance.now();
    if (nowMs - this.lastBrushAt < 90) return;
    this.lastBrushAt = nowMs;

    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.value = 0.07 * this.sfxVolume;
    noise.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    noise.start(now);
  }

  /**
   * Classic Gartic "Correct Guess / Winner" Ding-Dong bell fanfare.
   */
  public playDingDongFanfare() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.duckBgm(2000);

    const bells = [
      { freq: 880.0, delay: 0.0, dur: 0.35 },
      { freq: 1174.66, delay: 0.16, dur: 0.55 },
      { freq: 1396.91, delay: 0.3, dur: 0.55 },
      { freq: 1760.0, delay: 0.42, dur: 0.7 },
    ];
    bells.forEach(({ freq, delay, dur }) => {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.2 * this.sfxVolume, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    });
  }

  public playTileClick() {
    this.playBrushPop(1.05);
  }

  public playTimerTick(urgent = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = urgent ? 'square' : 'sine';
    osc.frequency.setValueAtTime(urgent ? 920 : 640, now);
    gain.gain.setValueAtTime((urgent ? 0.16 : 0.08) * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  /**
   * Unmistakable game-show Time's Up buzzer when Present Check hits 0s.
   */
  public playBuzzer() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [138, 146, 207].forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.88, now + 0.62);
      filter.type = 'lowpass';
      filter.frequency.value = 920;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13 * this.sfxVolume, now + 0.025);
      gain.gain.setValueAtTime(0.12 * this.sfxVolume, now + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.72);
    });
  }

  /**
   * Bright uplifting chime when host confirms a winner is PRESENT in chat.
   */
  public playConfirmChime() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const notes = [659.25, 880.0, 1174.66, 1318.51];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2 * this.sfxVolume, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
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
      gain.gain.setValueAtTime(0.16 * this.sfxVolume, start);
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
    this.duckBgm(2600);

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
      gain.gain.linearRampToValueAtTime(gainAmt * this.sfxVolume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.04);
    });

    // Synthesized crowd applause / cheer shimmer
    const applauseDur = 1.65;
    const bufferSize = Math.floor(ctx.sampleRate * applauseDur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / ctx.sampleRate;
      const envelope =
        Math.sin(Math.min(1, t / 0.22) * (Math.PI / 2)) * Math.exp(-Math.max(0, t - 0.3) * 1.45);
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
    appGain.gain.value = 0.24 * this.sfxVolume;

    noise.connect(bandpass);
    bandpass.connect(appGain);
    appGain.connect(ctx.destination);
    noise.start(ctx.currentTime + 0.16);
  }

  public playIntroFanfare() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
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
      gain.gain.linearRampToValueAtTime(0.2 * this.sfxVolume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.04);
    });
  }

  public setCustomCongratsVoice(url: string) {
    this.customCongratsUrl = url.trim();
  }

  public cancelSpeech() {
    if (this.congratsDelayTimerId !== null) {
      window.clearTimeout(this.congratsDelayTimerId);
      this.congratsDelayTimerId = null;
    }
    if (this.activeCongratsAudio) {
      try {
        this.activeCongratsAudio.pause();
        this.activeCongratsAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeCongratsAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Energetic Filipino/Tagalog winner voice announcement:
   * "Congrats! Ang swerte mo naman!" (or plays custom uploaded MP3 if provided).
   */
  public announceTagalogCongrats(spokenOverride?: string, delayMs = 460) {
    if (this.sfxMuted || typeof window === 'undefined') return;
    this.cancelSpeech();
    this.duckBgm(3400);

    const runAnnouncement = () => {
      this.congratsDelayTimerId = null;
      if (this.sfxMuted) return;

      const speakTagalogFallback = () => {
        if (!('speechSynthesis' in window)) return;
        try {
          window.speechSynthesis.cancel();
          const phrase = spokenOverride || 'Congrats! Ang swerte mo naman!';
          const utterance = new SpeechSynthesisUtterance(phrase);
          utterance.lang = 'fil-PH';
          utterance.rate = 1.06;
          utterance.pitch = 1.14;
          utterance.volume = Math.min(1, Math.max(0.35, this.sfxVolume));

          const voices = window.speechSynthesis.getVoices();
          const filipinoVoice =
            voices.find((v) => /^(fil|tl)(-|$)/i.test(v.lang)) ||
            voices.find((v) => /filipino|tagalog|blessica|angelo/i.test(v.name)) ||
            voices.find((v) => /^en-ph$/i.test(v.lang)) ||
            voices.find((v) => v.lang.startsWith('en') && /natural|google|samantha/i.test(v.name)) ||
            voices.find((v) => v.lang.startsWith('en'));

          if (filipinoVoice) {
            utterance.voice = filipinoVoice;
            utterance.lang = filipinoVoice.lang;
          }
          window.speechSynthesis.speak(utterance);
        } catch {
          // ignore speech synthesis restrictions
        }
      };

      if (!spokenOverride && this.customCongratsUrl) {
        try {
          const audio = new Audio(this.customCongratsUrl);
          audio.volume = Math.min(1, Math.max(0.25, this.sfxVolume));
          this.activeCongratsAudio = audio;
          audio.play().catch(() => {
            this.activeCongratsAudio = null;
            speakTagalogFallback();
          });
          return;
        } catch {
          this.activeCongratsAudio = null;
          speakTagalogFallback();
          return;
        }
      }

      speakTagalogFallback();
    };

    if (delayMs > 0) {
      this.congratsDelayTimerId = window.setTimeout(runAnnouncement, delayMs);
    } else {
      runAnnouncement();
    }
  }

  public announceWinner(winnerName: string, spokenOverride?: string) {
    if (spokenOverride) {
      this.announceTagalogCongrats(spokenOverride, 380);
      return;
    }
    this.announceTagalogCongrats(undefined, 420);
    void winnerName;
  }

  public announceWelcome(channelName: string, customVoiceUrl?: string) {
    if (this.sfxMuted || typeof window === 'undefined') return;

    const speakFallback = () => {
      if (!('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(`Welcome, ${channelName}!`);
        utterance.rate = 1.02;
        utterance.pitch = 1.08;
        utterance.volume = Math.min(1, Math.max(0.2, this.sfxVolume));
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
        audio.volume = this.sfxVolume;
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

  // ==================== ZOMBIE ATTACK SFX ====================

  public playPeaPop(pitchScale = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(210 * pitchScale, now + 0.065);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 * this.sfxVolume, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playIceChime() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1318.5, 1760].forEach((freq, idx) => {
      const t = now + idx * 0.04;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09 * this.sfxVolume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playFireBlast() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.12);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 * this.sfxVolume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playMelonBoom() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * this.sfxVolume, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playZombieGroan() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const base = 112 + Math.random() * 28;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.78, now + 0.34);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(260, now + 0.34);
    filter.Q.value = 3.5;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 * this.sfxVolume, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playHouseDoorEnter() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Wooden creak + victory brass ping
    const creak = ctx.createOscillator();
    const cg = ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(165, now);
    creak.frequency.linearRampToValueAtTime(235, now + 0.14);
    creak.frequency.linearRampToValueAtTime(145, now + 0.28);
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.1 * this.sfxVolume, now + 0.03);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    creak.connect(cg);
    cg.connect(ctx.destination);
    creak.start(now);
    creak.stop(now + 0.32);

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + 0.16 + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16 * this.sfxVolume, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}

export const audioEngine = new WebAudioEngine();
