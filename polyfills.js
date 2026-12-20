/*
 * GitHub Chrome 109 Fix — original, standalone compatibility shims.
 * Runs in the page's MAIN world at document_start. No network, no storage,
 * no cookies, no DOM modification. Only patches absent APIs.
 * These are targeted compatibility shims, not complete ECMAScript polyfills.
 */
(() => {
  "use strict";
  if (location.origin !== "https://github.com") return;

  const installed = [];
  const failed = [];
  const define = (obj, name, implementation) => {
    if (!obj || typeof obj[name] === "function") return;
    try {
      Object.defineProperty(obj, name, {
        value: implementation, configurable: true, writable: true, enumerable: false
      });
      installed.push(name);
    } catch (error) {
      failed.push(name);
      console.warn("[GitHub 109 Fix] Cannot install", name, error);
    }
  };

  // Promise / URL
  define(Promise, "withResolvers", function withResolvers() {
    let resolve, reject;
    const promise = new this((res, rej) => { resolve = res; reject = rej; });
    if (typeof resolve !== "function" || typeof reject !== "function") {
      throw new TypeError("Invalid promise constructor");
    }
    return {promise, resolve, reject};
  });
  define(Promise, "try", function promiseTry(callback, ...args) {
    return new this(resolve => resolve(callback(...args)));
  });
  define(URL, "canParse", function canParse(url, base) {
    if (arguments.length === 0) throw new TypeError("URL required");
    try { new URL(url, base); return true; } catch (_) { return false; }
  });
  define(URL, "parse", function parse(url, base) {
    if (arguments.length === 0) throw new TypeError("URL required");
    try { return new URL(url, base); } catch (_) { return null; }
  });

  // ES2023 copying array operations. Densify sparse arrays as native methods do.
  const toObject = value => {
    if (value === null || value === undefined) throw new TypeError("Invalid receiver");
    return Object(value);
  };
  const integer = value => {
    const n = +value;
    return Number.isNaN(n) || n === 0 ? 0 : Math.trunc(n);
  };
  const lengthOf = obj => Math.min(Math.max(integer(obj.length), 0), Number.MAX_SAFE_INTEGER);
  const relativeIndex = (value, len) => {
    const n = integer(value);
    return n < 0 ? Math.max(len + n, 0) : Math.min(n, len);
  };
  // Define own indexed properties, independent of inherited setters.
  const put = (obj, key, value) => Object.defineProperty(obj, key, {
    value, writable: true, enumerable: true, configurable: true
  });
  define(Array.prototype, "toSorted", function toSorted(compareFn) {
    if (compareFn !== undefined && typeof compareFn !== "function") {
      throw new TypeError("Comparator must be a function");
    }
    const obj = toObject(this), len = lengthOf(obj), out = new Array(len);
    for (let i = 0; i < len; i++) put(out, i, obj[i]);
    return Array.prototype.sort.call(out, compareFn);
  });
  define(Array.prototype, "toReversed", function toReversed() {
    const obj = toObject(this), len = lengthOf(obj), out = new Array(len);
    for (let i = 0; i < len; i++) put(out, i, obj[len - 1 - i]);
    return out;
  });
  define(Array.prototype, "toSpliced", function toSpliced(start, deleteCount, ...items) {
    const obj = toObject(this), len = lengthOf(obj), from = relativeIndex(start, len);
    const count = arguments.length === 0 ? 0 :
      arguments.length === 1 ? len - from : Math.min(Math.max(integer(deleteCount), 0), len - from);
    const total = len - count + items.length, out = new Array(total);
    let j = 0;
    for (; j < from; j++) put(out, j, obj[j]);
    for (const value of items) put(out, j++, value);
    for (let k = from + count; k < len; k++) put(out, j++, obj[k]);
    return out;
  });
  define(Array.prototype, "with", function withValue(index, value) {
    const obj = toObject(this), len = lengthOf(obj), n = integer(index);
    const actual = n < 0 ? len + n : n;
    if (actual < 0 || actual >= len) throw new RangeError("Invalid index");
    const out = new Array(len);
    for (let i = 0; i < len; i++) put(out, i, i === actual ? value : obj[i]);
    return out;
  });
  function findLastImpl(obj, predicate, thisArg, returnIndex) {
    obj = toObject(obj);
    const len = lengthOf(obj);
    if (typeof predicate !== "function") throw new TypeError("Predicate must be a function");
    for (let i = len - 1; i >= 0; --i) {
      const value = obj[i];
      if (predicate.call(thisArg, value, i, obj)) return returnIndex ? i : value;
    }
    return returnIndex ? -1 : undefined;
  }
  define(Array.prototype, "findLast", function findLast(predicate, thisArg) {
    return findLastImpl(this, predicate, thisArg, false);
  });
  define(Array.prototype, "findLastIndex", function findLastIndex(predicate, thisArg) {
    return findLastImpl(this, predicate, thisArg, true);
  });

  // Object/Map grouping and Array.fromAsync.
  define(Object, "groupBy", function groupBy(items, callback) {
    if (typeof callback !== "function") throw new TypeError("Callback required");
    const groups = Object.create(null);
    let i = 0;
    for (const item of items) {
      const key = Reflect.ownKeys({[callback(item, i++)]: null})[0];
      // A computed key applies ToPropertyKey once, including symbol keys.
      if (!Object.prototype.hasOwnProperty.call(groups, key)) put(groups, key, []);
      groups[key].push(item);
    }
    return groups;
  });
  define(Map, "groupBy", function groupBy(items, callback) {
    if (typeof callback !== "function") throw new TypeError("Callback required");
    const groups = new Map();
    let i = 0;
    for (const item of items) {
      const key = callback(item, i++);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    return groups;
  });
  define(Object, "hasOwn", function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(toObject(obj), key);
  });
  function isConstructor(value) {
    if (typeof value !== "function") return false;
    try { Reflect.construct(Object, [], value); return true; } catch (_) { return false; }
  }
  define(Array, "fromAsync", async function fromAsync(items, mapFn, thisArg) {
    const obj = toObject(items);
    if (mapFn !== undefined && typeof mapFn !== "function") throw new TypeError("Invalid mapper");
    const C = isConstructor(this) ? this : Array;
    const asyncMethod = obj[Symbol.asyncIterator];
    const method = asyncMethod == null ? obj[Symbol.iterator] : asyncMethod;
    if (method != null) {
      if (typeof method !== "function") throw new TypeError("Invalid iterator");
      const iterable = asyncMethod != null ?
        {[Symbol.asyncIterator]: () => method.call(obj)} :
        {[Symbol.iterator]: () => method.call(obj)};
      const out = new C();
      let i = 0;
      for await (const value of iterable) {
        put(out, i, mapFn === undefined ? value : await mapFn.call(thisArg, value, i));
        i++;
      }
      out.length = i;
      return out;
    }
    const len = lengthOf(obj), out = new C(len);
    for (let i = 0; i < len; ++i) {
      const value = await obj[i];
      put(out, i, mapFn === undefined ? value : await mapFn.call(thisArg, value, i));
    }
    out.length = len;
    return out;
  });

  // Unicode string well-formedness (lone UTF-16 surrogates).
  function wellFormed(value, repair) {
    if (value == null) throw new TypeError("Invalid string receiver");
    if (typeof value === "symbol") throw new TypeError("Invalid string receiver");
    const s = String(value);
    let out = "";
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) {
        const n = s.charCodeAt(i + 1);
        if (n >= 0xdc00 && n <= 0xdfff) {
          if (repair) out += s[i] + s[i + 1];
          i++;
          continue;
        }
        if (!repair) return false;
        out += "\ufffd";
      } else if (c >= 0xdc00 && c <= 0xdfff) {
        if (!repair) return false;
        out += "\ufffd";
      } else if (repair) out += s[i];
    }
    return repair ? out : true;
  }
  define(String.prototype, "isWellFormed", function isWellFormed() { return wellFormed(this, false); });
  define(String.prototype, "toWellFormed", function toWellFormed() { return wellFormed(this, true); });

  // Set methods accept set-like objects with size, has and keys.
  const setHas = Set.prototype.has, setValues = Set.prototype.values;
  const setSize = Object.getOwnPropertyDescriptor(Set.prototype, "size").get;
  const setRecord = other => {
    if (other === null || (typeof other !== "object" && typeof other !== "function"))
      throw new TypeError("Invalid set-like object");
    const rawSize = +other.size;
    if (Number.isNaN(rawSize)) throw new TypeError("Invalid size");
    const size = Math.trunc(rawSize);
    if (size < 0) throw new RangeError("Invalid size");
    const has = other.has, keys = other.keys;
    if (typeof has !== "function" || typeof keys !== "function") throw new TypeError("Invalid set-like object");
    return {size, has: value => has.call(other, value),
      iterable: () => ({[Symbol.iterator]: () => keys.call(other)})};
  };
  const iterateOwn = self => ({[Symbol.iterator]: () => setValues.call(self)});
  const copySet = self => new Set(iterateOwn(self));
  define(Set.prototype, "union", function union(other) {
    setSize.call(this);
    const rhs = setRecord(other), out = copySet(this);
    for (const value of rhs.iterable()) out.add(value);
    return out;
  });
  define(Set.prototype, "intersection", function intersection(other) {
    const size = setSize.call(this), rhs = setRecord(other), out = new Set();
    if (size <= rhs.size) {
      for (const value of iterateOwn(this)) if (rhs.has(value)) out.add(value);
    } else {
      for (const value of rhs.iterable()) if (setHas.call(this, value)) out.add(value);
    }
    return out;
  });
  define(Set.prototype, "difference", function difference(other) {
    const size = setSize.call(this), rhs = setRecord(other), out = copySet(this);
    if (size <= rhs.size) {
      for (const value of iterateOwn(this)) if (rhs.has(value)) out.delete(value);
    } else {
      for (const value of rhs.iterable()) out.delete(value);
    }
    return out;
  });
  define(Set.prototype, "symmetricDifference", function symmetricDifference(other) {
    setSize.call(this);
    const rhs = setRecord(other), out = copySet(this);
    for (const value of rhs.iterable()) {
      if (setHas.call(this, value)) out.delete(value);
      else out.add(value);
    }
    return out;
  });
  define(Set.prototype, "isSubsetOf", function isSubsetOf(other) {
    const size = setSize.call(this), rhs = setRecord(other);
    if (size > rhs.size) return false;
    for (const value of iterateOwn(this)) if (!rhs.has(value)) return false;
    return true;
  });
  define(Set.prototype, "isSupersetOf", function isSupersetOf(other) {
    const size = setSize.call(this), rhs = setRecord(other);
    if (size < rhs.size) return false;
    for (const value of rhs.iterable()) if (!setHas.call(this, value)) return false;
    return true;
  });
  define(Set.prototype, "isDisjointFrom", function isDisjointFrom(other) {
    const size = setSize.call(this), rhs = setRecord(other);
    if (size <= rhs.size) {
      for (const value of iterateOwn(this)) if (rhs.has(value)) return false;
    } else {
      for (const value of rhs.iterable()) if (setHas.call(this, value)) return false;
    }
    return true;
  });

  // AbortSignal.any() combines existing signals without polling or network access.
  if (typeof AbortSignal !== "undefined" && typeof AbortController !== "undefined") {
    define(AbortSignal, "any", function any(signals) {
      const list = Array.from(signals), controller = new AbortController(), listeners = [];
      for (const s of list) {
        if (!(s instanceof AbortSignal)) throw new TypeError("Expected AbortSignal");
      }
      const unique = new Set(list);
      for (const s of unique) {
        if (s.aborted) { controller.abort(s.reason); return controller.signal; }
      }
      function cleanup() {
        for (const [s, listener] of listeners) s.removeEventListener("abort", listener);
        listeners.length = 0;
      }
      for (const s of unique) {
        const listener = () => { cleanup(); controller.abort(s.reason); };
        listeners.push([s, listener]);
        s.addEventListener("abort", listener, {once: true});
      }
      return controller.signal;
    });
  }

  // Convenience byte views over native body/blob readers.
  for (const C of [globalThis.Request, globalThis.Response, globalThis.Blob]) {
    if (C && typeof C.prototype.arrayBuffer === "function") {
      define(C.prototype, "bytes", async function bytes() {
        return new Uint8Array(await this.arrayBuffer());
      });
    }
  }

  // RegExp escaping for literal fragments, including leading alphanumerics.
  define(RegExp, "escape", function escape(string) {
    if (typeof string !== "string") throw new TypeError("Expected string");
    const hex = n => "\\x" + n.toString(16).padStart(2, "0");
    const unicode = n => "\\u" + n.toString(16).padStart(4, "0");
    const controls = {"\f":"\\f","\n":"\\n","\r":"\\r","\t":"\\t","\v":"\\v"};
    let out = "";
    for (let i = 0; i < string.length; i++) {
      const ch = string[i], n = string.charCodeAt(i);
      if (i === 0 && /[A-Za-z0-9]/.test(ch)) out += hex(n);
      else if ("^$\\.*+?()[]{}|/".includes(ch)) out += "\\" + ch;
      else if ([44,45,32,61,60,62,35,38,33,37,58,59,64,126,39,96,34].includes(n)) out += hex(n);
      else if (Object.prototype.hasOwnProperty.call(controls, ch)) out += controls[ch];
      else if (/\s/.test(ch)) out += n <= 0xff ? hex(n) : unicode(n);
      else if (n >= 0xd800 && n <= 0xdbff) {
        const next = string.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) { out += ch + string[++i]; }
        else out += unicode(n);
      } else if (n >= 0xdc00 && n <= 0xdfff) out += unicode(n);
      else out += ch;
    }
    return out;
  });

  // A single informational console message helps verify actual page injection.
  console.info("[GitHub 109 Fix] Ready. Added:", installed.join(", ") || "none (native APIs present)",
               failed.length ? "Failed: " + failed.join(", ") : "");
})();
