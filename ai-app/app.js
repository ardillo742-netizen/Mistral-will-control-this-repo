const STORAGE_KEY = 'local-byok-chat-v1';
const state = {
  lines: [],
  primary: { key: '', baseUrl: '', model: '' },
  fallback: { key: '', baseUrl: '', model: '', enabled: false, reusePrimary: false },
  pinFallback: false,
  activeSlot: 'primary',
  calls: { primary: 0, fallback: 0 },
  sliceCount: 0
};

const elements = {
  badge: document.getElementById('endpoint-badge'),
  connectionStatus: document.getElementById('connection-status'),
  primaryKey: document.getElementById('primary-key'),
  primaryBaseUrl: document.getElementById('primary-base-url'),
  primaryModel: document.getElementById('primary-model'),
  testPrimary: document.getElementById('test-primary'),
  clearPrimary: document.getElementById('clear-primary'),
  fallbackEnabled: document.getElementById('fallback-enabled'),
  fallbackReuse: document.getElementById('fallback-reuse'),
  fallbackKey: document.getElementById('fallback-key'),
  fallbackBaseUrl: document.getElementById('fallback-base-url'),
  fallbackModel: document.getElementById('fallback-model'),
  testFallback: document.getElementById('test-fallback'),
  clearFallback: document.getElementById('clear-fallback'),
  pinFallback: document.getElementById('pin-fallback'),
  cameraStart: document.getElementById('camera-start'),
  cameraStop: document.getElementById('camera-stop'),
  cameraSlice: document.getElementById('camera-slice'),
  cameraStatus: document.getElementById('camera-status'),
  micStatus: document.getElementById('mic-status'),
  ttsMute: document.getElementById('tts-mute'),
  ttsVoice: document.getElementById('tts-voice'),
  ttsRate: document.getElementById('tts-rate'),
  tutorialList: document.getElementById('tutorial-list'),
  tutorialForm: document.getElementById('tutorial-form'),
  tutorialTitle: document.getElementById('tutorial-title'),
  tutorialTags: document.getElementById('tutorial-tags'),
  tutorialSteps: document.getElementById('tutorial-steps'),
  tutorialExport: document.getElementById('tutorial-export'),
  tutorialImport: document.getElementById('tutorial-import'),
  tutorialFile: document.getElementById('tutorial-file'),
  tutorialLookup: document.getElementById('tutorial-lookup'),
  log: document.getElementById('log'),
  chatForm: document.getElementById('chat-form'),
  chatInput: document.getElementById('chat-input'),
  exportLog: document.getElementById('export-log'),
  clearLog: document.getElementById('clear-log')
};

const tts = new TTSController();
const tutorialStore = new TutorialStore();
const mic = new MicrophoneController({
  onTranscript: transcript => {
    state.lines.push({ speaker: 'You', text: transcript });
    renderLog();
  },
  onStatus: status => {
    elements.micStatus.textContent = `Microphone: ${status}`;
  }
});
const camera = new CameraBuffer({
  onStatus: status => {
    elements.cameraStatus.textContent = `Camera: ${status}`;
  }
});

let currentSlice = null;
let editingTutorialId = null;
let freshTutorial = null;
let lastCorrection = 0;
let firstStart = true;

tts.onSpeakStart = () => mic.pause();
tts.onSpeakEnd = () => {
  setTimeout(() => mic.resume(), 1000);
};

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) {
      state.primary = { ...state.primary, ...saved.primary };
      state.fallback = { ...state.fallback, ...saved.fallback };
      state.pinFallback = Boolean(saved.pinFallback);
    }
  } catch {}
  elements.primaryKey.value = state.primary.key;
  elements.primaryBaseUrl.value = state.primary.baseUrl;
  elements.primaryModel.value = state.primary.model;
  elements.fallbackEnabled.checked = state.fallback.enabled;
  elements.fallbackReuse.checked = state.fallback.reusePrimary;
  elements.fallbackKey.value = state.fallback.key;
  elements.fallbackBaseUrl.value = state.fallback.baseUrl;
  elements.fallbackModel.value = state.fallback.model;
  elements.pinFallback.checked = state.pinFallback;
  updateFallbackKeyState();
  updateBadge();
}

