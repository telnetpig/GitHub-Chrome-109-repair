"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname,"../polyfills.js"),"utf8");
const list = [
  [Promise, ["withResolvers","try"]], [URL, ["canParse","parse"]],
  [Array.prototype, ["toSorted","toReversed","toSpliced","with","findLast","findLastIndex"]],
  [Object, ["groupBy","hasOwn"]], [Map,["groupBy"]], [Array,["fromAsync"]],
  [String.prototype,["isWellFormed","toWellFormed"]],
  [Set.prototype,["union","intersection","difference","symmetricDifference","isSubsetOf","isSupersetOf","isDisjointFrom"]],
  [RegExp,["escape"]], [AbortSignal,["any"]],
  [Request.prototype,["bytes"]], [Response.prototype,["bytes"]], [Blob.prototype,["bytes"]]
];
const native = new Map();
for (const [obj, names] of list) for (const name of names) {
  if (name === "hasOwn") continue; // Deliberately keep one native method.
  native.set(name === "groupBy" ? obj.name + ".groupBy" : name, obj[name]);
  delete obj[name];
}
const untouchedHasOwn = Object.hasOwn;
function execute(origin) {
  globalThis.location = {origin};
  vm.runInThisContext(source, {filename: "polyfills.js"});
}
execute("https://example.com");
assert.equal(Promise.withResolvers, undefined, "must not install on other origins");
execute("https://github.com");
assert.equal(Object.hasOwn, untouchedHasOwn);
for (const [obj,names] of list) for (const name of names) {
  assert.equal(typeof obj[name],"function", name);
  const d = Object.getOwnPropertyDescriptor(obj,name);
  assert.equal(d.enumerable,false,name);
  assert.equal(d.configurable,true,name);
}
const patched = Promise.withResolvers;
execute("https://github.com");
assert.equal(Promise.withResolvers,patched,"idempotent install");

(async()=>{
  const result = Promise.withResolvers();
  result.resolve(42);
  assert.equal(await result.promise,42);
  class CustomPromise extends Promise {}
  assert.ok(CustomPromise.withResolvers().promise instanceof CustomPromise);
  assert.equal(await Promise.try((a,b)=>a+b,2,3),5);
  await assert.rejects(Promise.try(()=>{throw new Error("test")}),/test/);
  assert.equal(URL.canParse("/x","https://github.com"),true);
  assert.equal(URL.canParse("not a URL"),false);
  assert.equal(URL.parse("/x","https://github.com").href,"https://github.com/x");
  assert.equal(URL.parse("not a URL"),null);
  assert.throws(()=>URL.parse(),TypeError);
  const arr = [3,1,2];
  assert.deepEqual(arr.toSorted((a,b)=>a-b),[1,2,3]);
  assert.deepEqual(arr.toReversed(),[2,1,3]);
  assert.deepEqual(arr.toSpliced(1,1,4,5),[3,4,5,2]);
  assert.deepEqual(arr.toSpliced(1),[3]);
  assert.deepEqual(arr.toSpliced(),arr);
  assert.deepEqual(arr.with(-1,9),[3,1,9]);
  assert.throws(()=>arr.with(3,0),RangeError);
  assert.throws(()=>arr.toSorted(1),TypeError);
  assert.deepEqual(arr,[3,1,2]);
  assert.deepEqual([,1].toReversed(),[1,undefined]);
  assert.deepEqual([,1].toSorted(),[1,undefined]);
  assert.deepEqual(Array.prototype.toSpliced.call({0:"x",length:1},0,0,"y"),["y","x"]);
  assert.equal(arr.findLast(n=>n>1),2);
  assert.equal(arr.findLastIndex(n=>n>1),2);
  const grouped = Object.groupBy([1,2,3],n=>n%2 ? "__proto__":"even");
  assert.equal(Object.getPrototypeOf(grouped),null);
  assert.deepEqual(grouped.__proto__,[1,3]);
  const sym=Symbol();
  assert.deepEqual(Object.groupBy([1],()=>sym)[sym],[1]);
  assert.deepEqual([...Map.groupBy([1,2,3],n=>n%2)],[[1,[1,3]],[0,[2]]]);
  assert.deepEqual(await Array.fromAsync([Promise.resolve(1),2],async (v,i)=>v+i),[1,3]);
  assert.deepEqual(await Array.fromAsync({0:Promise.resolve("a"),length:1}),["a"]);
  assert.deepEqual(await Array.fromAsync((async function*(){yield 2;yield 3})()),[2,3]);
  class CustomArray extends Array {}
  assert.ok(await CustomArray.fromAsync([1]) instanceof CustomArray);
  assert.equal("a\ud800b".isWellFormed(),false);
  assert.equal("a\ud800b".toWellFormed(),"a\ufffdb");
  assert.equal("😀".isWellFormed(),true);
  assert.equal("😀".toWellFormed(),"😀");
  assert.equal("\udc00".toWellFormed(),"\ufffd");

  const a=new Set([1,2,3]),b=new Set([3,4]);
  assert.deepEqual([...a.union(b)],[1,2,3,4]);
  assert.deepEqual([...a.intersection(b)],[3]);
  assert.deepEqual([...a.difference(b)],[1,2]);
  assert.deepEqual([...a.symmetricDifference(b)],[1,2,4]);
  assert.equal(new Set([1]).isSubsetOf(a),true);
  assert.equal(a.isSupersetOf(new Set([2,3])),true);
  assert.equal(a.isDisjointFrom(b),false);
  assert.equal(a.isDisjointFrom(new Set([5])),true);
  assert.deepEqual([...a.intersection(new Map([[3,"a"],[2,"b"]]))],[3,2]);
  assert.deepEqual([...a],[1,2,3]);
  const c=new AbortController(),d=new AbortController();
  const combined=AbortSignal.any([c.signal,d.signal]);
  assert.equal(combined.aborted,false);
  d.abort("stop");
  assert.equal(combined.aborted,true); assert.equal(combined.reason,"stop");
  assert.equal(AbortSignal.any([d.signal]).reason,"stop");
  assert.equal(AbortSignal.any([]).aborted,false);
  assert.deepEqual([...await new Blob(["ab"]).bytes()],[97,98]);
  assert.deepEqual([...await new Response("ab").bytes()],[97,98]);
  assert.deepEqual([...await new Request("https://github.com/",{method:"POST",body:"ab"}).bytes()],[97,98]);
  // Creating a Request object here does not send any network request.
  const samples=["abc","1x","-x","a.b[0]","a / b","a\n\r\t","\u00a0","😀","\ud800","`'\"#"];
  for (const value of samples) {
    const escaped=RegExp.escape(value);
    assert.ok(new RegExp("^"+escaped+"$","u").test(value),value);
    if (typeof native.get("escape")==="function") assert.equal(escaped,native.get("escape")(value),value);
  }
  console.log("PASS: polyfill tests, native preservation, idempotence and origin guard");
})().catch(error=>{ console.error(error); process.exitCode=1; });
