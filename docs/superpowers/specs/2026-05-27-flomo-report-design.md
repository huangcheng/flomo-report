# Flomo 数据报告 - 设计方案

## 日期：2026-05-27

## 1. 项目概述

生成一份基于 Kami 设计系统的 flomo 数据报告 HTML 页面，展示用户从最早记录到当前时间的笔记统计、时间分析和内容分析。

## 2. 技术架构

```
flomo-report/
├── scripts/
│   └── fetch-flomo.js          # MCP 桥接脚本：调用 flomo API 获取数据
├── data/
│   └── flomo-data.json         # 原始数据缓存（本地存储，不提交）
├── report.html                 # 最终报告文件（Kami Long Doc 风格）
├── .env.example                # Token 配置模板
└── .gitignore
```

## 3. 数据流

1. 用户设置 `FLOMO_TOKEN` 环境变量
2. 运行 `node scripts/fetch-flomo.js`
3. 脚本通过 HTTP 调用 flomo MCP API（streamable-http）
4. 获取所有 memo 数据，保存为 `data/flomo-data.json`
5. `report.html` 直接读取 `data/flomo-data.json` 并渲染图表

### 3.1 flomo MCP API 调用

```javascript
POST https://flomoapp.com/mcp
Headers:
  Authorization: Bearer ${FLOMO_TOKEN}
  Content-Type: application/json

Body:
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "get_memos",
    "arguments": {}
  }
}
```

## 4. 报告内容结构

### 封面
- 标题：Flomo 数据报告
- 副标题：从 [最早日期] 至 [当前日期]
- 4 个统计概览卡片

### 第一部分：统计概览
- 总笔记数、总字数、总标签数、运行天数
- 月度笔记数量统计表格

### 第二部分：时间分析
- 折线图：每日笔记数量趋势
- 柱状图：每月笔记数量对比
- 活跃时段热力图（24h × 7d）

### 第三部分：内容分析
- TOP 15 标签列表
- 标签使用频率环形图
- 最长笔记、平均字数、最活跃日期

## 5. 视觉设计（Kami 设计系统）

- **画布**：`#f5f4ed` 温暖羊皮纸
- **强调色**：`#1B365D` 墨蓝色
- **字体**：中文衬线体（TsangerJinKai02 → Source Han Serif SC → Georgia）
- **图表**：Kami 原生 SVG 图表（内联 SVG）
- **布局**：Kami Long Doc 模板结构

## 6. 安全措施

- Token 通过环境变量 `FLOMO_TOKEN` 传入
- `.env` 加入 `.gitignore`
- 提供 `.env.example` 模板
- 脚本中绝不打印或暴露 token

## 7. 生成流程

```bash
# 1. 设置 token
export FLOMO_TOKEN="your-token"

# 2. 获取数据
node scripts/fetch-flomo.js

# 3. 打开 report.html 查看报告
```

## 8. 输出格式

- 纯 HTML 文件（无 PDF）
- 单文件可离线打开
- 图表使用内联 SVG
- 数据内联在 HTML 中（从 JSON 读取后嵌入）
