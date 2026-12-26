---
name: screenshot-annotator
description: 截图生成后立即调用本地 annotate-shot CLI 的标准流程。当任务需要截屏、生成或编辑截图、给截图加编号/箭头/框/中文气泡/标签/聚光灯、制作教程或 bug 报告配图、或准备 Markdown 截图插图时使用；所有交付给用户、文档或 issue 的截图都应通过该 CLI 输出。
---

# 截图标注工具（screenshot-annotator）

本 skill 使用独立的本地 CLI 处理截图，**不依赖 MCP、不常驻进程**，每次调用结束即释放内存。

- 工具根目录：`{{TOOLKIT_ROOT}}`
- 主入口：`{{TOOLKIT_ROOT}}\bin\annotate-shot.js`
- 使用说明与完整标注字段：`{{TOOLKIT_ROOT}}\README.md`

## 何时调用

1. **交付型截图必须调用**：只要生成了给用户、Markdown 文档、教程、issue、PR 或最终回复使用的截图，截图落盘后立即调用 `annotate-shot` 生成最终图，不要直接交付未经过该 CLI 的原始截图。
2. 用户要求对图片做标注、加箭头/框/编号/文字、遮挡敏感信息时，也使用该 CLI。
3. 仅为内部查看页面而截、不交付的临时截图，可不调用。
4. 没有任何标注需要时，仍然调用 CLI 并传入 `"annotations": []`，按需加 `--margin` 或 `--frame`，保证交付图片都经过统一流程。

## 硬性规则

- **不覆盖原始截图**：输入和输出必须是不同文件；原始截图保留。
- **先截原始图，再标注**：先得到 `raw.png`，再输出到最终路径，例如 `annotated.png`。
- 坐标使用**原始截图的像素坐标**；添加 `--margin` 不会改变标注坐标。
- 中文文字必须使用 `\n` 显式换行；气泡/标签宽度估算已修复，但超长文本仍建议拆行或留白。
- 最后必须用图片读取工具检查输出：确认标注指向正确、文字完整、没有遮挡关键内容。
- 敏感内容不要依赖 `blur`：它是视觉叠加，不保证不可逆；用不透明 `rect`（`fill: "#000000"`）覆盖。
- 如果截图用于 Markdown：先按 `md-generation-standard` 的目录规范放到 `<md所在目录>/_image/<md名>/`，再执行后续压缩/内嵌流程。

## 标准命令

```bash
node "{{TOOLKIT_ROOT}}\bin\annotate-shot.js" "raw.png" "annotated.png" --spec "spec.json"
```

也可以内联传标注：

```bash
node "{{TOOLKIT_ROOT}}\bin\annotate-shot.js" "raw.png" "annotated.png" \
  --theme documentation \
  --annotations '[{"type":"marker","x":200,"y":100,"number":1}]'
```

Windows CMD / PowerShell 也可用：

```bat
"{{TOOLKIT_ROOT}}\bin\annotate-shot.cmd" raw.png annotated.png --spec spec.json
```

`spec.json` 可放在临时任务目录 `%TEMP%\pi-temp\<task-name>\`，任务结束后清理临时目录；最终成品图放到目标目录。

## Spec 速查

可以是标注数组，也可以带全局选项：

```json
{
  "theme": "documentation",
  "margin": 24,
  "frame": { "padding": 36, "browserBar": true },
  "annotations": [
    { "type": "marker", "x": 200, "y": 100, "number": 1 },
    { "type": "arrow", "from": [230, 100], "to": [360, 150] },
    { "type": "callout", "x": 420, "y": 140, "text": "中文说明", "pointer": "left" },
    { "type": "rect", "x": 700, "y": 300, "width": 160, "height": 80, "fill": "#000000", "color": "#000000" }
  ]
}
```

常用标注类型：

- `marker` / `number`：编号圆点，`x,y,number,color,size,style`
- `arrow`：直线箭头，`from,to,color,strokeWidth,style`
- `curved-arrow`：曲线箭头，`from,to,curve,color`
- `callout`：带指向尖角的文字气泡，`x,y,text,pointer`，`pointer` 为 `top|bottom|left|right`；`x,y` 是尖角指向的位置
- `rect` / `rectangle` / `box`：矩形框，`x,y,width,height,color,strokeWidth,fill,cornerRadius,style`
- `circle`：圆框，`x,y,radius,color,strokeWidth,fill,style`
- `label` / `text`：文字标签，`x,y,text,color,fontSize,background,padding`
- `highlight`：半透明高亮，`x,y,width,height,color,opacity`
- `connector` / `line`：连接线，`from,to,color,style`
- `icon`：图标，`x,y,icon`（`check|x|warning|info`）
- `spotlight` / `focus`：聚光灯，`target:[x,y],width,height,shape,dim` 或 `x,y,width,height`
- `blur`：视觉模糊叠加，`x,y,width,height,intensity`（敏感内容请改用不透明 `rect`）

主题：`documentation`、`tutorial`、`bugReport`、`highlight`。

更多字段、颜色名和限制见 `{{TOOLKIT_ROOT}}\README.md`。

## 常用选项

| 选项 | 用途 |
|---|---|
| `--spec <file>` / `--spec -` | 读取 JSON spec 文件；`-` 从 stdin 读取 |
| `--theme <name>` | 设置主题 |
| `--margin <px>` | 四周留白，坐标系仍是原图 |
| `--matte <color>` | 留白背景色 |
| `--frame` / `--browser-bar` | 卡片边框与浏览器栏 |
| `--downscale <n>` | 输出前按比例缩小宽度 |
| `--format png\|webp\|jpeg` | 输出格式；未指定时按输出扩展名推断 |
| `--json` | 只输出一行 JSON 结果，节省会话上下文 |

## 输出检查

成功时默认输出类似：

```
✓ annotated.png · 1200x700 · 3 annotations · scale 1
```

失败时退出码非 0 且输出 `annotate-shot: ...` 错误信息。标注完成后必须读取最终图片确认效果；若标注位置不准，调整坐标后重新生成，不要直接交付未检查的输出。
