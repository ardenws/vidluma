let state = {busy:false};

function status(text, title, color) {
  chrome.action.setBadgeBackgroundColor({color});
  chrome.action.setBadgeText({text});
  chrome.action.setTitle({title});
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === 'download' && !state.busy) {
    const {id, mode, quality, name, ext, folder} = message;
    download({id, mode, quality, name, ext, folder});
  }
  respond(state);
});

async function download(request) {
  state = {busy:true, id:request.id, info:request.folder === 'pick' ? 'Klasör seçimi bekleniyor…' : 'İndirme başlatılıyor…'};
  try {
    status('↓', 'İndiriliyor…', '#2457c6');
    const result = await new Promise((resolve, reject) => {
      const port = chrome.runtime.connectNative('local.utube');
      port.onDisconnect.addListener(() => {
        reject(Error(chrome.runtime.lastError?.message || 'Bağlantı kesildi.'));
      });
      port.onMessage.addListener(message => {
        if (Number.isFinite(message.progress)) {
          state.progress = message.progress;
          state.info = message.info;
          status(message.progress + '%', message.info, '#6245bb');
          return;
        }
        resolve(message);
        port.disconnect();
      });
      port.postMessage(request);
    });
    if (result.error) throw Error(result.error);
    if (result.cancelled) {
      state.info = 'Klasör seçimi iptal edildi.';
      status('', 'Vidluma', '#6245bb');
      return;
    }
    state.info = 'Kaydedildi · ' + result.path.split(/[\\/]/).pop();
    status('✓', state.info, '#087853');
  } catch (e) {
    state.error = e.message;
    status('!', e.message, '#b42318');
  } finally {
    state.busy = false;
  }
}
