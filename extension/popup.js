const $ = selector => document.querySelector(selector);
const form = $('form');
const quality = $('#quality');
const footer = $('footer');
const bar = $('progress');
const selected = {audio:'192'};
const i18n = globalThis.VidlumaI18n;
const savedLanguage = localStorage.getItem('language');
let language = ['tr','en'].includes(savedLanguage) ? savedLanguage : i18n.browserLanguage();
const t = key => i18n.t(language, key);
const translateMessage = value => i18n.message(language, value);
const locale = () => language === 'tr' ? 'tr-TR' : 'en-US';
let id, media;
let titleKey = 'lookingForVideo';
let lastNote = {value:'', error:false, key:false};
let state = {busy:false};
let cancelPending = false;
let poll;
let renderVersion = 0;

function identify(link) {
  let url;
  try {
    url = new URL(link || 'about:blank');
  } catch {
    return;
  }
  if (url.protocol !== 'https:') return;
  if (['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname)) {
    const key = url.pathname === '/watch' ? url.searchParams.get('v')
      : url.pathname.match(/^\/shorts\/([\w-]{11})\/?$/)?.[1];
    if (/^[\w-]{11}$/.test(key || '')) return key;
  }
  if (['instagram.com','www.instagram.com'].includes(url.hostname)) {
    const match = url.pathname.match(/^\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]{3,32})\/?$/);
    if (match) return (match[1] === 'reels' ? 'reel' : match[1]) + '/' + match[2];
  }
}

function formatBytes(bytes) {
  if (!bytes) return '';
  const unit = bytes >= 1e9 ? 'GB' : bytes >= 1e6 ? 'MB' : 'KB';
  const amount = bytes / ({GB:1e9, MB:1e6, KB:1e3})[unit];
  return '≈ ' + amount.toLocaleString(locale(),{maximumFractionDigits:2}) + ' ' + unit;
}

const format = $('#format');
const folder = $('#folder');
for (const button of document.querySelectorAll('.open-folder')) {
  button.onclick = async () => {
    const choice = !form.hidden && folder.value !== 'pick' ? folder.value
      : localStorage.getItem('destination') === 'downloads' ? 'downloads' : 'preferred';
    button.disabled = true;
    try {
      const result = await chrome.runtime.sendNativeMessage('local.utube', {type:'openFolder', folder:choice});
      if (result.error) note(result.error,true);
    } catch (error) {
      note(error.message,true);
    } finally {
      button.disabled = false;
    }
  };
}
const filename = $('#name');
const submit = $('#download');
const cancel = $('#cancel');
const formats = {video:['mp4','mkv'], audio:['mp3','m4a','wav']};
let edited = false;

