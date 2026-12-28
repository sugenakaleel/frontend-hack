/* global AudioWorkletProcessor, sampleRate, registerProcessor */
class MasariCapture extends AudioWorkletProcessor {
  phase = 0;
  sum = 0;
  count = 0;
  chunk = new Int16Array(320);
  used = 0;
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) {
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.chunk[this.used++] = Math.round(Math.max(-1, Math.min(1, this.sum / this.count)) * 32767);
      this.sum = this.count = 0;
      if (this.used === this.chunk.length) {
        this.port.postMessage(this.chunk, [this.chunk.buffer]);
        this.chunk = new Int16Array(320);
        this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor('masari-pcm', MasariCapture);
