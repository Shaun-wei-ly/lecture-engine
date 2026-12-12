# Lecture Engine

A renderer for mathematics lectures: scripts are converted into playable formula animations.

## Problem

The bottleneck in mathematics video is not typesetting but timing: the order, emphasis and alignment of formulas with narration are usually adjusted frame by frame.

## Method

A script is organized into acts. Each act declares symbols, formulas and emphasis order; the engine converts the declaration into a timeline and typesets formulas with KaTeX.

| Component | Responsibility |
|---|---|
| `episode.js` | Acts and timeline |
| `data/*.js` | Episode content: symbols, formulas, assertions |
| KaTeX | Formula typesetting |

## Status

Prototype. Developed as the rendering component of *The Skipped Step*.
