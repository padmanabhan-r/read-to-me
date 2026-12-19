// Turns microphone audio into what the speech service expects: 16 kHz mono,
// 16-bit samples, sent in 50 ms chunks. The browser records at its own rate
// (often 44.1 or 48 kHz), so samples are averaged down to 16 kHz here.

const TARGET_RATE = 16000;
const CHUNK = 800; // 50 ms at 16 kHz

class Pcm16 extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / TARGET_RATE;
    this.progress = 0;
    this.sum = 0;
    this.count = 0;
    this.buffer = new Int16Array(CHUNK);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.sum += channel[i];
      this.count += 1;
      this.progress += 1;
      if (this.progress >= this.step) {
        this.progress -= this.step;
        const s = Math.max(-1, Math.min(1, this.sum / this.count));
        this.buffer[this.filled++] = s < 0 ? s * 0x8000 : s * 0x7fff;
        this.sum = 0;
        this.count = 0;
        if (this.filled === CHUNK) {
          this.port.postMessage(this.buffer.buffer, [this.buffer.buffer]);
          this.buffer = new Int16Array(CHUNK);
          this.filled = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor("pcm16", Pcm16);
