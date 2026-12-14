importScripts('i18n.js', 'history-store.js');

let state = {busy:false};
let language = VidlumaI18n.browserLanguage();
let cancelDownload;

function status(text, title, color) {
  chrome.action.setBadgeBackgroundColor({color});
  chrome.action.setBadgeText({text});
  chrome.action.setTitle({title:VidlumaI18n.message(language, title)});
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (handleHistoryMessage(message, respond)) return true;
  if (message.type === 'download' && !state.busy) {
    const {id, mode, quality, name, ext, folder, language} = message;
    const request = {id, mode, quality, name, ext, folder};
    if (language === 'tr' || language === 'en') request.language = language;
    download(request);
  } else if (message.type === 'cancel' && state.cancellable && !state.cancelling) {
    state.cancelling = true;
    state.info = 'İndirme iptal ediliyor…';
    status('↓', state.info, '#6245bb');
    cancelDownload();
  }
  respond(state);
});

async function download(request) {
  language = request.language || VidlumaI18n.browserLanguage();
  state = {busy:true, cancellable:false, id:request.id, info:request.folder === 'pick' ? 'Klasör seçimi bekleniyor…' : 'İndirme başlatılıyor…'};
  try {
    status('↓', 'İndiriliyor…', '#2457c6');
    const result = await new Promise((resolve, reject) => {
      const port = chrome.runtime.connectNative('local.utube');
      port.onDisconnect.addListener(() => {
        reject(Error(chrome.runtime.lastError?.message || 'Bağlantı kesildi.'));
      });
      port.onMessage.addListener(message => {
        if (message.phase === 'transfer') {
          state.cancellable = true;
          state.info = 'İndirme başlatılıyor…';
          return;
        }
        if (Number.isFinite(message.progress)) {
          if (state.cancelling) return;
          state.cancellable = true;
          state.progress = message.progress;
          state.info = message.info;
          status(message.progress + '%', message.info, '#6245bb');
          return;
        }
        resolve(message);
        port.disconnect();
      });
      cancelDownload = () => {
        try {
          port.postMessage({type:'cancel'});
        } catch (e) {
          reject(e);
          port.disconnect();
        }
      };
      port.postMessage(request);
    });
    if (result.error) throw Error(result.error);
    if (result.cancelled) {
      state.cancelled = true;
      state.info = result.reason === 'download' ? 'İndirme iptal edildi.' : 'Klasör seçimi iptal edildi.';
      status('', 'Vidluma', '#6245bb');
      return;
    }
    state.info = 'Kaydedildi · ' + result.path.split(/[\\/]/).pop();
    status('✓', state.info, '#087853');
    recordDownload(request, result.path).catch(() => {});
  } catch (e) {
    state.error = e.message;
    status('!', e.message, '#b42318');
  } finally {
    cancelDownload = undefined;
    state.cancellable = false;
    state.cancelling = false;
    state.busy = false;
  }
}
