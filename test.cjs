const assert = require('node:assert/strict');
const storage = {};
global.importScripts = (...files) => {
  for (const file of files) require('node:vm').runInThisContext(
    require('node:fs').readFileSync(require.resolve('./extension/' + file), 'utf8'));
};
let listener, badge, request, reply, disconnected, notifyDisconnect;
let controlMessages = [];
global.chrome = {
  storage: {local:{
    async get(key){return {[key]:storage[key]};},
    async set(data){Object.assign(storage,data);},
    async remove(key){delete storage[key];}
  }},
  action: {
    setBadgeText({text}){badge = text},
    setBadgeBackgroundColor(){}, setTitle(){}
  },
  runtime: {
    onMessage:{addListener(fn){listener=fn}},
    connectNative(){
      disconnected = false;
      return {
        onDisconnect:{addListener(fn){notifyDisconnect=fn}}, onMessage:{addListener(fn){reply=fn}},
        postMessage(data){
          if (data.type === 'cancel') controlMessages.push(data);
          else request = data;
        },
        disconnect(){disconnected=true; notifyDisconnect()}
      };
    }
  }
};
require('./extension/worker.js');
function send(message={type:'status'}) {
  let response;
  listener(message, {}, state => response = {...state});
  return response;
}
(async()=>{
  const video = {id:'jNQXAC9IVRw', mode:'video', quality:'398+140', name:'Deneme',ext:'mkv',folder:'saved'};
  const audio = {...video, mode:'audio', quality:'192', ext:'mp3',folder:'pick'};
  assert.equal(send().busy,false);
  assert.equal(send({type:'download',...video}).busy,true);
  send({type:'download',...audio});
  assert.deepEqual(request,video);
  reply({progress:42,info:'%42'});
  assert.equal(send().progress,42);
  assert.equal(send().busy,true);
  reply({path:'downloads/test.mkv'});
  await Promise.resolve();
  assert.equal(badge,'✓');
  assert.equal(send().busy,false);
  send({type:'download',...audio});
  assert.deepEqual(request,audio);
  reply({error:'test'});
  await Promise.resolve();
  assert.equal(send().error,'test');
  assert.equal(badge,'!');
  assert.equal(send({type:'cancel'}).busy,false);
  assert.equal(controlMessages.length,0);
  send({type:'download',...audio,language:'en'});
  assert.deepEqual(request,{...audio,language:'en'});
  assert.equal(send({type:'cancel'}).cancellable,false);
  assert.equal(controlMessages.length,0);
  reply({phase:'transfer'});
  assert.equal(send().cancellable,true);
  assert.equal(send({type:'cancel'}).cancelling,true);
  send({type:'cancel'});
  assert.deepEqual(controlMessages,[{type:'cancel'}]);
  assert.equal(disconnected,false);
  assert.equal(send().busy,true);
  reply({progress:80,info:'%80'});
  assert.equal(send().info,'İndirme iptal ediliyor…');
  assert.equal(send().progress,undefined);
  reply({cancelled:true,reason:'download'});
  await Promise.resolve();
  assert.equal(send().busy,false);
  assert.equal(send().cancelling,false);
  assert.equal(send().cancelled,true);
  assert.equal(send().error,undefined);
  assert.equal(send().info,'İndirme iptal edildi.');
  assert.equal(disconnected,true);
  assert.equal(badge,'');
  send({type:'download',...audio});
  reply({cancelled:true});
  await Promise.resolve();
  assert.equal(send().info,'Klasör seçimi iptal edildi.');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(storage.downloadHistory.length,1);
  assert.equal(storage.downloadHistory[0].filename,'test.mkv');
  assert.equal(storage.downloadHistory[0].format,'mkv');
  const cleared = await new Promise(resolve => listener({type:'history:clear'}, {}, resolve));
  assert.equal(cleared.ok,true);
  assert.equal(storage.downloadHistory,undefined);
  console.log('OK');
})();