function saveSettings() {
  state.primary.key = elements.primaryKey.value.trim();
  state.primary.baseUrl = elements.primaryBaseUrl.value.trim();
  state.primary.model = elements.primaryModel.value.trim();
  state.fallback.enabled = elements.fallbackEnabled.checked;
  state.fallback.reusePrimary = elements.fallbackReuse.checked;
  state.fallback.key = elements.fallbackKey.value.trim();
  state.fallback.baseUrl = elements.fallbackBaseUrl.value.trim();
  state.fallback.model = elements.fallbackModel.value.trim();
  state.pinFallback = elements.pinFallback.checked;
  if (!state.fallback.enabled) state.pinFallback = false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      primary: state.primary,
      fallback: state.fallback,
      pinFallback: state.pinFallback
    }));
  } catch {}
  updateFallbackKeyState();
  updateBadge();
}

function updateFallbackKeyState() {
  const reuse = elements.fallbackReuse.checked;
  elements.fallbackKey.disabled = reuse;
  if (reuse) elements.fallbackKey.value = state.primary.key;
  elements.pinFallback.disabled = !elements.fallbackEnabled.checked;
  if (elements.pinFallback.disabled) elements.pinFallback.checked = false;
  state.pinFallback = elements.pinFallback.checked;
}

function fallbackConfig() {
  return {
    key: state.fallback.reusePrimary ? state.primary.key : state.fallback.key,
    baseUrl: state.fallback.baseUrl,
    model: state.fallback.model
  };
}

function hasEndpoint(config) {
  return Boolean(config.key && config.baseUrl && config.model);
}

function fallbackReady() {
  return state.fallback.enabled && hasEndpoint(fallbackConfig());
}

function updateBadge() {
  const primaryReady = hasEndpoint(state.primary);
  const fallbackIsReady = fallbackReady();
  let label = 'Not configured';
  if (state.pinFallback && fallbackIsReady) label = 'Fallback (pinned)';
  else if (state.activeSlot === 'fallback' && fallbackIsReady) label = 'Fallback';
  else if (primaryReady) label = 'Primary';
  else if (fallbackIsReady) label = 'Fallback';
  elements.badge.textContent = `${label} · P${state.calls.primary} F${state.calls.fallback} S${state.sliceCount}`;
}

function clearKey(slot) {
  if (slot === 'primary') {
    state.primary.key = '';
    elements.primaryKey.value = '';
  } else {
    if (elements.fallbackReuse.checked) {
      elements.fallbackReuse.checked = false;
      state.fallback.reusePrimary = false;
    }
    state.fallback.key = '';
    elements.fallbackKey.value = '';
  }
  saveSettings();
  elements.connectionStatus.textContent = `${slot} key cleared.`;
}

function extractContent(data) {
  if (!data) return '';
  if (typeof data === 'string') return data;
  const choice = data.choices?.[0];
  const content = choice?.delta?.content ?? choice?.message?.content ?? data.content ?? data.text ?? '';
  if (Array.isArray(content)) {
    return content.map(part => typeof part === 'string' ? part : part.text || '').join('');
  }
  return typeof content === 'string' ? content : '';
}

async function readEventStream(body, onToken) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const handleLine = line => {
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') return;
    try {
      const text = extractContent(JSON.parse(data));
      if (text) onToken(text);
    } catch {}
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    lines.forEach(handleLine);
  }
  buffer += decoder.decode();
  buffer.split(/\r?\n/).forEach(handleLine);
}

async function readTextStream(body, onToken) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    if (text) onToken(text);
  }
  const text = decoder.decode();
  if (text) onToken(text);
}

