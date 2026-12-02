'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const entry = path.resolve(__dirname, '../src/application.cjs');
const realRequire = createRequire(entry);
function deferred() { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return {promise,resolve,reject}; }
function fixture(resourcesPath) {
  const handlers = new Map(), transfer = deferred(), cleanup = deferred();
  let created=0, cancelled=0, downloads=0, resourceOptions;
  const fakeResource = {
    info: async () => ({available:false}),
    download() { downloads++; return transfer.promise; },
    cancel() {
      cancelled++;
      cleanup.promise.then(() => transfer.reject(new Error('cancelled after owned cleanup')));
      return {phase:'cancelled'};
    }
  };
  const electron = {
    app: {getVersion:()=> '1.2.4'},
    ipcMain:{handle:(name, handler)=>handlers.set(name,handler)},
    Menu:{setApplicationMenu(){}},net:{fetch(){throw new Error('unexpected startup network');}}
  };
  const module={exports:{}};
  vm.runInNewContext(fs.readFileSync(entry,'utf8'), {
    require(name) {
      if(name==='electron')return electron;
      if(name==='./offline-resources.cjs')return {createOfflineResources(options){created++;resourceOptions=options;return fakeResource;}};
      if(name==='./update-service.cjs')return {createUpdater:()=>({snapshot:()=>({phase:'idle'}), download:async()=>{}, install:async()=>{}})};
      return realRequire(name);
    },module,exports:module.exports,
    process:{platform:'win32', resourcesPath:'C:\\owned-test\\resources'},
    URL,AbortSignal,setTimeout,clearTimeout
  },{filename:entry});
  const lifecycle=module.exports.registerApplicationHandlers({
    call:async()=>{throw new Error('unexpected startup catalogue query');},
    getWindow:()=>null,systemFonts:()=>[], ...(resourcesPath ? {resourcesPath} : {})
  });
  return {handlers,lifecycle,cleanup, resourceOptions:()=>resourceOptions, counts:()=>({created,cancelled,downloads})};
}
test('resource lifecycle is lazy and shutdown does not create a service or perform network I/O',async()=>{
  const h=fixture();assert.equal(h.counts().created,0);
  await h.lifecycle.prepareToQuit();assert.deepEqual(h.counts(),{created:0,cancelled:0,downloads:0});
  await assert.rejects(h.handlers.get('library:offlineResourceDownload')(),/正在退出/);
  assert.throws(()=>h.handlers.get('library:downloadUpdate')({},{}),/正在退出/);
});
test('offline resources use the shared resolved development or packaged resource directory',async()=>{
  const development='C:\\owned-development\\resources';
  const explicit=fixture(development);
  await explicit.handlers.get('library:offlineResourceInfo')();
  assert.equal(explicit.resourceOptions().resourcesPath,development);
  const packaged=fixture();
  await packaged.handlers.get('library:offlineResourceInfo')();
  assert.equal(packaged.resourceOptions().resourcesPath,'C:\\owned-test\\resources');
});
test('shutdown cancels and drains resource cleanup before resolving, and blocks overlapping installs',async()=>{
  const h=fixture();
  const download=h.handlers.get('library:offlineResourceDownload')();
  const rejected=assert.rejects(download,/cancelled after owned cleanup/);
  assert.throws(()=>h.handlers.get('library:installUpdate')({},{}),/离线资源正在补全/);
  let drained=false;
  const shutdown=h.lifecycle.prepareToQuit().then(()=>{drained=true;});
  await Promise.resolve();await Promise.resolve();
  assert.equal(h.counts().cancelled,1);assert.equal(drained,false);
  await assert.rejects(h.handlers.get('library:offlineResourceDownload')(),/正在退出/);
  h.cleanup.resolve();await rejected;await shutdown;
  assert.equal(drained,true);assert.deepEqual(h.counts(),{created:1,cancelled:1,downloads:1});
});
