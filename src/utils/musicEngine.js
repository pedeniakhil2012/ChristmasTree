// Web Audio API Christmas Music & Santa Song Synthesizer
// Plays festive melodies without external audio dependencies.

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
};

const SONGS = {
  jingle: {
    name: 'Jingle Bells (Festive Chimes)',
    tempoMs: 280,
    notes: [
      ['E4', 1], ['E4', 1], ['E4', 2],
      ['E4', 1], ['E4', 1], ['E4', 2],
      ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4],
      ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5],
      ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5],
      ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
    ],
  },
  santa: {
    name: 'We Wish You a Merry Christmas (Santa Song)',
    tempoMs: 320,
    notes: [
      ['D4', 1], ['G4', 1], ['G4', 0.5], ['A4', 0.5], ['G4', 0.5], ['F4', 0.5],
      ['E4', 1], ['E4', 1], ['E4', 1],
      ['A4', 1], ['A4', 0.5], ['B4', 0.5], ['A4', 0.5], ['G4', 0.5],
      ['F4', 1], ['D4', 1], ['D4', 1],
      ['B4', 1], ['B4', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 0.5],
      ['G4', 1], ['E4', 1], ['D4', 0.5], ['D4', 0.5],
      ['E4', 1], ['A4', 1], ['F4', 1], ['G4', 3],
    ],
  },
};

class ChristmasMusicEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.songKey = 'jingle';
    this.timer = null;
    this.stepIndex = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, durationSec) {
    if (!this.ctx || !freq) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const bell = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec * 0.95);

    osc.connect(gain);
    bell.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    bell.start(now);
    osc.stop(now + durationSec);
    bell.stop(now + durationSec);
  }

  scheduleNext() {
    if (!this.isPlaying) return;
    const song = SONGS[this.songKey] || SONGS.jingle;
    const [note, beats] = song.notes[this.stepIndex % song.notes.length];
    const durationMs = beats * song.tempoMs;

    this.playTone(NOTE_FREQ[note], durationMs / 1000);
    this.stepIndex = (this.stepIndex + 1) % song.notes.length;

    this.timer = setTimeout(() => this.scheduleNext(), durationMs);
  }

  start(songKey = this.songKey) {
    this.ensureContext();
    this.stop();
    this.songKey = songKey;
    this.isPlaying = true;
    this.stepIndex = 0;
    this.scheduleNext();
  }

  resumeIfNeeded() {
    if (this.isPlaying && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    } else if (this.isPlaying && !this.ctx) {
      this.start(this.songKey);
    }
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  toggle(songKey) {
    if (this.isPlaying && (!songKey || songKey === this.songKey)) {
      this.stop();
      return false;
    }
    this.start(songKey || this.songKey);
    return true;
  }

  getSongs() {
    return Object.entries(SONGS).map(([key, val]) => ({ key, name: val.name }));
  }
}

export const musicEngine = new ChristmasMusicEngine();
