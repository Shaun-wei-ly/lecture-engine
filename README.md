# lecture-engine

数学讲习的渲染引擎：将讲稿转化为可播放的公式动画。

## 问题

数学讲解视频的瓶颈不在排版而在时序：公式的出现顺序、强调与旁白对齐，通常需要逐帧人工调整。

## 方法

讲稿按幕组织。每一幕声明符号、公式与强调顺序，引擎把声明转换为时间轴，公式由 KaTeX 排版。

| 组件 | 职责 |
|---|---|
| `episode.js` | 分幕与时间轴 |
| `data/*.js` | 单集内容：符号、公式、断言 |
| `lecture.css` | 讲习台样式 |
| `katex/` | 公式排版 |

## 用法

直接用浏览器打开 `lecture.html`；或在本地起静态服务器：

```bash
python -m http.server 8080
# http://localhost:8080/lecture.html
```

## 状态

原型阶段，作为《The Skipped Step》EP01 的渲染组件开发。

## 许可

MIT。KaTeX 遵循其原始许可（MIT）。
