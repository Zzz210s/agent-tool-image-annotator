# agent-tool-image-annotator

独立截图标注 CLI，供 agent 通过命令行直接调用。

- 依赖：Node.js >= 18；安装依赖后即可离线运行
- 运行方式：每次调用启动一个临时 Node 进程，执行完退出
- **不注册 MCP、不常驻进程**，只在调用时把命令行输出写入会话
- 引擎：基于 [image-annotator-mcp](https://github.com/vapvarun/image-annotator-mcp) v1.2.0 的 `annotate.js`（MIT），已移除 `server.js` 和 MCP SDK，并修复中文/全角文字宽度估算问题

## 安装

```bash
git clone https://github.com/Zzz210s/agent-tool-image-annotator.git
cd agent-tool-image-annotator
npm ci
```

也可以直接在 GitHub 页面下载 ZIP 后运行 `npm ci`。

## 快速开始

入口：

```bash
node ./bin/annotate-shot.js <input> <output> --spec <spec.json>
```

或直接使用 `--annotations` 内联 JSON：

```bash
node ./bin/annotate-shot.js \
  screenshot.png annotated.png \
  --theme documentation \
  --annotations '[{"type":"marker","x":200,"y":100,"number":1},{"type":"callout","x":420,"y":140,"text":"中文气泡不会溢出","pointer":"left"}]'
```

Windows CMD / PowerShell 也可以使用：

```bat
.\bin\annotate-shot.cmd screenshot.png annotated.png --spec spec.json
```

查看帮助：

```bash
node ./bin/annotate-shot.js --help
```

输出示例：

```
✓ annotated.png · 1200x700 · 2 annotations · scale 1
```

加 `--json` 只输出一行 JSON：

```json
{"outputPath":"annotated.png","width":1200,"height":700,"annotationCount":2,"scale":1}
```

输出目录不存在会自动创建；输出路径不能与输入相同。

## Spec 文件

Spec 可以是标注数组，也可以是带全局选项的对象：

```json
{
  "theme": "documentation",
  "margin": 24,
  "frame": {
    "padding": 40,
    "browserBar": true
  },
  "annotations": [
    {
      "type": "callout",
      "x": 420,
      "y": 140,
      "text": "第一行\n第二行",
      "pointer": "left"
    }
  ]
}
```

- `--spec -` 可从 stdin 读取
- `--theme`、`--scale`、`--margin`、`--frame` 等命令行参数会覆盖 spec 中的同名设置
- 坐标为**原始输入图片的像素坐标**；加 `margin` 后坐标不需要手动加偏移
- 文本换行用 JSON 字符串中的 `\n`

## 命令行选项

| 选项 | 说明 |
|---|---|
| `--spec <file>` | Spec JSON 文件路径；`-` 表示 stdin |
| `--annotations <json>` | 内联标注 JSON 数组，覆盖 spec 中的 annotations |
| `--theme <name>` | `documentation`、`tutorial`、`bugReport`、`highlight` |
| `--scale <n>` | 覆盖自动标注缩放（默认按图片宽度自动计算，范围 1–2.5） |
| `--margin <px>` | 在图片四周加留白，标注坐标仍按原图计算 |
| `--matte <color>` | 留白背景色，默认 `#FFFFFF` |
| `--frame` / `--no-frame` | 开启或关闭卡片边框 |
| `--browser-bar` / `--no-browser-bar` | 卡片顶部增加/取消浏览器栏 |
| `--frame-padding <px>` | 卡片内边距 |
| `--frame-bg <color>` | 卡片背景色 |
| `--frame-radius <px>` | 卡片圆角 |
| `--no-frame-shadow` | 关闭卡片阴影 |
| `--downscale <n>` | 标注完成后按比例缩放宽度（如 `0.5`） |
| `--format <png\|webp\|jpeg>` | 输出格式；省略时按输出扩展名推断，默认 png |
| `--quality <1-100>` | webp/jpeg 质量，默认 90 |
| `--json` | 输出一行 JSON 结果 |

## 标注类型

坐标单位均为像素；`from`/`to` 使用 `[x, y]` 数组。

### `marker`（别名 `number`）

带阴影的编号圆点：

```json
{"type":"marker","x":200,"y":100,"number":1,"color":"red","size":32,"style":"filled"}
```

- `style`: `filled` | `outline` | `badge`
- 可选 `target: [x, y]`、`offset: [dx, dy]`、`leader: true`，让编号避开目标并画引导线

### `arrow`

```json
{"type":"arrow","from":[200,100],"to":[350,150],"color":"primary","strokeWidth":5,"style":"solid","headStyle":"filled"}
```

- `style`: `solid` | `dashed`
- `headStyle`: `filled` | `open`

### `curved-arrow`（别名 `curvedArrow`）

```json
{"type":"curved-arrow","from":[200,100],"to":[350,150],"curve":50,"color":"primary"}
```

### `callout`

带指向箭头的对话框，支持中文自动算宽：

```json
{"type":"callout","x":420,"y":140,"text":"第一行\n第二行","pointer":"left","color":"primary","background":"white","fontSize":18}
```

- `pointer`: `top` | `bottom` | `left` | `right`
- `width` 可显式指定总宽度；省略时按文字实际估算宽度
- `shadow`: 布尔值；`handwriting`: 布尔值（手写字体，默认关闭）

### `rect`（别名 `rectangle`、`box`）

```json
{"type":"rect","x":100,"y":80,"width":300,"height":120,"color":"red","strokeWidth":4,"fill":"none","cornerRadius":12,"style":"solid"}
```

- `style`: `solid` | `dashed`
- `fill` 可填颜色或 `none`；用不透明 `fill` 可以遮住敏感内容

### `circle`

```json
{"type":"circle","x":200,"y":150,"radius":40,"color":"red","strokeWidth":4,"fill":"none","style":"solid"}
```

### `label`（别名 `text`）

```json
{"type":"label","x":100,"y":80,"text":"中文标签","color":"darkGray","fontSize":18,"fontWeight":"600","background":"white","padding":10,"cornerRadius":8}
```

- `background` 省略时绘制白色描边光晕以保证可读性
- 中文/全角文字背景宽度已修正

### `highlight`

```json
{"type":"highlight","x":100,"y":80,"width":300,"height":120,"color":"yellow","opacity":0.35,"cornerRadius":4}
```

### `blur`

```json
{"type":"blur","x":100,"y":80,"width":300,"height":120,"intensity":8}
```

> ⚠️ `blur` 是 SVG 高斯模糊叠加层，仅是视觉遮挡，**不能保证不可逆脱敏**。涉及密码、密钥、个人信息时，请用不透明 `rect` 覆盖（例如 `{"type":"rect","x":...,"y":...,"width":...,"height":...,"fill":"#000000","color":"#000000"}`），并确认最终图片中内容不可见。

### `connector`（别名 `line`）

```json
{"type":"connector","from":[200,100],"to":[350,150],"color":"gray","strokeWidth":3,"style":"dashed"}
```

### `icon`

```json
{"type":"icon","x":200,"y":100,"icon":"check","color":"green","size":28}
```

- `icon`: `check`、`x`、`warning`、`info` 等（也支持 `checkmark`、`cross`、`!`、`i`）

### `spotlight`（别名 `focus`）

```json
{"type":"spotlight","target":[600,350],"width":180,"height":90,"shape":"rect","dim":0.6}
```

- `shape`: `rect` | `ellipse` | `circle`
- 可用 `target: [x, y]` 居中，也可用 `x/y/width/height` 指定区域
- `dim`、`color`、`padding`、`cornerRadius`、`feather` 可调

## 主题与颜色

内置主题：`documentation`、`tutorial`、`bugReport`、`highlight`。

可用颜色名：

`red`、`orange`、`yellow`、`green`、`blue`、`purple`、`pink`、`cyan`、`teal`、`white`、`black`、`gray`、`lightGray`、`darkGray`、`success`、`warning`、`error`、`info`、`primary`、`secondary`、`accent`；也支持 `#RRGGBB` 十六进制颜色。

## 中文宽度修复说明

上游 `annotate.js` 使用 `字符数 × 字号 × 0.6` 估算文字宽度，中文/全角字符实际约 `1em`，会导致气泡和标签背景截断。本项目做了以下修改：

- 新增 `estimateTextWidth()`，区分全角/CJK、Emoji、空格、数字、大小写拉丁字母和标点
- `callout` 与 `label` 的宽度计算统一改用该函数
- 默认字体栈保持 `system-ui, -apple-system, 'Segoe UI', Roboto, ...`，Windows 中文自动回退到系统 CJK 字体

## 已知限制

- 每次调用重新加载 `sharp`，单次执行有约几百毫秒启动开销；这是为了不常驻进程
- 文字宽度是估算值，极端字体或很长的英文标题建议加 `margin` 或显式 `callout.width`
- 当前封装只暴露标注、留白、卡片边框和缩放，不包含上游 MCP 服务
- 运行时不依赖网络；依赖通过 `npm ci` 安装到本地 `node_modules`

## Pi Skill

已提供 `SKILL.md` 模板和安装脚本，触发名称为 `screenshot-annotator`：当生成交付型截图或需要标注时，会指示 agent 立即调用本 CLI。

```bash
python scripts/install_skill.py
```

默认安装到 `~/.pi/agent/skills/screenshot-annotator/SKILL.md`（Windows 为 `%USERPROFILE%\.pi\agent\skills\screenshot-annotator\SKILL.md`）。

## 目录结构

```
agent-tool-image-annotator/
├── annotate.js              # 上游渲染引擎（含中文宽度修复）
├── bin/
│   ├── annotate-shot.js     # 推荐入口（支持 --spec）
│   └── annotate-shot.cmd    # Windows 批处理入口
├── package.json
├── package-lock.json
├── .gitignore
├── README.md
├── SKILL.md                 # Pi skill 模板
├── scripts/install_skill.py # 渲染绝对路径并安装 skill
├── NOTICE.md
└── LICENSE                  # 上游 MIT 许可证
```

`node_modules/` 由 `npm ci` 生成，不纳入版本控制。
