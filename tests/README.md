# 测试 / Tests

在项目根目录使用 Node.js 运行：

```bash
node tests/test-polyfills.cjs
node tests/test-registration.cjs
```

测试在本地模拟缺失 API 与扩展注册环境，不访问真实 GitHub，也不等同于 Chrome 109 实机网页测试。
