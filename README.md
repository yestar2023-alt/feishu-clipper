# 飞书多维表格剪藏工具

## 📋 简介

这是一个浏览器扩展插件，用于快速保存网页上的文字内容到飞书多维表格。支持选择文本、一键保存、自动提取网页信息等功能。

## ✨ 功能特性

- **快速剪藏**：在网页上选择文本后，点击工具栏或右键菜单即可保存到飞书多维表格
- **多重保存方式**：
  - 网页选择工具栏（点击"转存飞书"按钮）
  - 右键菜单（选择文本后右键"保存到飞书多维表格"）
  - 快捷键：Ctrl + Shift + F（保存）/ C（复制）
  - 弹窗面板扩展
- **自动信息提取**：自动提取网页标题、URL 和时间戳
- **自定义字段映射**：灵活配置多维表格字段映射
- **支持两种认证方式**：个人访问令牌或企业自建应用
- **批量操作**：支持批量创建记录（通过batch_create API）
- **实时反馈**：桌面通知和动画提示

## 🚀 快速开始

### 1. 安装插件

#### 方式一：开发者模式加载
1. 下载插件代码到本地
2. 打开Chrome浏览器，访问 `chrome://extensions/`
3. 在右上角启用"开发者模式"
4. 点击"加载已解压的扩展程序"
5. 选择插件目录

#### 方式二：打包安装
1. 在 `chrome://extensions/` 页面
2. 点击"打包扩展程序"
3. 选择插件根目录
4. 生成 `.crx` 文件（需要先创建密钥）

### 2. 配置插件

#### 第一步：获取认证信息

**方式A：个人访问令牌（推荐）**

1. 访问飞书开放平台：https://open.feishu.cn/app
2. 进入"用户管理后台"（需管理员权限）
3. 开启开发者模式
4. 在开发者设置中生成个人访问令牌
5. 复制令牌备用

**方式B：企业自建应用**

1. 在飞书开放平台创建企业自建应用
2. 记录 App ID 和 App Secret
3. 配置权限：
   - `bitable:app`（读写多维表格）
   - `bitable:record`（创建记录）
   - `bitable:record:readonly`（查看记录）
4. 发布应用并添加为表格协作者

#### 第二步：获取表格参数

1. 打开要保存到的飞书多维表格
2. 从浏览器地址栏复制参数：

```
https://xxx.feishu.cn/base/APP_TOKEN?table=TABLE_ID
```

- `APP_TOKEN`：app_token
- `TABLE_ID`：table_id

**示例：**
```
URL: https://xxx.feishu.cn/base/bascnAbcDef?table=tblXyz123
App Token: bascnAbcDef
Table ID: tblXyz123
```

#### 第三步：创建表格字段

在多维表格中创建以下字段（字段类型均为"文本"）：

| 字段名称 | 字段类型 | 说明 |
|---------|---------|------|
| 内容 | 多行文本 | 保存选中的网页文本 |
| 标题 | 单行文本 | 网页标题 |
| 网址 | 单行文本 | 网页URL |
| 创建时间 | 日期 | 保存时间 |
| 备注 | 多行文本 | 附加备注（可选）|

#### 第四步：配置插件

1. 点击插件图标，选择"设置"或点击顶部"⚙️ 配置"
2. 选择认证方式：
   - 个人访问令牌：粘贴令牌
   - 自建应用：填写 App ID 和 App Secret
3. 填写 App Token 和 Table ID
4. 确认字段映射关系
5. 点击"测试连接"验证配置
6. 点击"保存设置"

## 📖 使用指南

### 基本操作

#### 方法1：网页选择工具栏

1. 在网页上选择要保存的文本（至少2个字符）
2. 工具栏会自动出现在选中文本上方
3. 点击"📤 转存飞书"按钮
4. 在弹窗中可编辑标题和备注
5. 点击"保存到飞书"

#### 方法2：右键菜单

1. 选择网页上的文本
2. 右键点击选中的文本
3. 选择"保存到飞书多维表格"

#### 方法3：快捷键

- **Ctrl + Shift + F**：快速保存选中文本到飞书
- **Ctrl + Shift + C**：复制选中文本到剪贴板
- **Esc**：取消选择并隐藏工具栏

#### 方法4：扩展弹窗

1. 点击浏览器工具栏上的插件图标
2. 在弹窗中确认已选文本
3. 修改标题和备注（可选）
4. 点击"保存到飞书"

### 高级功能

#### 批量保存

通过重复选择文本并多次保存，实现批量保存功能。后台自动使用飞书的batch_create API，高效处理多个记录。

#### 字段映射

在插件设置中可以自定义字段映射关系：

