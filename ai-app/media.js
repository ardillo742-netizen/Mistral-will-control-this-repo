class MicrophoneController {
  constructor({ onTranscript, onStatus }) {
    this.onTranscript = onTranscript;
    this.onStatus = onStatus;
    this.stream = null;
    this.recognition = null;
    this.listening = false;
    this.paused = false;
  }

  async request() {
    if (this.stream) return true;
    this.onStatus('pending');
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onStatus('unavailable');
      return false;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      this.onStatus('granted');
      this.startRecognition();
      return true;
    } catch {
      this.onStatus('denied');
      return false;
    }
  }

  startRecognition() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      this.onStatus('unavailable');
      return;
    }
    this.recognition = new Recognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.onresult = event => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) transcript += event.results[i][0].transcript;
      }
      if (transcript.trim() && !this.paused) this.onTranscript(transcript.trim());
    };
    this.recognition.onerror = () => this.onStatus('denied');
    this.recognition.onend = () => {
      if (this.listening && !this.paused) this.recognition.start();
    };
    this.listening = true;
    this.recognition.start();
  }

  pause() {
    this.paused = true;
    if (this.recognition) this.recognition.stop();
  }

  resume() {
    this.paused = false;
    if (this.listening && this.recognition) this.recognition.start();
  }

  stop() {
    this.listening = false;
    if (this.recognition) this.recognition.stop();
    if (this.stream) this.stream.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.recognition = null;
    this.onStatus('stopped');
  }
}

class CameraBuffer {
  constructor({ onStatus }) {
    this.onStatus = onStatus;
    this.stream = null;
    this.video = null;
    this.recorder = null;
    this.chunks = [];
    this.sliceCount = 0;
  }

  pickMimeType() {
    if (!window.MediaRecorder) return '';
    const types = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4;codecs=avc1',
      'video/mp4'
    ];
    return types.find(type => MediaRecorder.isTypeSupported(type)) || '';
  }

  async start() {
    if (this.stream) return;
    this.onStatus('pending');
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onStatus('unavailable');
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 360, facingMode: 'environment' },
        audio: false
      });
      this.video = document.createElement('video');
      this.video.srcObject = this.stream;
      this.video.muted = true;
      this.video.playsInline = true;
      await this.video.play();
      const mimeType = this.pickMimeType();
      if (mimeType) {
        this.recorder = new MediaRecorder(this.stream, { mimeType, videoBitsPerSecond: 250000 });
        this.recorder.ondataavailable = event => {
          if (!event.data.size) return;
          this.chunks.push(event.data);
          if (this.chunks.length > 8) this.chunks.shift();
        };
        this.recorder.start(1000);
      }
      this.onStatus('recording');
    } catch {
      this.onStatus('denied');
    }
  }

  async captureSlice(duration = 3, crop = null) {
    if (!this.stream || !this.video || !window.MediaRecorder || !canvasCaptureSupported()) {
      throw new Error('Camera capture is not available.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const context = canvas.getContext('2d');
    const canvasStream = canvas.captureStream(6);
    const mimeType = this.pickMimeType();
    const recorder = mimeType
      ? new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond: 250000 })
      : new MediaRecorder(canvasStream);
    const chunks = [];
    recorder.ondataavailable = event => {
      if (event.data.size) chunks.push(event.data);
    };
    const stopped = new Promise(resolve => {
      recorder.onstop = resolve;
    });
    recorder.start(250);
    const started = performance.now();
    await new Promise(resolve => {
      const draw = () => {
        if (performance.now() - started >= duration * 1000) {
          resolve();
          return;
        }
        const sourceX = crop?.x || 0;
        const sourceY = crop?.y || 0;
        const sourceWidth = crop?.width || this.video.videoWidth;
        const sourceHeight = crop?.height || this.video.videoHeight;
        context.drawImage(this.video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
        requestAnimationFrame(draw);
      };
      draw();
    });
    recorder.stop();
    canvasStream.getTracks().forEach(track => track.stop());
    await stopped;
    const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    this.sliceCount += 1;
    return { blob, mimeType: blob.type, duration, size: blob.size };
  }

  async stop() {
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    this.chunks = [];
    if (this.stream) this.stream.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video = null;
    this.recorder = null;
    this.onStatus('stopped');
  }
}

function canvasCaptureSupported() {
  return typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}
