// Plays the live MP3 stream through a volume knob, for iPhone and iPad.
//
// There, pages can't change an <audio> element's volume, and Web Audio can't reach
// inside one that's playing a live stream (WebKit bug 180696). So this fetches and
// decodes the stream itself and lines the sound up piece by piece.
export class KnobPlayer {
  constructor() {
    this.ctx = null;
    this.gain = null;
    this.volume = 1;
    this.session = null;
  }

  // Must be called from a finished tap, or the phone keeps it silent
  wake() {
    if (!this.ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // ignore the silent switch
      this.ctx = new AudioContext({ sampleRate: 44100 }); // butt's rate, so pieces join exactly
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.volume;
      this.gain.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  setVolume(v) {
    this.volume = v;
    this.gain?.gain.setTargetAtTime(v, this.ctx.currentTime, 0.015); // no crackle while dragging
  }

  stop() {
    const s = this.session;
    if (!s) return;
    this.session = null;
    clearTimeout(s.endTimer);
    s.abort.abort();
    s.out.disconnect();
    s.decoder?.free();
  }

  // onPlaying: sound has started. onDrop: the stream ended. onFail: this can't play it.
  async play(url, { onPlaying, onDrop, onFail }) {
    this.stop();
    const { ctx } = this;
    const s = { abort: new AbortController(), out: ctx.createGain(), decoder: null, endTimer: 0 };
    this.session = s;
    s.out.connect(this.gain);
    const current = () => this.session === s;
    let next = 0; // when the next piece should start, on ctx's clock
    let started = false;

    const announce = () => {
      if (started || !next || !current() || ctx.state !== 'running') return;
      started = true;
      onPlaying();
    };

    try {
      const { MPEGDecoder } = await import('mpg123-decoder');
      const decoder = new MPEGDecoder({ enableGapless: false });
      await decoder.ready;
      if (!current()) return decoder.free();
      s.decoder = decoder;

      const res = await fetch(url, { signal: s.abort.signal });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { offline: true });
      if (!/audio\/mpeg/.test(res.headers.get('content-type'))) throw new Error('Not MP3');
      ctx.addEventListener('statechange', announce);

      const reader = res.body.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (!current()) return;
        if (done) break;
        const { channelData, samplesDecoded, sampleRate } = decoder.decode(value);
        if (!samplesDecoded) continue;
        const buffer = ctx.createBuffer(channelData.length, samplesDecoded, sampleRate);
        channelData.forEach((data, i) => buffer.copyToChannel(data.subarray(0, samplesDecoded), i));
        // Start, or restart after running dry, a moment ahead of now
        if (next < ctx.currentTime) next = Math.ceil((ctx.currentTime + 0.2) * sampleRate) / sampleRate;
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(s.out);
        node.start(next);
        next += samplesDecoded / sampleRate;
        announce();
      }
      // The broadcast stopped: play out what's left first
      s.endTimer = setTimeout(() => { if (current()) { this.stop(); onDrop(); } }, Math.max(0, next - ctx.currentTime) * 1000);
    } catch (e) {
      if (!current()) return;
      this.stop();
      if (started || e.offline || e.name === 'TypeError') onDrop(); // connection trouble: try again
      else { console.error('Knob player:', e); onFail(); }
    } finally {
      ctx.removeEventListener('statechange', announce);
    }
  }
}
