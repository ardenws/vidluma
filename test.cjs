const assert = require('node:assert/strict');
let click, badge, request, reply;
global.chrome = {
  action: {
    onClicked: {addListener(fn){click = fn}},
    setBadgeText({text}){badge = text},
    setBadgeBackgroundColor(){}, setTitle(){}
  },
  runtime: {connectNative(){return {
    onDisconnect:{addListener(){}}, onMessage:{addListener(fn){reply=fn}},
    postMessage(data){request=data}, disconnect(){}
  }}}
};
require('./extension/worker.js');
(async()=>{
  await click({url:'https://example.com/watch?v=jNQXAC9IVRw'});
  assert.equal(badge,'!');
  assert.equal(request,undefined);
  const task=click({url:'https://www.youtube.com/watch?v=jNQXAC9IVRw&list=123'});
  await click({url:'https://www.youtube.com/shorts/aqz-KE-bpKQ'});
  assert.deepEqual(request,{id:'jNQXAC9IVRw'});
  reply({path:'test.mp4'});
  await task;
  assert.equal(badge,'✓');
  console.log('OK');
})();
