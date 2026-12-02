'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {runtimeTransactionScript}=require('../src/update-install.cjs');
const powershell=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
test('actual index validator accepts attribution and read-only SQLite sidecars, rejects unknown or pending writes without changing any bytes',{skip:process.platform!=='win32'},async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'album-index-tree-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const index=path.join(root,'local-index');await fs.mkdir(index);const file=path.join(root,'probe.ps1');
 const initial={'subjects.sqlite':Buffer.from('SQLite format 3\0fixture'),'manifest.json':Buffer.from('{}'),'SOURCE.md':Buffer.from('Original attribution'),'subjects.sqlite-wal':Buffer.alloc(0),'subjects.sqlite-shm':Buffer.alloc(32768)};
 for(const[name,data]of Object.entries(initial))await fs.writeFile(path.join(index,name),data);
 const b64=Buffer.from(index).toString('base64');
 await fs.writeFile(file,'\uFEFF$ErrorActionPreference="Stop"\n'+runtimeTransactionScript()+`\n$index=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${b64}'))\nConfirm-AlbumBundledIndexTree $index\n`);
 function run(){const r=spawnSync(powershell,['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',file],{encoding:'utf8',timeout:15000,windowsHide:true});assert.ifError(r.error);return r;}
 assert.equal(run().status,0);
 for(const[name,bytes,pattern]of [['my-notes.txt',3,/Unknown offline-index/],['subjects.sqlite-wal',24,/pending writes/],['subjects.sqlite-shm',64,/unexpected size/],['SOURCE.md',65537,/size budget/]]){
  await fs.writeFile(path.join(index,name),Buffer.alloc(bytes));const r=run();assert.notEqual(r.status,0);assert.match(r.stderr,pattern);
  assert.equal((await fs.stat(path.join(index,name))).size,bytes);
  if(initial[name])await fs.writeFile(path.join(index,name),initial[name]);else await fs.unlink(path.join(index,name));
 }
 for(const[name,data]of Object.entries(initial))assert.deepEqual(await fs.readFile(path.join(index,name)),data);
});
