'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {publishedReleaseMetadata}=require('../src/update-metadata.cjs');
const {releaseAssets}=require('../src/update-release.cjs');
const repo='GXinnnnnn/ACG-album',tag='v1.2.5',name='ACG-album-Setup-1.2.5-Standard.exe';
const manifest=()=>({format:'acg-album-updates',version:1,tag_name:tag,html_url:`https://github.com/${repo}/releases/tag/${tag}`,draft:false,prerelease:false,assets:[{name,size:1234,digest:'sha256:'+'a'.repeat(64),browser_download_url:`https://github.com/${repo}/releases/download/${tag}/${name}`}]});
test('version-bound public metadata supplies verified release assets without GitHub API access',async()=>{
 const calls=[];const release=await publishedReleaseMetadata(async(url,options)=>{calls.push(url);assert.equal(options.credentials,'omit');return new Response(JSON.stringify(manifest()))},repo,tag);
 assert.deepEqual(calls,[`https://github.com/${repo}/releases/download/${tag}/ACG-album-Update-Manifest-1.2.5.json`]);
 const assets=releaseAssets(release,repo,'1.2.5');assert.equal(assets[0].edition,'standard');assert.equal(assets[0].sha256,'a'.repeat(64));
});
for(const[label,change]of [
 ['cross release',x=>x.tag_name='v1.2.4'],['draft',x=>x.draft=true],['preview',x=>x.prerelease=true],
 ['foreign page',x=>x.html_url='https://example.org/'],['cross origin',x=>x.assets[0].browser_download_url='https://example.org/a.exe'],
 ['wrong asset version',x=>x.assets[0].browser_download_url=x.assets[0].browser_download_url.replace('/v1.2.5/','/v1.2.4/')],
 ['missing digest',x=>delete x.assets[0].digest],['unsafe size',x=>x.assets[0].size=Number.MAX_SAFE_INTEGER],
 ['duplicate name',x=>x.assets.push({...x.assets[0]})],['empty list',x=>x.assets=[]]]){
 test('rejects '+label,async()=>{const x=manifest();change(x);await assert.rejects(publishedReleaseMetadata(async()=>new Response(JSON.stringify(x)),repo,tag));});
}
test('rejects oversized metadata and never follows a foreign redirect',async()=>{
 await assert.rejects(publishedReleaseMetadata(async()=>new Response(' '.repeat(131073)),repo,tag));
 let calls=0;await assert.rejects(publishedReleaseMetadata(async()=>{calls++;return new Response(null,{status:302,headers:{location:'https://example.org/stolen'}})},repo,tag));assert.equal(calls,1);
});
