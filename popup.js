"use strict";
const statusNode = document.getElementById("state");
const button = document.getElementById("repair");
async function check() {
  button.disabled = true;
  statusNode.className = "";
  statusNode.textContent = "正在检查注册状态…";
  try {
    const result = await chrome.runtime.sendMessage({type: "ensure"});
    if (!result || !result.ok) throw new Error(result && result.error || "没有收到扩展响应");
    statusNode.className = "ok";
    statusNode.textContent = "补丁已注册，可以刷新 GitHub。";
  } catch (error) {
    statusNode.className = "err";
    statusNode.textContent = "注册失败：" + error.message;
  } finally {
    button.disabled = false;
  }
}
button.addEventListener("click", check);
void check();