function suggestName(item) {
  const platform = id.includes('/') ? 'IG' : 'YT';
  const code = id.split('/').pop();
  const clean = text => (text || '').replace(/[<>:"/\\|?*%\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim();
  const author = clean(media.author || media.title.match(/^Video by (.+)$/i)?.[1]).slice(0,24);
  const title = /^Video by /i.test(media.title) ? '' : clean(media.title).split(' #')[0].slice(0,46);
  const date = media.date?.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const label = i18n.qualityLabel(language,item.label).split(' · ')[0].replace(' kbps','kbps');
  const tag = ['wav','m4a'].includes(format.value) ? '' : label;
  return [platform, author, title || date, tag, '[' + code + ']'].filter(Boolean).join(' - ');
}

function updateOptions() {
  const mode = form.elements.mode.value;
  const options = formats[mode];
  const prior = localStorage.getItem(mode);
  format.replaceChildren(...options.map(ext => new Option(ext.toUpperCase(),ext)));
  if (options.includes(prior)) format.value = prior;
  const fixed = ['m4a','wav'].includes(format.value);
  const items = fixed ? [{value:'source',label:format.value === 'wav' ? 'PCM' : t('autoQuality')}] : media[mode];
  quality.replaceChildren(...items.map(item => new Option(i18n.qualityLabel(language,item.label), item.value)));
  if (items.some(item => item.value === selected[mode])) quality.value = selected[mode];
  quality.disabled = state.busy || fixed;
  const item = items[quality.selectedIndex];
  $('#estimate').textContent = formatBytes(item.bytes);
  $('#suffix').textContent = '.' + format.value;
  if (!edited) filename.value = suggestName(item);
  filename.title = filename.value + '.' + format.value;
}
filename.oninput = () => {
  edited = true;
  filename.title = filename.value;
  $('#reset').hidden = false;
};
$('#reset').onclick = () => {
  edited = false;
  $('#reset').hidden = true;
  updateOptions();
};
form.onchange = event => {
  const mode = form.elements.mode.value;
  if (event.target === folder) {
    folder.title = folder.selectedOptions[0].title || folder.selectedOptions[0].text;
    localStorage.setItem('destination', folder.value === 'downloads' ? 'downloads' : 'saved');
    return;
  }
  if (event.target === quality) selected[mode] = quality.value;
  if (event.target === format) localStorage.setItem(mode,format.value);
  if (event.target.name === 'mode') localStorage.setItem('mode',mode);
  updateOptions();
};

function updateDetails() {
  const seconds = media.duration;
  const time = seconds ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : '';
  const dateParts = media.date?.match(/^(\d{4})(\d\d)(\d\d)$/);
  let date = media.date;
  if (dateParts) {
    const parsed = new Date(`${dateParts[1]}-${dateParts[2]}-${dateParts[3]}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) date = parsed.toLocaleDateString(locale(), {
      timeZone:'UTC', year:'numeric', month:'2-digit', day:'2-digit'
    });
  }
  $('#details').textContent = [media.author, date, time].filter(Boolean).join('  ·  ');
}

function prepareFields() {
  updateDetails();
  const previous = localStorage.getItem('mode');
  form.elements.mode.value = formats[previous] && media[previous]?.length ? previous : media.video.length ? 'video' : 'audio';
  folder.querySelector('[value="saved"]')?.remove();
  if (media.folder) {
    const opt = new Option(media.folder.split(/[\\/]/).filter(Boolean).pop(), 'saved');
    opt.title = media.folder;
    folder.add(opt,1);
    if (localStorage.getItem('destination') !== 'downloads') folder.value = 'saved';
  }
  folder.title = folder.selectedOptions[0].title || folder.selectedOptions[0].text;
  updateOptions();
}
function note(value, error=false, key=false) {
  lastNote = {value, error, key};
  footer.className = error ? 'error' : '';
  footer.textContent = key ? t(value) : translateMessage(value);
}

function updateActions() {
  $('#download span').textContent = t(state.busy ? 'downloading' : 'download');
  cancel.hidden = !state.busy || !(state.cancellable || state.cancelling);
  cancel.disabled = Boolean(state.cancelling || cancelPending);
  cancel.textContent = t(state.cancelling || cancelPending ? 'cancelling' : 'cancelDownload');
}

function applyLanguage() {
  document.documentElement.lang = language;
  $('#language').value = language;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const element of document.querySelectorAll('[data-i18n-label]')) {
    element.setAttribute('aria-label', t(element.dataset.i18nLabel));
  }
  if (titleKey) $('#title').textContent = t(titleKey);
  note(lastNote.value, lastNote.error, lastNote.key);
  updateActions();
  folder.title = folder.selectedOptions[0].title || folder.selectedOptions[0].text;
  if (media) {
    updateDetails();
    updateOptions();
  }
}

$('#language').onchange = event => {
  language = event.target.value;
  localStorage.setItem('language', language);
  applyLanguage();
};
applyLanguage();

async function loadMedia(previousState) {
  $('#retry').hidden = true;
  form.hidden = true;
  note('loadingQualities',false,true);
  try {
    const result = await chrome.runtime.sendNativeMessage('local.utube',{type:'inspect',id});
    if (result.error) throw Error(result.error);
    media = result;
    if (media.title) $('#title').textContent = media.title;
    selected.video = media.video.find(item => item.resolution <= 1080)?.value;
    prepareFields();
    form.hidden = false;
    note('');
    await render({type:'status'}, true);
    if (previousState?.id === id && previousState.info && bar.hidden) {
      note(previousState.error || previousState.info, Boolean(previousState.error));
    }
  } catch (error) {
    note(error.message,true);
    $('#retry').hidden = false;
  }
}
async function render(message, fresh=false) {
  const version = ++renderVersion;
  const result = await chrome.runtime.sendMessage(message);
  if (version !== renderVersion) return;
  state = result;
  bar.hidden = !state.busy;
  updateActions();
  if (state.busy) {
    if (state.progress == null) bar.removeAttribute('value');
    else bar.value = state.progress;
    if (state.id === id || state.cancelling) note(state.info);
    else note('anotherDownload',false,true);
    if (poll === undefined) {
      poll = setTimeout(() => {
        poll = undefined;
        render({type:'status'}).catch(err => note(err.message,true));
      }, 500);
    }
  } else {
    clearTimeout(poll);
    poll = undefined;
    if (!fresh) {
      const ownDownload = state.id === id;
      note(ownDownload ? state.error || state.info : state.cancelled ? state.info : '', ownDownload && Boolean(state.error));
    }
    if (!media && id) return loadMedia(state);
    $('#retry').hidden = fresh || !(state.error && state.id === id);
  }
  if (!media) return;
  for (const radio of form.querySelectorAll('input[type=radio]')) {
    radio.disabled = state.busy || !media[radio.value].length;
  }
  quality.disabled = state.busy || ['wav','m4a'].includes(format.value);
  submit.disabled = format.disabled = filename.disabled = folder.disabled = $('#reset').disabled = state.busy;
}
form.onsubmit = event => {
  event.preventDefault();
  if (!id || !media || submit.disabled) return;
  submit.disabled = true;
  $('#retry').hidden = true;
  render({type:'download', id, mode:form.elements.mode.value, quality:quality.value,
          name:filename.value, ext:format.value, folder:folder.value, language})
    .catch(err => { note(err.message,true); submit.disabled = false; });
};
$('#retry').onclick = () => loadMedia();
cancel.onclick = () => {
  if (cancel.disabled) return;
  cancelPending = true;
  updateActions();
  render({type:'cancel'}).catch(error => note(error.message,true)).finally(() => {
    cancelPending = false;
    updateActions();
  });
};

chrome.tabs.query({active:true,currentWindow:true}).then(([tab]) => {
  id = identify(tab?.url);
  if (!id) {
    titleKey = 'noVideo';
    $('#title').textContent = t(titleKey);
  } else {
    titleKey = undefined;
    $('#source').textContent = id.includes('/') ? 'Instagram' : 'YouTube';
    $('#source').classList.toggle('instagram', id.includes('/'));
    $('#title').textContent = tab.title || $('#source').textContent;
  }
  return render({type:'status'});
}).catch(err => note(err.message,true));
