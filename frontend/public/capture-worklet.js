// Collects the guest's sound into pieces of 2048 samples and hands them to the page.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.left = new Float32Array(2048);
    this.right = new Float32Array(2048);
    this.n = 0;
  }

  process([input]) {
    const l = input[0];
    if (!l) return true;
    const r = input[1] || l;
    this.left.set(l, this.n);
    this.right.set(r, this.n);
    this.n += l.length;
    if (this.n === 2048) {
      this.port.postMessage([this.left, this.right]);
      this.n = 0;
    }
    return true;
  }
}
registerProcessor('capture', Capture);
