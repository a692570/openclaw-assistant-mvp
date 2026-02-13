# OpenClaw Desktop Assistant MVP

一个结合 Live2D 和 OpenClaw 的智能桌面助手最小可行版本。

## 功能特性

- ✅ Electron 桌面应用
- ✅ 简洁的 UI 界面
- ✅ 语音输入支持（按住说话）
- ✅ 模拟 OpenClaw 数据
- ✅ 邮件查询
- ✅ 日程查询
- ✅ 快捷操作按钮
- ✅ **电话拨打功能** (Telnyx/ClawdTalk 集成)

## 电话功能 (Telnyx/ClawdTalk)

本助手现已集成 Telnyx WebRTC 电话服务，支持：

- 📞 **拨打电话**: 通过 SIP/WebRTC 拨打任意电话号码
- 📱 **接听来电**: 在您的 Telnyx 号码上接听来电
- 🔢 **DTMF 支持**: 通话中发送按键音（IVR 导航）
- 🔇 **通话控制**: 静音、挂断、通话时长显示

详见 [TELNYX_SETUP.md](./TELNYX_SETUP.md) 获取配置说明。

## 项目结构

```
openclaw-assistant-mvp/
├── electron/           # Electron 主进程
│   ├── main.js        # 应用入口
│   ├── preload.js     # 预加载脚本
│   └── telnyx-service.js  # Telnyx 电话服务
├── public/            # 前端资源
│   ├── index.html     # 主页面
│   ├── styles.css     # 样式
│   ├── app.js         # 应用逻辑
│   └── phone-ui.js    # 电话 UI 控制
└── package.json       # 项目配置
```

## 安装和运行

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 到 `.env` 并填写配置：

```bash
cp .env.example .env
```

必要配置：
- `DEEPGRAM_API_KEY`: 语音识别 API（获取地址: https://console.deepgram.com/）
- `MINIMAX_API_KEY` 和 `MINIMAX_GROUP_ID`: 语音合成 API

电话功能配置（可选）：
- `TELNYX_SIP_USERNAME` / `TELNYX_SIP_PASSWORD`: Telnyx SIP 凭证
- `TELNYX_CALLER_ID`: 您的 Telnyx 电话号码

### 3. 运行应用

```bash
npm start
```

或者以开发模式运行（会打开开发者工具）：

```bash
npm run dev
```

## 使用说明

1. **语音输入**: 按住麦克风按钮说话，松开后自动识别
2. **快捷按钮**: 点击"邮件"或"日程"按钮快速查询
3. **窗口控制**: 右上角可以最小化或关闭窗口
4. **拖动窗口**: 在窗口任意位置拖动（除了按钮区域）

## 支持的命令

- "今天有什么邮件" / "邮件"
- "今天的日程安排" / "日程" / "汇报"

## 下一步计划

- [ ] 集成真实的 OpenClaw API
- [ ] 添加 Live2D 角色
- [ ] 增强语音识别准确度
- [ ] 添加更多命令支持
- [ ] 主动提醒功能
- [ ] 自定义角色形象

## 技术栈

- Electron 28
- Web Speech API (语音识别)
- 原生 HTML/CSS/JavaScript

## 注意事项

- 语音识别需要麦克风权限
- 目前使用模拟数据，未连接真实 OpenClaw
- 仅在 macOS 和 Windows 上测试
