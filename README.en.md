# lecture-engine

A renderer for mathematics lectures: scripts are converted into playable formula animations.

## Problem

The bottleneck in mathematics video is not typesetting but timing: the order, emphasis and narration alignment of formulas usually require frame-by-frame manual adjustment.

## Method

A script is organized into acts. Each act declares symbols, formulas and emphasis order; the engine converts the declaration into a timeline, and formulas are typeset with KaTeX.

| Component | Responsibility |
|---|---|
| `episode.js` | Acts and timeline |
| `data/*.js` | Episode content: symbols, formulas, assertions |
| `lecture.css` | Lecture stage styling |
| `katex/` | Formula typesetting |

## Usage

Open `lecture.html` directly in a browser, or serve it locally:

```bash
python -m http.server 8080
# http://localhost:8080/lecture.html
```

## Status

Prototype. Developed as the rendering component of *The Skipped Step* EP01.

## License

MIT. KaTeX follows its original license (MIT).
