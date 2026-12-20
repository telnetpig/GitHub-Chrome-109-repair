# GitHub Chrome 109 Fix

**Windows 7 / Chrome 109 GitHub 兼容性修复扩展** | Standalone GitHub compatibility extension for Chrome 109.

GitHub 在 2026 年 12 月移除部分旧浏览器兼容代码后，旧版 Chrome 打开仓库时可能出现 500、Something went wrong 或 UI service 错误。本扩展尝试在页面初始化时补齐缺失的 JavaScript API，无需安装油猴，也不修改 Chrome 主程序。

> **实机验证通过（2026-12-21）：** 项目维护者在 Windows 7 + Chrome 109 环境安装本扩展后，确认原先无法打开的 GitHub 仓库页面已可正常打开。
>
> 本项目是非官方兼容性补丁，已通过本地 Node.js 模拟测试及上述实机访问验证，不保证所有 GitHub 功能及其他旧浏览器均可用，也不能修复旧浏览器自身的安全漏洞。

## 下载

- **[GitHub-Chrome109-Fix-v1.0.zip](https://github.com/telnetpig/GitHub-Chrome-109-repair/releases/download/v1.0.0/GitHub-Chrome109-Fix-v1.0.zip)**（v1.0.0 正式版，可直接解压安装）
- [版本发布说明](https://github.com/telnetpig/GitHub-Chrome-109-repair/releases/tag/v1.0.0)
- SHA-256：
  `c64f2985c40704c501390e24d0a460063b73305c4339774c7faf069effd3593d`

如果旧版 Chrome 暂时无法打开 GitHub 仓库首页，可以先通过 Firefox 下载 ZIP，再回到原来的 Chrome 安装。

## 安装步骤

1. 下载并完整解压 ZIP 到固定位置。
2. 在 Chrome 地址栏输入 `chrome://extensions/`。
3. 开启右上角的**开发者模式**。
4. 点击**加载已解压的扩展程序**，选择包含 `manifest.json` 的 `GitHub-Chrome109-Fix` 文件夹。
5. 点击扩展图标，看到“补丁已注册，可以刷新 GitHub。”后，打开任意 GitHub 仓库并按 `Ctrl + F5`。
6. 如果已有针对 GitHub 的同类油猴脚本，请先禁用重复的补丁后刷新。

也可以通过 GitHub 的 Code → Download ZIP 下载完整源码，解压后选择包含 `manifest.json` 的项目根目录加载。安装后请保留该文件夹。

## 特点

- 仅在 `https://github.com/*` 顶层页面运行。
- 只申请 `scripting` 和 GitHub 单一站点权限，不使用外部依赖。
- 使用 Chrome 102+ 支持的动态脚本注册，在 `MAIN` 环境、`document_start` 时执行。
- 只补充缺失 API，不覆盖已存在的原生函数。
- 不读取 Cookie、不收集账号密码、不发送网页内容。

### 主要补丁

`Promise.withResolvers()`、`Promise.try()`、`URL.canParse()`、`URL.parse()`、Array 的新复制方法、`Array.fromAsync()`、`Object.groupBy()`、`Map.groupBy()`、String 的 UTF-16 方法、Set 集合方法、`AbortSignal.any()`、`Request/Response/Blob.bytes()`、`RegExp.escape()` 等。

## 验证与故障排查

- 按 F12 打开 Console，查找 `[GitHub 109 Fix] Ready. Added:`，确认脚本注入。
- 若出现红色报错，请记录浏览器版本、操作系统、复现步骤和第一条错误信息，在 Issues 中反馈（不要提交账号、Cookie、令牌或私有仓库信息）。
- 如果扩展图标显示 `!`，点击扩展弹窗中的“重新注册补丁”，成功后刷新网页。
- 不再使用时，进入 `chrome://extensions/` 禁用或移除扩展，再重新打开 GitHub 页面。

## 源码与测试

```
manifest.json
background.js
polyfills.js
popup.html
popup.js
icons/
tests/
安装说明.txt
GitHub-Chrome109-Fix-v1.0.zip
```

在项目根目录运行（需要 Node.js，仅开发测试需要）：

```bash
node tests/test-polyfills.cjs
node tests/test-registration.cjs
```

测试覆盖缺失 API 的常见调用、原生方法保留、域名限制、重复注入、模拟注册逻辑等。已在一台 Windows 7 + Chrome 109 实机验证仓库页面可正常打开，其他功能和环境仍需进一步验证；这些是针对常见调用的兼容补丁，并非完整标准实现。

## English

A standalone Manifest V3 extension designed to restore missing JavaScript APIs on github.com in Chrome 109. No userscript manager required. Download the ZIP, extract it, open `chrome://extensions/`, enable Developer mode, and use **Load unpacked** to select the folder containing manifest.json. Reload GitHub. This project has passed local simulated tests. On December 21, 2026, the maintainer confirmed that GitHub repository pages opened successfully on a Windows 7 + Chrome 109 machine after installing the extension. Other features and environments have not been comprehensively tested. It is unofficial and does not address browser security vulnerabilities.

## References

- [GitHub Community discussion #215181](https://github.com/orgs/community/discussions/215181)
- [Chrome scripting API documentation](https://developer.chrome.com/docs/extensions/reference/api/scripting)
- [Community legacy browser compatibility reports](https://greasyfork.org/en/scripts/610070-github-legacy-browser-compatibility)

## License

MIT — see [LICENSE](LICENSE).
