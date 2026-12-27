// Takes sound from the guest's input, turns it into MP3, and sends it to the station.
import { apiBase } from './api';

export class GuestBroadcast {
  constructor() {
    this.ctx = null;
    this.stream = null;
    this.encoder = null;
    this.ws = null;
    this.live = false;
    this.mono = false;
    this.peak = [0, 0];
    this.onLost = () => {}; // the input was unplugged
  }

  static async inputs() {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications');
  }

  // Opens an input. Everything meant for phone calls is off, because it ruins music.
  async open(deviceId) {
    const audio = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: { ideal: 2 },
      ...(deviceId && { deviceId: { exact: deviceId } }),
    };
    const stream = await navigator.mediaDevices.getUserMedia({ audio });
    if (!this.encoder) {
      const { createMp3Encoder } = await import('wasm-media-encoders');
      this.encoder = await createMp3Encoder();
    }
    if (!this.ctx) {
      this.ctx = new AudioContext({ sampleRate: 44100 });
      await this.ctx.audioWorklet.addModule('/capture-worklet.js');
      this.node = new AudioWorkletNode(this.ctx, 'capture', { numberOfOutputs: 0 });
      this.node.port.onmessage = (e) => this.hear(e.data);
    }
    await this.ctx.resume();
    this.input?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = stream;
    this.input = this.ctx.createMediaStreamSource(stream);
    this.input.connect(this.node);
    const track = stream.getAudioTracks()[0];
    track.onended = () => this.onLost();
    return track.getSettings().deviceId;
  }

  hear([left, right]) {
    if (this.mono) {
      for (let i = 0; i < left.length; i++) left[i] = right[i] = (left[i] + right[i]) / 2;
    }
    [left, right].forEach((side, c) => {
      for (let i = 0; i < side.length; i++) this.peak[c] = Math.max(this.peak[c], Math.abs(side[i]));
    });
    if (!this.live) return;
    const mp3 = this.encoder.encode([left, right]);
    if (mp3.length && this.ws.readyState === WebSocket.OPEN) this.ws.send(mp3.slice());
  }

  // Loudest moment on each side since last asked
  takePeak() {
    const p = this.peak;
    this.peak = [0, 0];
    return p;
  }

  // Resolves once on air; rejects with the reason if the station says no
  goLive({ code, dj, title, onListeners, onEnded }) {
    return new Promise((resolve, reject) => {
      const base = new URL(apiBase() || window.location.origin);
      base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(new URL('/api/guest', base));
      this.ws = ws;
      let reason = null;
      ws.onopen = () => ws.send(JSON.stringify({ code, dj, title }));
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.live) {
          this.encoder.configure({ sampleRate: this.ctx.sampleRate, channels: 2, bitrate: 128 });
          this.live = true;
          resolve();
        }
        if ('listeners' in m) onListeners(m.listeners);
        if (m.error || m.ended) reason = m.error || m.ended;
      };
      ws.onclose = () => {
        if (this.ws !== ws) return;
        const wasLive = this.live;
        this.live = false;
        this.ws = null;
        if (wasLive) onEnded(reason);
        else reject(new Error(reason || "Can't reach the station. Check your internet, and ask Joe if it's running."));
      };
    });
  }

  setTitle(title) {
    if (this.live) this.ws.send(JSON.stringify({ title }));
  }

  // How far behind the internet connection is, in seconds of sound
  behind() {
    return this.ws ? this.ws.bufferedAmount / 16000 : 0;
  }

  stop() {
    const { ws } = this;
    this.live = false;
    this.ws = null;
    ws?.close();
  }

  close() {
    this.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
  }
}
