const SETTINGS_KEY = 'ai-vm-settings-v1';
const FS_KEY = 'ai-vm-fs-v1';

const elements = {
  badge: document.getElementById('endpoint-badge'),
  connectionStatus: document.getElementById('connection-status'),
  apiKey: document.getElementById('api-key'),
  baseUrl: document.getElementById('base-url'),
  model: document.getElementById('model'),
  testEndpoint: document.getElementById('test-endpoint'),
  clearKey: document.getElementById('clear-key'),
  vmForm: document.getElementById('vm-form'),
  vmInput: document.getElementById('vm-input'),
  aiForm: document.getElementById('ai-form'),
  aiInput: document.getElementById('ai-input'),
  log: document.getElementById('log'),
  exportLog: document.getElementById('export-log'),
  clearLog: document.getElementById('clear-log')
};

const state = {
  lines: [],
  settings: { key: '', baseUrl: '', model: '' },
  calls: 0
};

function initialFs() {
  return {
    'readme.txt': 'Welcome to AI VM. Type help for commands.',
    'notes.txt': 'This filesystem is stored in your browser.'
  };
}

function loadFs() {
  try {
    return JSON.parse(localStorage.getItem(FS_KEY) || 'null') || initialFs();
  } catch {
    return initialFs();
  }
}

let fs = loadFs();

function saveFs() {
  try {
    localStorage.setItem(FS_KEY, JSON.stringify(fs));
  } catch {}
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (saved) state.settings = { ...state.settings, ...saved };
  } catch {}
  elements.apiKey.value = state.settings.key;
  elements.baseUrl.value = state.settings.baseUrl;
  elements.model.value = state.settings.model;
  updateBadge();
}

function saveSettings() {
  state.settings.key = elements.apiKey.value.trim();
  state.settings.baseUrl = elements.baseUrl.value.trim();
  state.settings.model = elements.model.value.trim();
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  } catch {}
  updateBadge();
}

function hasEndpoint() {
  const { key, baseUrl, model } = state.settings;
  return Boolean(key && baseUrl && model);
}

function updateBadge() {
  elements.badge.textContent = hasEndpoint() ? `Primary · Calls ${state.calls}` : 'Not configured';
}

function addLine(speaker, text) {
  String(text).split('\n').forEach(part => state.lines.push({ speaker, text: part }));
}

function renderLog() {
  elements.log.textContent = state.lines.map((line, index) => `${index + 1}. ${line.speaker}: ${line.text}`).join('\n');
  elements.log.scrollTop = elements.log.scrollHeight;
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

async function requestCompletion(messages, onToken, options = {}) {
  const { stream = true, maxTokens = null } = options;
  if (!hasEndpoint()) throw new Error('Endpoint is not configured.');
  state.calls += 1;
  updateBadge();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${state.settings.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${state.settings.key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: state.settings.model,
        messages,
        stream,
        ...(maxTokens ? { max_tokens: maxTokens } : {})
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`HTTP ${response.status}${detail ? ` ${detail.slice(0, 160)}` : ''}`);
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
  } finally {
    clearTimeout(timeout);
  }
}

function runCommand(input) {
  const value = input.trim();
  if (!value) return;
  addLine('You', value);
  const [command, ...rest] = value.split(/\s+/);
  const name = rest.join(' ');
  switch (command.toLowerCase()) {
    case 'help':
      addLine('VM', 'Commands: help, ls, cat <file>, echo <text> > <file>, rm <file>, reset-fs, clear, whoami, date');
      break;
    case 'ls':
      addLine('VM', Object.keys(fs).join('\n') || '(empty)');
      break;
    case 'cat':
      if (!name) addLine('VM', 'Usage: cat <file>');
      else if (fs[name] === undefined) addLine('VM', `No such file: ${name}`);
      else addLine('VM', fs[name]);
      break;
    case 'echo': {
      const match = value.match(/^echo\s+(.*?)\s*>\s*(\S+)$/i);
      if (!match) addLine('VM', 'Usage: echo <text> > <file>');
      else {
        fs[match[2]] = match[1];
        saveFs();
        addLine('VM', `Wrote ${match[2]}`);
      }
      break;
    }
    case 'rm':
      if (!name) addLine('VM', 'Usage: rm <file>');
      else if (!(name in fs)) addLine('VM', `No such file: ${name}`);
      else {
        delete fs[name];
        saveFs();
        addLine('VM', `Removed ${name}`);
      }
      break;
    case 'reset-fs':
      fs = initialFs();
      saveFs();
      addLine('VM', 'Filesystem reset.');
      break;
    case 'clear':
      state.lines = [];
      break;
    case 'whoami':
      addLine('VM', 'ai-vm-user');
      break;
    case 'date':
      addLine('VM', new Date().toString());
      break;
    default:
      addLine('VM', `Unknown command: ${command}. Type help.`);
  }
  renderLog();
}

async function testConnection() {
  saveSettings();
  if (!hasEndpoint()) {
    elements.connectionStatus.textContent = 'Endpoint needs an API key, base URL, and model.';
    return;
  }
  elements.connectionStatus.textContent = 'Testing endpoint...';
  try {
    await requestCompletion([{ role: 'user', content: 'Test' }], () => {}, { stream: false, maxTokens: 1 });
    elements.connectionStatus.textContent = 'Endpoint answered.';
  } catch (error) {
    elements.connectionStatus.textContent = `Test failed: ${error.message}`;
  } finally {
    updateBadge();
  }
}

elements.vmForm.addEventListener('submit', event => {
  event.preventDefault();
  const value = elements.vmInput.value;
  elements.vmInput.value = '';
  runCommand(value);
});

elements.aiForm.addEventListener('submit', async event => {
  event.preventDefault();
  const text = elements.aiInput.value.trim();
  if (!text) return;
  if (!hasEndpoint()) {
    elements.connectionStatus.textContent = 'Add an API key, base URL, and model before AI chat.';
    return;
  }
  elements.aiInput.value = '';
  addLine('You', text);
  const messages = state.lines.slice(-18).map(line => ({
    role: line.speaker === 'AI' ? 'assistant' : 'user',
    content: line.text
  }));
  const aiLine = { speaker: 'AI', text: '' };
  state.lines.push(aiLine);
  renderLog();
  try {
    await requestCompletion(messages, token => {
      aiLine.text += token;
      renderLog();
    });
    if (!aiLine.text) {
      state.lines = state.lines.filter(line => line !== aiLine);
      elements.connectionStatus.textContent = 'Endpoint returned an empty response.';
    } else {
      elements.connectionStatus.textContent = 'AI answered.';
    }
  } catch (error) {
    if (!aiLine.text) state.lines = state.lines.filter(line => line !== aiLine);
    elements.connectionStatus.textContent = error.message;
  } finally {
    renderLog();
    updateBadge();
  }
});

elements.testEndpoint.addEventListener('click', testConnection);
elements.clearKey.addEventListener('click', () => {
  state.settings.key = '';
  elements.apiKey.value = '';
  saveSettings();
  elements.connectionStatus.textContent = 'API key cleared.';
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
  link.download = 'ai-vm-log.txt';
  link.click();
  URL.revokeObjectURL(url);
});

elements.clearLog.addEventListener('click', () => {
  state.lines = [];
  renderLog();
  elements.connectionStatus.textContent = 'Log cleared. Numbering reset.';
});

[elements.apiKey, elements.baseUrl, elements.model].forEach(element => element.addEventListener('input', saveSettings));

loadSettings();
renderLog();
