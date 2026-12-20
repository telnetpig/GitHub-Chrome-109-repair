"use strict";
// Dynamic registration supports world: MAIN on Chromium 102+.
// Unlike the static manifest content-script world field (111+),
// this mechanism works with Chrome 109.
const SCRIPT = {
  id: "github-chrome109-polyfills",
  matches: ["https://github.com/*"],
  js: ["polyfills.js"],
  runAt: "document_start",
  world: "MAIN",
  allFrames: false,
  persistAcrossSessions: true
};

let pending = null;
function ensureRegistered() {
  if (pending) return pending;
  pending = (async () => {
    try {
      const existing = await chrome.scripting.getRegisteredContentScripts({ids: [SCRIPT.id]});
      if (existing.length) {
        await chrome.scripting.updateContentScripts([SCRIPT]);
      } else {
        await chrome.scripting.registerContentScripts([SCRIPT]);
      }
      await chrome.action.setBadgeBackgroundColor({color: "#18794e"});
      await chrome.action.setBadgeText({text: "OK"});
      return {ok: true};
    } catch (error) {
      console.error("[GitHub 109 Fix] Registration failed:", error);
      await chrome.action.setBadgeBackgroundColor({color: "#b42318"}).catch(() => {});
      await chrome.action.setBadgeText({text: "!"}).catch(() => {});
      return {ok: false, error: String(error.message || error)};
    }
  })().finally(() => { pending = null; });
  return pending;
}
chrome.runtime.onInstalled.addListener(() => { void ensureRegistered(); });
chrome.runtime.onStartup.addListener(() => { void ensureRegistered(); });
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !message || message.type !== "ensure") return false;
  ensureRegistered().then(respond, error => respond({ok: false, error: String(error)}));
  return true;
});