async function requestCompletion(config, slot, messages, onToken, options = {}) {
  const { stream = true, maxTokens = null } = options;
  state.calls[slot] += 1;
  updateBadge();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        stream,
        ...(maxTokens ? { max_tokens: maxTokens } : {})
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      const detail = await response.text();
      const error = new Error(`HTTP ${response.status}${detail ? ` ${detail.slice(0, 160)}` : ''}`);
      error.status = response.status;
      throw error;
    }
    const contentType = response.headers.get('content-type') || '';
    if (stream && response.body && contentType.includes('text/event-stream')) {
      await readEventStream(response.body, onToken);
    } else if (stream && response.body && contentType.includes('text/plain')) {
      await readTextStream(response.body, onToken);
    } else {
      const raw = await response.text();
      let data = null;
      try {
        data = JSON.parse(raw);
      } catch {}
      const text = data ? extractContent(data) : raw;
      if (text) onToken(text);
    }
    return slot;
  } finally {
    clearTimeout(timeout);
  }
}

function shouldFailover(error) {
  return error.name === 'AbortError' || error.name === 'TypeError' || error.status === 429 || error.status >= 500;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function timestampedStrip(slice) {
  const lines = [];
  for (let second = 0; second <= slice.duration; second++) {
    lines.push(`00:${String(second).padStart(2, '0')}.000`);
  }
  return `Video slice timestamps:\n${lines.join('\n')}`;
}

function isVideoPayloadError(error) {
  return error.status === 400 || error.status === 413 || error.status === 415 || /video|payload|tool result/i.test(error.message);
}

async function runChatTurn(messages, onToken, stripMessages) {
  state.calls = { primary: 0, fallback: 0 };
  updateBadge();
  const fallback = fallbackConfig();
  const pinned = state.pinFallback && fallbackReady();
  const slots = pinned ? ['fallback'] : ['primary', 'fallback'];
  let lastError = null;
  let useStrip = false;
  for (const slot of slots) {
    const config = slot === 'primary' ? state.primary : fallback;
    if (!hasEndpoint(config)) {
      if (slot === 'fallback' && !pinned) continue;
      throw new Error(slot === 'primary' ? 'Primary endpoint is not configured.' : 'Fallback endpoint is not configured.');
    }
    let activeMessages = useStrip ? stripMessages : messages;
    let stripTried = useStrip;
    while (true) {
      try {
        const answered = await requestCompletion(config, slot, activeMessages, onToken);
        state.activeSlot = answered;
        updateBadge();
        return answered;
      } catch (error) {
        lastError = error;
        if (!stripTried && currentSlice && isVideoPayloadError(error)) {
          stripTried = true;
          useStrip = true;
          activeMessages = stripMessages;
          continue;
        }
        if (slot === 'primary' && fallbackReady() && (shouldFailover(error) || isVideoPayloadError(error))) {
          state.activeSlot = 'fallback';
          updateBadge();
          break;
        }
        throw error;
      }
    }
  }
  throw lastError || new Error('No endpoint answered.');
}

function renderLog() {
  elements.log.textContent = state.lines.map((line, index) => `${index + 1}. ${line.speaker}: ${line.text}`).join('\n');
  elements.log.scrollTop = elements.log.scrollHeight;
}

function releaseSlice() {
  if (currentSlice?.url) URL.revokeObjectURL(currentSlice.url);
  currentSlice = null;
}

function maybeCorrection(text) {
  if (!freshTutorial || Date.now() - lastCorrection < 10000) return;
  if (!/\b(ignore|skip)\b/i.test(text)) return;
  lastCorrection = Date.now();
  tts.cancel();
  tts.speak(freshTutorial.steps[0]);
  freshTutorial = null;
}

async function testConnection(slot) {
  saveSettings();
  const config = slot === 'primary' ? state.primary : fallbackConfig();
  if (!hasEndpoint(config)) {
    elements.connectionStatus.textContent = `${slot} needs an API key, base URL, and model.`;
    return;
  }
  elements.connectionStatus.textContent = `Testing ${slot}...`;
  try {
    const answered = await requestCompletion(config, slot, [{ role: 'user', content: 'Test' }], () => {}, { stream: false, maxTokens: 1 });
    state.activeSlot = answered;
    elements.connectionStatus.textContent = `${slot} answered.`;
  } catch (error) {
    elements.connectionStatus.textContent = `${slot} test failed: ${error.message}`;
  } finally {
    updateBadge();
  }
}

function renderTutorials() {
  elements.tutorialList.innerHTML = '';
  tutorialStore.list().forEach(card => {
    const row = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = card.title;
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => {
      editingTutorialId = card.id;
      elements.tutorialTitle.value = card.title;
      elements.tutorialTags.value = card.tags.join(', ');
      elements.tutorialSteps.value = card.steps.join('\n');
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => {
      tutorialStore.remove(card.id);
      renderTutorials();
    });
    row.append(title, edit, remove);
    elements.tutorialList.appendChild(row);
  });
}

function populateVoices() {
  const voices = tts.voices();
  elements.ttsVoice.innerHTML = '';
  voices.forEach((voice, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = voice.name;
    elements.ttsVoice.appendChild(option);
  });
  if (voices.length) tts.setVoice(voices[0]);
}

elements.chatForm.addEventListener('submit', async event => {
  event.preventDefault();
  const text = elements.chatInput.value.trim();
  if (!text) return;
  if (firstStart) {
    firstStart = false;
    tts.unlock();
    mic.request();
  }
  if (!hasEndpoint(state.primary) && !(state.pinFallback && fallbackReady())) {
    elements.connectionStatus.textContent = 'Add a primary key, base URL, and model before starting.';
    return;
  }
  elements.chatInput.value = '';
  state.lines.push({ speaker: 'You', text });
  const baseMessages = state.lines.slice(-18).map(line => ({
    role: line.speaker === 'AI' ? 'assistant' : 'user',
    content: line.text
  }));
  let messages = baseMessages;
  let stripMessages = baseMessages;
  if (currentSlice) {
    stripMessages = [...baseMessages, { role: 'user', content: timestampedStrip(currentSlice) }];
    try {
      const dataUrl = await blobToDataUrl(currentSlice.blob);
      messages = [...baseMessages, {
        role: 'tool',
        content: [{ type: 'video', mimeType: currentSlice.mimeType, data: dataUrl }]
      }];
    } catch {
      messages = stripMessages;
    }
  }
  const aiLine = { speaker: 'AI', text: '' };
  state.lines.push(aiLine);
  renderLog();
  try {
    const slot = await runChatTurn(messages, token => {
      aiLine.text += token;
      renderLog();
      tts.queueToken(token);
      maybeCorrection(aiLine.text);
    }, stripMessages);
    tts.flush();
    if (!aiLine.text) {
      state.lines = state.lines.filter(line => line !== aiLine);
      elements.connectionStatus.textContent = 'Endpoint returned an empty response.';
    } else {
      elements.connectionStatus.textContent = `${slot} answered.`;
    }
  } catch (error) {
    tts.cancel();
    if (!aiLine.text) state.lines = state.lines.filter(line => line !== aiLine);
    elements.connectionStatus.textContent = error.message;
  } finally {
    renderLog();
    updateBadge();
    releaseSlice();
  }
});

elements.exportLog.addEventListener('click', () => {
  const text = state.lines.map((line, index) => `${index + 1}. ${line.speaker}: ${line.text}`).join('\n');
  if (!text) {
    elements.connectionStatus.textContent = 'Log is empty.';
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'chat-log.txt';
  link.click();
  URL.revokeObjectURL(url);
});

elements.clearLog.addEventListener('click', () => {
  tts.cancel();
  releaseSlice();
  state.lines = [];
  state.sliceCount = 0;
  renderLog();
  updateBadge();
  elements.connectionStatus.textContent = 'Log cleared. Numbering reset.';
});

elements.testPrimary.addEventListener('click', () => testConnection('primary'));
elements.testFallback.addEventListener('click', () => testConnection('fallback'));
elements.clearPrimary.addEventListener('click', () => clearKey('primary'));
elements.clearFallback.addEventListener('click', () => clearKey('fallback'));

elements.cameraStart.addEventListener('click', () => camera.start());
elements.cameraStop.addEventListener('click', () => {
  camera.stop();
  releaseSlice();
});
elements.cameraSlice.addEventListener('click', async () => {
  try {
    const slice = await camera.captureSlice(3);
    releaseSlice();
    currentSlice = { ...slice, url: URL.createObjectURL(slice.blob) };
    state.sliceCount = camera.sliceCount;
    updateBadge();
    elements.connectionStatus.textContent = `Video slice ready: ${slice.duration}s, ${slice.size} bytes.`;
  } catch (error) {
    elements.connectionStatus.textContent = error.message;
  }
});

elements.ttsMute.addEventListener('change', () => tts.setMuted(elements.ttsMute.checked));
elements.ttsVoice.addEventListener('change', () => {
  const voices = tts.voices();
  tts.setVoice(voices[Number(elements.ttsVoice.value)] || null);
});
elements.ttsRate.addEventListener('input', () => tts.setRate(Number(elements.ttsRate.value)));

elements.tutorialForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = elements.tutorialTitle.value.trim();
  const tags = elements.tutorialTags.value.split(',').map(tag => tag.trim()).filter(Boolean);
  const steps = elements.tutorialSteps.value.split('\n').map(step => step.trim()).filter(Boolean);
  if (!title || !steps.length) {
    elements.connectionStatus.textContent = 'Tutorial needs a title and at least one step.';
    return;
  }
  if (editingTutorialId) tutorialStore.update(editingTutorialId, { title, tags, steps });
  else tutorialStore.add({ title, tags, steps });
  editingTutorialId = null;
  elements.tutorialForm.reset();
  renderTutorials();
  elements.connectionStatus.textContent = 'Tutorial saved.';
});

