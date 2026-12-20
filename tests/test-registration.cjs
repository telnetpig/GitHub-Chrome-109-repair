"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname,"../background.js"),"utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname,"../manifest.json"),"utf8"));
assert.deepEqual(manifest.host_permissions,["https://github.com/*"]);
assert.deepEqual(manifest.permissions,["scripting"]);
assert.equal(manifest.minimum_chrome_version,"109");
assert.equal(manifest.manifest_version,3);
const handlers={}; let script=null, register=0, update=0, badge="";
const event=name=>({addListener:fn=>{handlers[name]=fn}});
const ctx=vm.createContext({console,chrome:{
  runtime:{id:"test",onInstalled:event("installed"),onStartup:event("startup"),onMessage:event("message")},
  scripting:{
    getRegisteredContentScripts:async()=>script?[script]:[],
    registerContentScripts:async arr=>{register++;script=arr[0]},
    updateContentScripts:async arr=>{update++;script=arr[0]}
  },
  action:{setBadgeBackgroundColor:async()=>{},setBadgeText:async x=>{badge=x.text}}
}});
vm.runInContext(source,ctx);
const trigger=()=>new Promise(resolve=>{
  assert.equal(handlers.message({type:"ensure"},{id:"test"},resolve),true);
});
(async()=>{
  handlers.installed();
  assert.equal((await trigger()).ok,true);
  assert.equal(register,1);
  assert.equal(script.world,"MAIN");
  assert.equal(script.runAt,"document_start");
  assert.equal(script.persistAcrossSessions,true);
  assert.equal(script.allFrames,false);
  assert.equal(JSON.stringify(script.matches),JSON.stringify(["https://github.com/*"]));
  assert.equal(badge,"OK");
  handlers.startup();
  assert.equal((await trigger()).ok,true);
  assert.equal(update,1);
  assert.equal(handlers.message({type:"ensure"},{id:"other"},()=>{}),false);
  console.log("PASS: mocked extension registration, restart, permission scope and messages");
})().catch(error=>{console.error(error);process.exitCode=1});
