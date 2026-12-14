(() => {
  const storageKey = 'downloadHistory';
  const storage = globalThis.chrome?.storage;
  const toggle = document.querySelector('#history-toggle');
  const panel = document.querySelector('#history-panel');
  const heading = document.createElement('div');
  const title = document.createElement('h2');
  const clear = document.createElement('button');
  const list = document.createElement('ul');
  const status = document.createElement('div');
  const translations = {
    tr: {
      title: 'İndirme geçmişi',
      clear: 'Tümünü temizle',
      remove: filename => filename + ' kaydını sil',
      empty: 'Henüz indirme yok.',
      unavailable: 'Geçmiş için depolama erişimi gerekli. chrome://extensions sayfasından Vidluma’yı yenileyin.',
      loadError: 'İndirme geçmişi okunamadı.',
      changeError: 'İndirme geçmişi güncellenemedi.'
    },
    en: {
      title: 'Download history',
      clear: 'Clear all',
      remove: filename => 'Remove ' + filename + ' from history',
      empty: 'No downloads yet.',
      unavailable: 'Storage access is unavailable. Reload Vidluma at chrome://extensions.',
      loadError: 'Could not load download history.',
      changeError: 'Could not update download history.'
    }
  };

  let entries = [];
  let changing = false;
  let readVersion = 0;
  let error = '';
  let labels, dateFormat;

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(svgNamespace, 'svg');
  const clock = document.createElementNS(svgNamespace, 'path');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  clock.setAttribute('d', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2');
  icon.append(clock);
  toggle.append(icon);

  heading.className = 'history-heading';
  title.id = 'history-title';
  clear.type = 'button';
  clear.className = 'history-action history-clear';
  list.className = 'history-list';
  status.className = 'history-status';
  status.setAttribute('role', 'status');
  heading.append(title, clear);
  panel.append(heading, list, status);

  function render() {
    const buttons = [...list.querySelectorAll('button')];
    const focusedIndex = buttons.indexOf(document.activeElement);
    const focusedEntry = buttons[focusedIndex]?.dataset.entry;
    const clearFocused = document.activeElement === clear;
    list.replaceChildren(...entries.map(entry => {
      const row = document.createElement('li');
      const detail = document.createElement('div');
      detail.className = 'history-entry';
      const name = document.createElement('span');
      name.className = 'history-name';
      name.textContent = name.title = entry.filename;
      const meta = document.createElement('span');
      meta.className = 'history-meta';
      const date = document.createElement('time');
      date.dateTime = new Date(entry.time).toISOString();
      date.textContent = dateFormat.format(entry.time);
      meta.append(entry.format.toUpperCase() + ' · ', date);
      detail.append(name, meta);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'history-action history-remove';
      remove.textContent = '×';
      remove.title = labels.remove(entry.filename);
      remove.setAttribute('aria-label', remove.title);
      remove.dataset.entry = JSON.stringify([entry.filename, entry.format, entry.time]);
      remove.addEventListener('click', () => mutate({type: 'history:remove', entry}));
      row.append(detail, remove);
      return row;
    }));
    list.hidden = clear.hidden = !entries.length;
    status.hidden = !error && entries.length > 0;
    status.classList.toggle('error', Boolean(error));
    status.textContent = error ? labels[error] : entries.length ? '' : labels.empty;

    if (focusedIndex >= 0) {
      const updated = [...list.querySelectorAll('button')];
      const replacement = updated.find(button => button.dataset.entry === focusedEntry)
        || updated[Math.min(focusedIndex, updated.length - 1)] || toggle;
      replacement.focus();
    } else if (clearFocused && clear.hidden) {
      toggle.focus();
    }
  }

  function localize() {
    const language = document.documentElement.lang.toLowerCase().startsWith('en') ? 'en' : 'tr';
    labels = translations[language];
    dateFormat = new Intl.DateTimeFormat(language, {dateStyle: 'medium', timeStyle: 'short'});
    toggle.title = labels.title;
    toggle.setAttribute('aria-label', labels.title);
    title.textContent = labels.title;
    clear.textContent = labels.clear;
    if (!panel.hidden) render();
  }

  async function refresh() {
    const version = ++readVersion;
    if (!storage?.local?.get) {
      error = 'unavailable';
      render();
      return;
    }
    try {
      const stored = (await storage.local.get(storageKey))[storageKey];
      if (version !== readVersion || panel.hidden) return;
      entries = Array.isArray(stored) ? stored.filter(entry =>
        typeof entry?.filename === 'string' && typeof entry.format === 'string' &&
        Number.isFinite(entry.time) && Math.abs(entry.time) <= 8.64e15) : [];
      if (error === 'loadError') error = '';
    } catch {
      if (version !== readVersion || panel.hidden) return;
      error = 'loadError';
    }
    render();
  }

  async function mutate(message) {
    if (changing) return;
    changing = true;
    error = '';
    try {
      const result = await chrome.runtime.sendMessage(message);
      if (!result?.ok) throw Error();
      await refresh();
    } catch {
      error = 'changeError';
      if (!panel.hidden) render();
    } finally {
      changing = false;
    }
  }

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      error = '';
      refresh();
    }
  }

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    setOpen(false);
    toggle.focus();
  });
  clear.addEventListener('click', () => mutate({type: 'history:clear'}));
  storage?.onChanged?.addListener?.((changes, area) => {
    if (!panel.hidden && area === 'local' && storageKey in changes) refresh();
  });
  new MutationObserver(localize).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang']
  });
  localize();
  toggle.hidden = false;
})();
