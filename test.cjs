const assert = require('node:assert/strict');
let listener, badge, request, reply;
global.chrome = {
  action: {
    setBadgeText({text}){badge = text},
    setBadgeBackgroundColor(){}, setTitle(){}
  },
  runtime: {
    onMessage:{addListener(fn){listener=fn}},
    connectNative(){return {
      onDisconnect:{addListener(){}}, onMessage:{addListener(fn){reply=fn}},
      postMessage(data){request=data}, disconnect(){}
    }}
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
  reply({path:'test.mp4'});
  await Promise.resolve();
  assert.equal(badge,'✓');
  assert.equal(send().busy,false);
  send({type:'download',...audio});
  assert.deepEqual(request,audio);
  reply({error:'test'});
  await Promise.resolve();
  assert.equal(send().error,'test');
  assert.equal(badge,'!');
  console.log('OK');
})();
