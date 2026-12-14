let active = false;

function status(text, title, color) {
  chrome.action.setBadgeBackgroundColor({color});
  chrome.action.setBadgeText({text});
  chrome.action.setTitle({title});
}

chrome.action.onClicked.addListener(async tab => {
  if (active) return;
  active = true;
  try {
    const url = new URL(tab.url || 'about:blank');
    const id = url.pathname === '/watch' ? url.searchParams.get('v')
      : url.pathname.match(/^\/shorts\/([\w-]{11})\/?$/)?.[1];
    if (!['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname)
        || !id || !/^[\w-]{11}$/.test(id)) {
      throw Error('Önce bir YouTube videosu açın.');
    }
    status('↓', 'İndiriliyor…', '#2457c6');
    const result = await new Promise((resolve, reject) => {
      const port = chrome.runtime.connectNative('local.utube');
      port.onDisconnect.addListener(() => {
        reject(Error(chrome.runtime.lastError?.message || 'Bağlantı kesildi.'));
      });
      port.onMessage.addListener(message => {
        resolve(message);
        port.disconnect();
      });
      port.postMessage({id});
    });
    if (result.error) throw Error(result.error);
    status('✓', 'İndirildi • ' + result.path, '#087853');
  } catch (e) {
    status('!', e.message, '#b42318');
  } finally {
    active = false;
  }
});
