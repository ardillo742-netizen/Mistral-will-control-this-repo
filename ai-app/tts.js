class TTSController {
  constructor() {
    this.muted = false;
    this.rate = 1;
    this.voice = null;
    this.buffer = '';
    this.pending = 0;
    this.onSpeakStart = null;
    this.onSpeakEnd = null;
  }

  available() {
    return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  }

  unlock() {
    if (!this.available()) return;
    const utterance = new SpeechSynthesisUtterance(' ');
    utterance.volume = 0;
    window.speechSynthesis.speak(utterance);
  }

  voices() {
    return this.available() ? window.speechSynthesis.getVoices() : [];
  }

  setVoice(voice) {
    this.voice = voice;
  }

  setRate(rate) {
    this.rate = rate;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.cancel();
  }

  sanitize(text) {
    return text
      .replace(/^\s*\d+\.\s*[^:]+:\s*/, '')
      .split('\n')
      .filter(line => !/^(score|hash|key|token|shell|flag)\b/i.test(line.trim()))
      .join(' ')
      .trim();
  }

  queueToken(token) {
    if (this.muted) return;
    this.buffer += token;
    const parts = this.buffer.split(/(?<=[.!?])\s+/);
    this.buffer = parts.pop() || '';
    parts.forEach(part => this.speak(part));
  }

  flush() {
    if (this.buffer.trim()) {
      this.speak(this.buffer);
      this.buffer = '';
    }
  }

  speak(text) {
    const clean = this.sanitize(text);
    if (!clean || this.muted || !this.available()) return;
    const utterance = new SpeechSynthesisUtterance(clean);
    if (this.voice) utterance.voice = this.voice;
    utterance.rate = this.rate;
    this.pending += 1;
    utterance.onstart = () => {
      if (this.pending === 1 && this.onSpeakStart) this.onSpeakStart();
    };
    const finished = () => {
      this.pending = Math.max(0, this.pending - 1);
      if (this.pending === 0 && this.onSpeakEnd) this.onSpeakEnd();
    };
    utterance.onend = finished;
    utterance.onerror = finished;
    window.speechSynthesis.speak(utterance);
  }

  cancel() {
    if (this.available()) window.speechSynthesis.cancel();
    this.buffer = '';
    this.pending = 0;
    if (this.onSpeakEnd) this.onSpeakEnd();
  }
}
