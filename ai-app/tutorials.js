class TutorialStore {
  constructor() {
    this.key = 'local-byok-tutorials-v1';
    this.cards = this.load();
  }

  load() {
    try {
      return JSON.parse(localStorage.getItem(this.key) || '[]');
    } catch {
      return [];
    }
  }

  save() {
    localStorage.setItem(this.key, JSON.stringify(this.cards));
  }

  list() {
    return this.cards;
  }

  add(card) {
    const item = {
      id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`,
      title: card.title,
      tags: card.tags || [],
      steps: card.steps || []
    };
    this.cards.push(item);
    this.save();
    return item;
  }

  update(id, card) {
    const index = this.cards.findIndex(item => item.id === id);
    if (index === -1) return null;
    this.cards[index] = { ...this.cards[index], ...card };
    this.save();
    return this.cards[index];
  }

  remove(id) {
    this.cards = this.cards.filter(item => item.id !== id);
    this.save();
  }

  lookup(query) {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return null;
    return this.cards.find(card =>
      card.title.toLowerCase().includes(normalized) ||
      card.tags.some(tag => tag.toLowerCase().includes(normalized)) ||
      card.steps.some(step => step.toLowerCase().includes(normalized))
    ) || null;
  }

  exportTxt() {
    return this.cards.map(card => {
      const steps = card.steps.map((step, index) => `${index + 1}. ${step}`).join('\n');
      return `# ${card.title}\nTags: ${card.tags.join(', ')}\n${steps}`;
    }).join('\n\n');
  }

  importTxt(text) {
    let imported = 0;
    const blocks = text.split(/\n\s*\n/);
    blocks.forEach(block => {
      const lines = block.split('\n').map(line => line.trim()).filter(Boolean);
      if (!lines.length) return;
      const title = lines[0].replace(/^#\s*/, '');
      const tagsLine = lines.find(line => line.startsWith('Tags:'));
      const tags = tagsLine ? tagsLine.slice(5).split(',').map(tag => tag.trim()).filter(Boolean) : [];
      const steps = lines.filter(line => /^\d+\.\s+/.test(line)).map(line => line.replace(/^\d+\.\s+/, ''));
      if (title && steps.length) {
        this.add({ title, tags, steps });
        imported += 1;
      }
    });
    return imported;
  }
}
