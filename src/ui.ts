import {
  type IconNode,
  FolderOpen,
  ChevronDown,
  Play,
  Download,
  FileText,
  Video,
  Plus,
  ImagePlus,
  Images,
  SlidersHorizontal,
  Scan,
  RotateCcw,
  Replace,
  Minus,
  Maximize,
  Pencil,
  CheckCheck,
  FolderPlus,
  FileUp,
  FileDown,
  Sparkles,
  GripVertical,
  Ellipsis,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  MousePointer2,
  Layers,
  Undo2,
  Redo2,
  ScanLine,
  ShieldCheck,
  Check,
} from "lucide";
import { sides, maskStyles } from "./core";
export function icon(nodes: IconNode, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${nodes
    .map(
      ([t, attrs]) =>
        "<" +
        t +
        " " +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("")}</svg>`;
}
function btn(id: string, node: IconNode, title: string, only = false) {
  return `<button id="${id}" title="${title}" aria-label="${title}">${icon(node)}${only ? "" : title}</button>`;
}
export const rowTemplate = `${icon(GripVertical, 16)}<img alt=""><div><small></small><b></b></div><button aria-label="步骤菜单">${icon(Ellipsis, 17)}</button>`;
export const handles = ["nw", "ne", "se", "sw", "n", "e", "s", "w"]
  .map((d) => '<em data-dir="' + d + '"></em>')
  .join("");
export const ui = `
<header>
<div class="brand"><img width="36" src="./logo.svg" alt="">点这里</div>
<div class="name"><input aria-label="项目名称" id="name" maxlength="80" placeholder="未命名教程"><label for="name">${icon(Pencil, 15)}</label></div>
<small id="saved">${icon(CheckCheck, 16)}<span>本地已保存</span></small>
<div class="spacer"></div>
<button id="files">${icon(FolderOpen)} 项目 ${icon(ChevronDown, 14)}</button>
${btn("play", Play, "试玩")}
<div class="exports"><button id="export">${icon(Download)} 导出 HTML</button><button id="formats" title="更多导出格式" aria-label="更多导出格式" aria-expanded="false" aria-controls="formatsMenu">${icon(ChevronDown, 16)}</button></div>
</header>
<aside>
<h2>${icon(Layers)} 教程步骤 <small id="count"></small><div class="spacer"></div>${btn("plus", Plus, "添加截图", true)}</h2>
<div id="list"></div>
<button id="add">${icon(ImagePlus, 24)}<b>添加截图</b><small>多选或拖入，按文件名排序</small></button>
</aside>
<main>
<div class="toolbar">${icon(Images)}<b id="number"></b><div class="spacer"></div><button id="privacy" aria-pressed="false">${icon(ShieldCheck)}隐私打码<span></span></button>${btn("replace", Replace, "替换截图")}<i></i>${btn("undo", Undo2, "撤销", true)}${btn("redo", Redo2, "重做", true)}</div>
<div id="maskTools" hidden>
<select id="maskSelect" aria-label="选择隐私框"></select>
<select id="maskStyle" aria-label="打码样式">${Object.entries(maskStyles)
  .map(([key, label]) => '<option value="' + key + '">' + label + "</option>")
  .join("")}</select>
${btn("removeMask", Trash2, "删除隐私框", true)}
<div class="spacer"></div>${btn("finishMasks", Check, "完成")}
</div>
<section id="work">
<div id="viewport"><div id="frame"><div id="box">${handles}</div><div id="maskBoxes"></div></div></div>
<button id="empty">${icon(ImagePlus, 30)} 选择或拖入截图，开始制作</button>
<div class="dock">${btn("minus", Minus, "缩小", true)}<button id="zoom" title="重置缩放">100%</button>${btn("more", Plus, "放大", true)}<i></i>${btn("fit", Maximize, "适应画布", true)}</div>
</section>
<div class="help">${icon(MousePointer2, 16)}<span></span></div>
</main>
<aside id="settings">
<h2>${icon(SlidersHorizontal)} 步骤设置</h2>
<fieldset>
<label>步骤标题<input id="title" maxlength="100" placeholder="输入步骤标题"></label>
<label>引导提示<textarea id="hint" maxlength="500" placeholder="告诉用户下一步怎么做"></textarea></label>
<div>气泡位置<div class="sides">${sides.map((v, i) => "<button>" + icon([Sparkles, ArrowUp, ArrowDown, ArrowLeft, ArrowRight][i], 15) + v + "</button>").join("")}</div></div>
<label>点错提示<textarea id="error" maxlength="300" placeholder="请点击高亮区域"></textarea></label>
<h2>${icon(Scan)} 热点区域<div class="spacer"></div>${btn("reset", RotateCcw, "重置")}</h2>
<div class="coords">${["x", "y", "w", "h"].map((v, i) => '<label title="' + ["横坐标", "纵坐标", "宽度", "高度"][i] + '">' + v.toUpperCase() + '<input type="number" step="0.1" min="0" max="100" id="' + v + '">%</label>').join("")}</div>
</fieldset>
</aside>
<nav id="formatsMenu" hidden>
${btn("markdown", FileText, "导出图文文档")}
<button id="video">${icon(Video)} 导出视频 <small>WebM</small></button>
<label class="videoLabel">节奏<select id="tempo"><option value="standard">标准 · 3.2 秒/步</option><option value="fast">快速 · 1.8 秒/步</option></select></label>
</nav>
<dialog aria-labelledby="task"><h2 id="task"></h2><p role="status"></p><progress></progress><button id="cancel">取消导出</button></dialog>
<nav id="project" hidden>${btn("new", FolderPlus, "新建项目")}${btn("import", FileUp, "导入 JSON")}${btn("json", FileDown, "导出 JSON")}${btn("demo", ScanLine, "载入演示项目")}</nav>
<nav id="actions" hidden>${btn("up", ArrowUp, "上移")}${btn("down", ArrowDown, "下移")}${btn("copy", Copy, "复制步骤")}${btn("delete", Trash2, "删除步骤")}</nav>
<input hidden id="picker" type="file"><output hidden></output>
<iframe title="互动试玩" sandbox="allow-scripts" hidden></iframe>`;
