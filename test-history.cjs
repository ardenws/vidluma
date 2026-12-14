const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');

const storeScript = readFileSync(join(__dirname, 'extension', 'history-store.js'), 'utf8');
const key = 'downloadHistory';
const request = {
  id: 'reel/private-video-id',
  name: 'Requested name',
  folder: 'example\\folder',
  ext: 'mp4'
};

function setup() {
  const data = {keep: 'value'};
  let failWrite = false;
  const context = vm.createContext({
    chrome: {storage: {local: {
      async get(name) { return {[name]: structuredClone(data[name])}; },
      async set(updated) {
        if (failWrite) throw Error('Storage write failed');
        Object.assign(data, structuredClone(updated));
      },
      async remove(name) { delete data[name]; }
    }}}
  });
  vm.runInContext(storeScript, context);
  return {
    data,
    record: context.recordDownload,
    handle: context.handleHistoryMessage,
    failWrites(value) { failWrite = value; },
    send(message) {
      return new Promise(resolve => assert.equal(context.handleHistoryMessage(message, resolve), true));
    }
  };
}

test('records only the saved filename, format and completion time', async () => {
  const history = setup();
  const before = Date.now();
  await history.record(request, 'example\\folder\\Actual name (2).mp4');
  await history.record({...request, ext: 'mp3'}, 'example/folder/Audio.mp3');
  const after = Date.now();
  assert.deepEqual(history.data[key].map(({filename, format}) => [filename, format]), [
    ['Audio.mp3', 'mp3'], ['Actual name (2).mp4', 'mp4']
  ]);
  for (const entry of history.data[key]) {
    assert.deepEqual(Object.keys(entry), ['filename', 'format', 'time']);
    assert.ok(entry.time >= before && entry.time <= after);
  }
  await history.record(request, 'https://example.test/private/clip.mp4');
  await history.record(request, null);
  await history.record({...request, ext: 'unknown'}, 'clip.unknown');
  assert.equal(history.data[key].length, 2);
});

test('serializes writes and keeps the most recent 30 entries', async () => {
  const history = setup();
  await Promise.all(Array.from({length: 34}, (_, index) => history.record(request, index + '.mp4')));
  assert.equal(history.data[key].length, 30);
  assert.equal(history.data[key][0].filename, '33.mp4');
  assert.equal(history.data[key].at(-1).filename, '4.mp4');
});

test('removes one matching entry and clears only the history key', async () => {
  const history = setup();
  await history.record(request, 'duplicate.mp4');
  await history.record(request, 'duplicate.mp4');
  const removal = history.send({type: 'history:remove', entry: history.data[key][1]});
  const addition = history.record(request, 'new.mp4');
  assert.equal((await removal).ok, true);
  await addition;
  assert.deepEqual(history.data[key].map(entry => entry.filename), ['new.mp4', 'duplicate.mp4']);
  assert.equal((await history.send({type: 'history:clear'})).ok, true);
  assert.deepEqual(history.data, {keep: 'value'});
  assert.equal(history.handle({type: 'status'}, assert.fail), false);
});

test('continues writing after a failed storage operation', async () => {
  const history = setup();
  history.failWrites(true);
  await assert.rejects(history.record(request, 'failed.mp4'), /Storage write failed/);
  history.failWrites(false);
  await history.record(request, 'success.mp4');
  assert.deepEqual(history.data[key].map(entry => entry.filename), ['success.mp4']);
});

const popupScript = readFileSync(join(__dirname, 'extension', 'history.js'), 'utf8');
function panelWith(storage) {
  function element() {
    return {
      children: [], classList: {toggle() {}}, dataset: {},
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = nodes; },
      querySelectorAll() { return []; },
      setAttribute() {},
      addEventListener(event, handler) { this[event] = handler; }
    };
  }
  const toggle = element(), panel = element();
  toggle.hidden = panel.hidden = true;
  vm.runInNewContext(popupScript, {
    chrome: {storage},
    document: {
      documentElement: {lang: 'tr'}, createElement: element, createElementNS: element,
      querySelector: id => id === '#history-toggle' ? toggle : panel
    },
    MutationObserver: class { observe() {} }
  });
  assert.equal(toggle.hidden, false);
  toggle.click();
  return panel;
}

test('missing storage shows reload guidance without interrupting popup startup', () => {
  const panel = panelWith(undefined);
  assert.match(panel.children[2].textContent, /chrome:\/\/extensions/);
});

test('history opens without change events and refreshes on demand', async () => {
  const panel = panelWith({local: {async get() {
    return {[key]: [{filename:'sample.mp4', format:'mp4', time:1}]};
  }}});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(panel.children[1].children.length, 1);
});

test('local history changes refresh an open panel', async () => {
  let listener;
  let reads = 0;
  panelWith({local: {async get() { reads++; return {}; }},
    onChanged: {addListener(fn) { listener = fn; }}});
  listener({[key]:{}}, 'sync');
  listener({[key]:{}}, 'local');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reads, 2);
});
