const $ = selector => document.querySelector(selector);
const form = $('form');
const quality = $('#quality');
const footer = $('footer');
const bar = $('progress');
const selected = {audio:'192'};
let id, media;

function identify(link) {
  const url = new URL(link || 'about:blank');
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
  return '≈ ' + amount.toLocaleString('tr-TR',{maximumFractionDigits:2}) + ' ' + unit;
}

const format = $('#format');
const folder = $('#folder');
const filename = $('#name');
const submit = $('#download');
const formats = {video:['mp4','mkv'], audio:['mp3','m4a','wav']};
let edited = false;

function suggestName(item) {
  const platform = id.includes('/') ? 'IG' : 'YT';
  const code = id.split('/').pop();
  const clean = text => (text || '').replace(/[<>:"/\\|?*%\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim();
  const author = clean(media.author || media.title.match(/^Video by (.+)$/i)?.[1]).slice(0,24);
  const title = /^Video by /i.test(media.title) ? '' : clean(media.title).split(' #')[0].slice(0,46);
  const date = media.date?.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const label = item.label.split(' · ')[0].replace(' kbps','kbps');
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
  const items = fixed ? [{value:'source',label:format.value === 'wav' ? 'PCM' : 'Otomatik'}] : media[mode];
  quality.replaceChildren(...items.map(item => new Option(item.label, item.value)));
  if (items.some(item => item.value === selected[mode])) quality.value = selected[mode];
  quality.disabled = fixed;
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

function prepareFields() {
  const seconds = media.duration;
  const time = seconds ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : '';
  const date = media.date?.replace(/^(\d{4})(\d\d)(\d\d)$/, '$3.$2.$1');
  $('#details').textContent = [media.author, date, time].filter(Boolean).join('  ·  ');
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
function note(text, error=false) {
  footer.className = error ? 'error' : '';
  footer.textContent = text;
}
async function loadMedia(previousState) {
  $('#retry').hidden = true;
  form.hidden = true;
  note('Kaliteler alınıyor…');
  try {
    media = await chrome.runtime.sendNativeMessage('local.utube',{type:'inspect',id});
    if (media.error) throw Error(media.error);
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
  const state = await chrome.runtime.sendMessage(message);
  bar.hidden = !state.busy;
  if (state.busy) {
    if (state.progress == null) bar.removeAttribute('value');
    else bar.value = state.progress;
    note(state.id === id ? state.info : 'Başka bir indirme sürüyor.');
    setTimeout(() => render({type:'status'}).catch(err => note(err.message,true)), 500);
  } else {
    if (!fresh) note(state.id === id ? state.error || state.info : '', Boolean(state.error));
    if (!media) return loadMedia(state);
    $('#retry').hidden = fresh || !(state.error && state.id === id);
  }
  if (!media) return;
  for (const radio of form.querySelectorAll('input[type=radio]')) {
    radio.disabled = state.busy || !media[radio.value].length;
  }
  quality.disabled = state.busy || ['wav','m4a'].includes(format.value);
  submit.disabled = format.disabled = filename.disabled = folder.disabled = $('#reset').disabled = state.busy;
  $('#download span').textContent = state.busy ? 'İndiriliyor…' : 'İndir';
}
form.onsubmit = event => {
  event.preventDefault();
  if (!id || !media || submit.disabled) return;
  submit.disabled = true;
  $('#retry').hidden = true;
  render({type:'download', id, mode:form.elements.mode.value, quality:quality.value,
          name:filename.value, ext:format.value, folder:folder.value})
    .catch(err => { note(err.message,true); submit.disabled = false; });
};
$('#retry').onclick = () => loadMedia();

chrome.tabs.query({active:true,currentWindow:true}).then(([tab]) => {
  id = identify(tab?.url);
  if (!id) {
    $('#title').textContent = 'Bir YouTube videosu veya herkese açık Instagram videosu açın.';
    return;
  }
  $('#source').textContent = id.includes('/') ? 'Instagram' : 'YouTube';
  $('#source').classList.toggle('instagram', id.includes('/'));
  $('#title').textContent = tab.title || $('#source').textContent;
  return render({type:'status'});
}).catch(err => note(err.message,true));
