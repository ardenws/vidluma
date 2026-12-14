const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, 'extension', file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const markup = read(manifest.action.default_popup);
const scripts = Array.from(markup.matchAll(/<script defer src="([^"]+)"/g), match => match[1]);
const ids = Array.from(markup.matchAll(/\sid="([^"]+)"/g), match => match[1]);
assert.equal(ids.length, new Set(ids).size, 'IDs should be unique');
for (const target of markup.matchAll(/(?:for|aria-controls)="([^"]+)"/g)) {
  assert(ids.includes(target[1]), 'Missing target ' + target[1]);
}
for (const script of scripts) new vm.Script(read(script), {filename:script});
assert(scripts.includes('i18n.js') && scripts.indexOf('i18n.js') < scripts.indexOf('popup.js'));
assert(scripts.includes('history.js'));
for (const control of ['language','cancel','history-toggle','history-panel']) assert(ids.includes(control));
assert.deepEqual(manifest.permissions.slice().sort(), ['activeTab','nativeMessaging','storage']);
assert(!manifest.host_permissions && !manifest.content_scripts);
const scope = {chrome:{i18n:{getUILanguage:()=>'tr-TR'}}};
vm.runInNewContext(read('i18n.js'),scope);
const i18n = scope.VidlumaI18n;
assert.equal(i18n.browserLanguage(),'tr');
scope.chrome.i18n.getUILanguage = () => 'fr';
assert.equal(i18n.browserLanguage(),'en');
for (const lang of ['en','tr']) {
  assert(JSON.parse(read('_locales/' + lang + '/messages.json')).description.message);
  for (const [,key] of markup.matchAll(/data-i18n(?:-label)?="([^"]+)"/g)) {
    assert.notEqual(i18n.t(lang,key),key,'Missing ' + lang + ' text for ' + key);
  }
}
assert.equal(i18n.message('en','İndiriliyor · %55'),'Downloading · 55%');
assert.equal(i18n.message('en','Kaydedildi · örnek.mp4'),'Saved · örnek.mp4');
assert.equal(i18n.qualityLabel('en','720p · Sessiz'),'720p · No audio');
console.log('Popup resources and translations OK');
