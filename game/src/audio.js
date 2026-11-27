// All sound is synthesised with the Web Audio API at run time: no sound files, no
// network, nothing to load. A gobble is a fast falling warble, a jump a rising chirp,
// a pickup a bright pluck, a hit a low thud, and a little banjo-like pluck loop keeps
// time under the run. The audio context is created on the first user gesture.

/** Pentatonic ladder the music plucks walk on (frequencies, Hz). */
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const BASS = [131, 110, 98, 87];

export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, start, duration, type, volume, slideTo) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), ctx.currentTime + start + duration);
    gain.gain.setValueAtTime(0, ctx.currentTime + start);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + duration + 0.05);
  }

  function noise(start, duration, volume) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + start);
  }

  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function pluckNote(step) {
    // A cheerful walk up and down the scale, a bass note every fourth pluck.
    const melody = SCALE[(step * 3 + Math.floor(step / 4)) % SCALE.length];
    tone(melody, 0, 0.22, 'triangle', 0.05);
    if (step % 4 === 0) tone(BASS[(step / 4) % BASS.length], 0, 0.4, 'sine', 0.06);
  }

  return {
    unlock,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopMusic();
      return muted;
    },
    startMusic() {
      if (musicTimer !== null || context === null || muted) return;
      musicStep = 0;
      musicTimer = window.setInterval(() => {
        if (muted) return;
        pluckNote(musicStep);
        musicStep += 1;
      }, 260);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    /** The turkey's gobble: three fast falling warbles. */
    gobble() {
      tone(520, 0, 0.09, 'sawtooth', 0.08, 300);
      tone(480, 0.1, 0.09, 'sawtooth', 0.08, 280);
      tone(560, 0.2, 0.12, 'sawtooth', 0.09, 320);
    },
    jump() {
      tone(300, 0, 0.14, 'square', 0.05, 620);
    },
    dash() {
      noise(0, 0.18, 0.12);
      tone(220, 0, 0.16, 'sawtooth', 0.05, 440);
    },
    pickup() {
      tone(880, 0, 0.1, 'triangle', 0.09);
      tone(1318, 0.07, 0.14, 'triangle', 0.08);
    },
    feather() {
      tone(660, 0, 0.1, 'triangle', 0.09);
      tone(990, 0.07, 0.1, 'triangle', 0.09);
      tone(1320, 0.14, 0.18, 'triangle', 0.09);
    },
    hit() {
      noise(0, 0.22, 0.2);
      tone(160, 0, 0.25, 'sine', 0.16, 60);
    },
    nearMiss() {
      tone(1200, 0, 0.07, 'sine', 0.06, 1500);
    },
    hide() {
      tone(392, 0, 0.12, 'triangle', 0.06);
      tone(330, 0.1, 0.16, 'triangle', 0.06);
    },
    stageUp() {
      tone(523, 0, 0.12, 'triangle', 0.09);
      tone(659, 0.1, 0.12, 'triangle', 0.09);
      tone(784, 0.2, 0.2, 'triangle', 0.1);
    },
    /** The farmer's shout when he is close: a low angry buzz. */
    farmerShout() {
      tone(140, 0, 0.3, 'sawtooth', 0.1, 90);
      tone(110, 0.05, 0.3, 'sawtooth', 0.08, 70);
    },
    caught() {
      tone(392, 0, 0.25, 'sawtooth', 0.1, 370);
      tone(311, 0.25, 0.25, 'sawtooth', 0.1, 294);
      tone(233, 0.5, 0.6, 'sawtooth', 0.11, 175);
      noise(0.1, 0.3, 0.1);
    },
    escaped() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((freq, i) => tone(freq, i * 0.13, 0.22, 'triangle', 0.1));
      tone(131, 0, 0.9, 'sine', 0.07);
    },
  };
}