```javascript
默认映射：
- 内容 → 内容
- 标题 → 标题
- 网址 → 网址
- 创建时间 → 创建时间
- 备注 → 备注
```

支持修改为任意多维表格中的字段名称。

## 🔧 开发说明

### 项目结构

```
├── manifest.json          # 插件配置文件
├── popup.html             # 插件弹窗界面
├── popup.js               # 弹窗逻辑
├── options.html           # 设置页面
├── options.js             # 设置逻辑
├── background.js          # 后台脚本（API调用）
├── content.js             # 内容脚本（网页交互）
├── icons/                 # 插件图标
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   └── icon-128.png
└── README.md              # 说明文档
```

### 核心模块

#### 1. Content Script (content.js)

负责网页端的交互：
- 监听文本选择事件
- 显示选择工具栏
- 高亮选中的文本
- 发送消息到后台

#### 2. Background Script (background.js)

负责后端逻辑：
- 飞书API调用
- 认证管理
- 数据格式化
- 错误处理

#### 3. Popup & Options

负责用户界面：
- 显示选中文本
- 配置管理
- 测试连接
- 状态反馈

### API 接口

#### 创建记录

```http
POST https://open.feishu.cn/open-apis/bitable/v1/apps/{app_token}/tables/{table_id}/records

Headers:
  Authorization: Bearer {tenant_access_token}
  Content-Type: application/json

Body:
{
  "fields": {
    "内容": "选中的网页文本",
    "标题": "网页标题",
    "网址": "https://example.com",
    "创建时间": 1704067200000  // 毫秒时间戳
  }
}
```

#### 获取访问令牌

```http
POST https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal

Body:
{
  "app_id": "cli_xxxxxxxxxxxxx",
  "app_secret": "xxxxxxxxxxxxxxxxxxxxxx"
}
```

响应：
```json
{
  "code": 0,
  "msg": "success",
  "tenant_access_token": "t-xxxxxxxxxx",
  "expire": 7200
}
```

## 🔒 安全说明

1. **凭证安全**：
   - 个人访问令牌和App Secret仅在浏览器本地存储
   - 不会在日志或网络请求中泄露

2. **权限最小化**：
   - 仅需读写多维表格权限
   - 不访问其他飞书数据

3. **网络传输**：
   - 所有API请求通过HTTPS加密
   - 令牌通过Authorization头传输

## 📝 常见问题

### Q1: 测试连接失败怎么办？

**A:** 检查以下几点：
1. 凭证是否正确（个人访问令牌或App ID/Secret）
2. App Token和Table ID是否正确
3. 应用是否有足够权限（bitable:app等）
4. 应用是否被添加为表格协作者

### Q2: 保存时报错"字段不存在"？

**A:** 检查字段映射，确保字段名称与表格列名完全一致（包括大小写和空格）。

### Q3: 文本长度限制是多少？

**A:** 文本字段默认限制为50,000字符，超出会被自动截断。

### Q4: 一天可以保存多少条记录？

**A:** 飞书API默认限制为100次/秒，批量接口（batch_create）单次最多500条记录。

### Q5: 支持哪些浏览器？

**A:** 基于Chrome扩展API开发，支持Chrome、Edge、Brave等Chromium内核浏览器。

## 🐛 错误排查

### 常见错误代码

| 错误码 | 说明 | 解决方案 |
|--------|------|----------|
| 9401 | 权限不足 | 检查应用权限设置 |
| 9404 | 表格不存在 | 确认App Token和Table ID |
| 300001 | 字段类型不匹配 | 检查字段映射配置 |
| 9999 | 凭证无效 | 重新生成个人访问令牌 |

### 调试方法

1. 打开插件的背景页日志：`chrome://extensions/` -> 插件卡片 -> "Service Worker"
2. 查看网络请求：在后台脚本中添加调试日志
3. 测试API：使用飞书开放平台在线调试台

## 📄 版本历史

- **v1.0.0** (2025-01-14)
  - 初始版本发布
  - 支持文本剪藏和保存到飞书多维表格
  - 双认证方式支持（个人令牌/App凭证）
  - 自定义字段映射
  - 快捷键操作

## 🤝 贡献

欢迎提交Issue和Pull Request！

## 📄 许可证

MIT License

## 🔗 相关链接

- [飞书开放文档](https://open.feishu.cn/document)
- [多维表格API](https://open.feishu.cn/document/server-docs/docs/bitable-v1/app-table-record/batch_create)
- [飞书开放平台](https://open.feishu.cn/app)

## 💬 反馈

如有问题或建议，请通过以下方式联系我们：
- 提交GitHub Issue
- 发送邮件至开发者邮箱

---

**最后更新**：2025-01-14
**版本**：v1.0.0
