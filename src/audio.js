// Original, synthesized 116 BPM pentatonic score. No external music requests.
export class JourneyAudio {
  constructor(button) {
    this.button = button;
    this.enabled = localStorage.getItem('journey_sound') !== 'off';
    this.scene = 'start-screen';
    this.step = 0;
    this.updateButton();
    button.addEventListener('click', () => {
      this.enabled = !this.enabled;
      localStorage.setItem('journey_sound', this.enabled ? 'on' : 'off');
      this.unlock();
      this.sync();
    });
    document.addEventListener('pointerdown', event => {
      if (!button.contains(event.target) && this.enabled) this.unlock();
    }, { passive: true });
    document.addEventListener('visibilitychange', () => this.sync());
    window.addEventListener('journey-screen', event => {
      this.scene = event.detail;
      this.sync();
    });
  }

  updateButton() {
    this.button.setAttribute('aria-pressed', String(this.enabled));
    this.button.setAttribute('aria-label', this.enabled ? '关闭音乐和音效' : '开启音乐和音效');
    this.button.textContent = this.enabled ? '♫' : '♪';
  }

  unlock() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -15;
      compressor.ratio.value = 5;
      this.master = this.ctx.createGain();
      this.master.gain.value = .52;
      this.master.connect(compressor).connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = .6;
      this.music.connect(this.master);
      this.effects = this.ctx.createGain();
      this.effects.gain.value = .7;
      this.effects.connect(this.master);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * .15, this.ctx.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (this.enabled && this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    this.sync();
  }

  sync() {
    this.updateButton();
    if (!this.ctx) return;
    const active = this.enabled && !document.hidden && this.scene !== 'pause-screen';
    this.master.gain.setTargetAtTime(active ? .52 : 0, this.ctx.currentTime, .025);
    if (active && !this.scheduler) {
      this.next = this.ctx.currentTime + .05;
      this.scheduler = setInterval(() => this.schedule(), 25);
      this.schedule();
    } else if (!active && this.scheduler) {
      clearInterval(this.scheduler);
      this.scheduler = null;
    }
    if (document.hidden) this.ctx.suspend().catch(() => {});
    else if (active && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  note(freq, time, duration, gain, type = 'sine', output = this.music, endFreq) {
    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, time);
    if (endFreq) oscillator.frequency.exponentialRampToValueAtTime(endFreq, time + duration);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(gain, time + .004);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    oscillator.connect(envelope).connect(output);
    oscillator.start(time);
    oscillator.stop(time + duration + .01);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }

  hat(time, gain, snare = false) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = snare ? 1500 : 7500;
    const envelope = this.ctx.createGain();
    envelope.gain.setValueAtTime(gain, time);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + (snare ? .10 : .035));
    source.connect(filter).connect(envelope).connect(this.music);
    source.start(time);
    source.stop(time + .12);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
  }

  schedule() {
    if (!this.enabled || document.hidden) return;
    const beat = 60 / 116;
    const melody = [74, null, 77, 81, null, 77, 74, null, 72, null, 69, 72, 74, null, 69, null,
      74, 77, null, 81, 84, null, 81, 77, 79, null, 77, 74, 72, 69, 72, null];
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + .02;
    while (this.next < this.ctx.currentTime + .12) {
      const i = this.step % 32;
      const time = this.next;
      const battle = !this.scene;
      const gain = battle ? 1 : .65;
      if (i % 4 === 0) this.note(130, time, .17, .32 * gain, 'sine', this.music, 42);
      if (i % 8 === 4) {
        this.hat(time, .075 * gain, true);
        this.note(190, time, .1, .10 * gain, 'triangle', this.music, 90);
      }
      if (i % 2 === 0) this.hat(time, .022 * gain);
      if (i % 4 === 2 && battle) this.hat(time + .012, .012);
      if (i % 4 === 0 || i % 8 === 7) {
        const bass = i < 16 ? 146.83 : 130.81;
        this.note(bass / 2, time, .21, .17 * gain, 'triangle');
      }
      if (melody[i] !== null) {
        const hz = 440 * 2 ** ((melody[i] - 69) / 12);
        // Bright plucked string and a quiet dotted echo.
        this.note(hz, time, .24, .045, 'triangle');
        this.note(hz * 2, time, .065, .012);
        this.note(hz, time + beat * .75, .19, .014, 'sine');
      }
      if (i === 0) {
        [293.66, 440, 587.33].forEach((hz, j) => this.note(hz, time + j * .012, 1.0, .016));
      }
      this.step++;
      this.next += beat / 4;
    }
  }

  attack(type) {
    const sounds = {
      square: { freq: 1174.66, endFreq: 587.33, type: 'triangle', duration: .09 },
      triangle: { freq: 196, endFreq: 65.4, type: 'triangle', duration: .12 },
      circle: { freq: 440, endFreq: 880, type: 'sine', duration: .14 },
      hexagon: { freq: 698.46, endFreq: 1396.9, type: 'sine', duration: .19 },
      black: { freq: 146.83, endFreq: 48, type: 'triangle', duration: .22 },
      purple: { freq: 1046.5, endFreq: 880, type: 'sine', duration: .28 },
    };
    this.tone({ ...(sounds[type] || sounds.square), gain: .065 });
    if (type === 'purple') this.tone({ freq: 1396.9, gain: .025, duration: .25, delay: .04 });
  }

  tone({ type = 'sine', freq = 440, endFreq, gain = .08, duration = .12, delay = 0 }) {
    if (!this.enabled || document.hidden || this.scene === 'pause-screen') return;
    this.unlock();
    this.note(freq, this.ctx.currentTime + delay, duration, Math.min(gain, .13), type, this.effects, endFreq);
  }
}
