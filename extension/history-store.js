const historyKey = 'downloadHistory';
const historyLimit = 30;
const historyFormats = ['mp4', 'mkv', 'mp3', 'm4a', 'wav'];
let historyPending = Promise.resolve();

function changeDownloadHistory(transform) {
  const operation = historyPending.then(async () => {
    const stored = (await chrome.storage.local.get(historyKey))[historyKey];
    const entries = Array.isArray(stored) ? stored : [];
    const updated = transform(entries);
    if (updated.length) {
      await chrome.storage.local.set({[historyKey]: updated.slice(0, historyLimit)});
    } else {
      await chrome.storage.local.remove(historyKey);
    }
  });
  historyPending = operation.catch(() => {});
  return operation;
}

async function recordDownload(request, resultPath) {
  const format = request.ext;
  if (!historyFormats.includes(format) || typeof resultPath !== 'string' ||
      /^[a-z][a-z\d+.-]*:\/\//i.test(resultPath)) return;
  const filename = resultPath.split(/[\\/]/).pop();
  if (!filename || filename === '.' || filename === '..' || filename.includes(':')) return;
  const entry = {filename, format, time: Date.now()};
  await changeDownloadHistory(entries => [entry, ...entries]);
}

function handleHistoryMessage(message, respond) {
  if (message?.type === 'history:clear') {
    changeDownloadHistory(() => []).then(() => respond({ok: true}), () => respond({ok: false}));
    return true;
  }
  if (message?.type === 'history:remove') {
    const {filename, format, time} = message.entry ?? {};
    changeDownloadHistory(entries => {
      const index = entries.findIndex(entry =>
        entry.filename === filename && entry.format === format && entry.time === time);
      return index === -1 ? entries : entries.filter((_, entryIndex) => entryIndex !== index);
    }).then(() => respond({ok: true}), () => respond({ok: false}));
    return true;
  }
  return false;
}
