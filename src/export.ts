import runtime from "./player.js?raw";
import css from "./player.css?raw";
import { inlineData, type Project } from "./core";

export function html(p: Project, preview = false) {
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>点这里</title><style>${css}</style></head>
<body>
<header><svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#6355f5"/><path fill="white" d="M13 12Q12 11 12 14L17 32 21 25 27 31 31 27 25 21 32 18Z"/><path stroke="white" stroke-width="2.5" stroke-linecap="round" d="M9 9l-2-2m10 2 1-4M9 17l-4 1"/></svg><strong></strong><span id="counter"></span><button id="view" title="切换视角 (F)"></button>${preview ? '<button id="close" title="退出试玩 (Esc)">退出试玩</button>' : ""}</header>
<progress></progress>
<main><div id="stage"><img alt="教程截图" draggable="false"><button id="hit" aria-label="点击高亮区域"></button></div>
<article aria-live="polite"><small></small><b></b><div></div></article>
<div id="done" hidden><h1>✓ 教程已完成</h1><button>再玩一次</button></div>
</main>
<footer><button id="prev" title="上一步 (←)">← 上一步</button><span>模拟交互教程 · 不会改动真实软件</span><button id="reset" title="重玩 (R)">↻ 重玩</button></footer>
<script id="project" type="application/json">${inlineData(p)}</script>
<script>${runtime}</script></body></html>`;
}