elements.tutorialExport.addEventListener('click', () => {
  const text = tutorialStore.exportTxt();
  if (!text) {
    elements.connectionStatus.textContent = 'No tutorial cards to export.';
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tutorials.txt';
  link.click();
  URL.revokeObjectURL(url);
});

elements.tutorialImport.addEventListener('click', () => elements.tutorialFile.click());
elements.tutorialFile.addEventListener('change', async () => {
  const file = elements.tutorialFile.files[0];
  if (!file) return;
  const imported = tutorialStore.importTxt(await file.text());
  renderTutorials();
  elements.connectionStatus.textContent = `Imported ${imported} tutorial card(s).`;
  elements.tutorialFile.value = '';
});

elements.tutorialLookup.addEventListener('click', () => {
  const card = tutorialStore.lookup(elements.chatInput.value);
  if (!card) {
    elements.connectionStatus.textContent = 'No matching tutorial card.';
    return;
  }
  freshTutorial = card;
  const text = `Tutorial: ${card.title}\n${card.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}`;
  state.lines.push({ speaker: 'Tool', text });
  renderLog();
  tts.speak(card.steps[0]);
  elements.connectionStatus.textContent = `Tutorial ${card.title} loaded.`;
});

[
  elements.primaryKey,
  elements.primaryBaseUrl,
  elements.primaryModel,
  elements.fallbackKey,
  elements.fallbackBaseUrl,
  elements.fallbackModel
].forEach(element => element.addEventListener('input', saveSettings));

[
  elements.fallbackEnabled,
  elements.fallbackReuse,
  elements.pinFallback
].forEach(element => element.addEventListener('change', saveSettings));

loadSettings();
renderLog();
renderTutorials();
if (tts.available()) {
  populateVoices();
  window.speechSynthesis.onvoiceschanged = populateVoices;
}
