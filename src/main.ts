import "./style.css";
import { ui, rowTemplate, handles } from "./ui";
import {
  clamp,
  copyProject,
  validateProject,
  sortScreenshots,
  type Mask,
  type Step,
  edit,
  reorder,
  step,
  parseProject,
  sides,
  type Project,
  type Rect,
} from "./core";
import { demo } from "./demo";
import { download, restore, save, compress } from "./storage";
import { documentFile } from "./guide";
import { tempos, videoFile, webmType } from "./video";
import { html } from "./export";
import { picture, publishProject, redact, surface } from "./privacy";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const input = (id: string) => $<HTMLInputElement>("#" + id);
const button = (id: string) => $<HTMLButtonElement>("#" + id);
let failed = false;
const draft = await restore()
  .then((p) => p && validateProject(p))
  .catch(() => {
    failed = true;
  });
let p: Project = draft || demo(),
  index = 0,
  zoom = 1;
const current = () => p.steps[index];
$("#app").innerHTML = ui;
const list = $("#list"),
  frame = $("#frame"),
  viewport = $("#viewport"),
  box = $("#box");
let source = new Image();
let toastTimer = 0,
  revision = 0;
function toast(msg: string) {
  const out = $("output");
  out.hidden = false;
  out.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (out.hidden = true), 2600);
}
function persist() {
  const status = $("#saved span"),
    rev = ++revision;
  status.textContent = "保存中…";
  save(p)
    .then(() => {
      if (rev === revision) status.textContent = "本地已保存";
    })
    .catch(() => {
      status.textContent = "保存失败";
      toast("草稿保存失败，请导出 JSON 备份");
    });
}
type Snapshot = { project: Project; index: number };
const undo: Snapshot[] = [],
  redo: Snapshot[] = [];
// Copy mutable fields and share immutable image strings across undo entries.
function snapshot() {
  return {
    project: copyProject(p),
    index,
  };
}
function updateHistory() {
  button("undo").disabled = !undo.length;
  button("redo").disabled = !redo.length;
}
function remember() {
  undo.push(snapshot());
  if (undo.length > 30) undo.shift();
  redo.length = 0;
  updateHistory();
}
function historyMove(from: Snapshot[], to: Snapshot[]) {
  const prev = from.pop();
  if (!prev) return;
  to.push(snapshot());
  p = prev.project;
  index = prev.index;
  refresh();
}
button("undo").onclick = () => historyMove(undo, redo);
button("redo").onclick = () => historyMove(redo, undo);
function size() {
  if (!source.naturalWidth) return;
  const scale =
    zoom *
    Math.min(
      (viewport.clientWidth - 56) / source.naturalWidth,
      (viewport.clientHeight - 42) / source.naturalHeight,
    );
  frame.style.width = source.naturalWidth * scale + "px";
  frame.style.height = source.naturalHeight * scale + "px";
  $("#zoom").textContent = Math.round(zoom * 100) + "%";
}
function changeZoom(n: number) {
  zoom = clamp(n, 0.4, 3);
  size();
  const b = (masking && current()?.masks[selected]?.box) || current()?.box;
  if (b) {
    viewport.scrollLeft =
      frame.offsetLeft +
      (frame.offsetWidth * (b.x + b.w / 2)) / 100 -
      viewport.clientWidth / 2;
    viewport.scrollTop =
      frame.offsetTop +
      (frame.offsetHeight * (b.y + b.h / 2)) / 100 -
      viewport.clientHeight / 2;
  }
}
button("minus").onclick = () => changeZoom(zoom - 0.2);
button("more").onclick = () => changeZoom(zoom + 0.2);
button("zoom").onclick = button("fit").onclick = () => changeZoom(1);
new ResizeObserver(size).observe(viewport);
const keys = ["x", "y", "w", "h"] as const;
function place(el: HTMLElement, b: Rect) {
  Object.assign(el.style, {
    left: b.x + "%",
    top: b.y + "%",
    width: b.w + "%",
    height: b.h + "%",
  });
}
function paint() {
  const b = current().box;
  place(box, b);
  for (const k of keys) input(k).value = String(+b[k].toFixed(2));
}
keys.forEach(
  (k) =>
    (input(k).onchange = () => {
      remember();
      const b = current().box;
      const max = { x: 100 - b.w, y: 100 - b.h, w: 100 - b.x, h: 100 - b.y };
      b[k] = clamp(
        Number(input(k).value),
        k === "x" || k === "y" ? 0 : 1,
        max[k],
      );
      paint();
      persist();
    }),
);
button("reset").onclick = () => {
  remember();
  current().box = step("", "").box;
  paint();
  persist();
};
// Reuse only already redacted thumbnails when the step list is rebuilt.
const thumbs = new WeakMap<
  Step,
  { image: string; masks: string; url: string }
>();
function thumbnail(s: Step, img: HTMLCanvasElement | HTMLImageElement) {
  const ratio = Math.min(1, 240 / Math.max(img.width, img.height));
  const ctx = surface(
    Math.max(1, Math.round(img.width * ratio)),
    Math.max(1, Math.round(img.height * ratio)),
  );
  ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
  const url = ctx.canvas.toDataURL();
  thumbs.set(s, { image: s.image, masks: JSON.stringify(s.masks), url });
  return url;
}
async function showThumbnail(s: Step, thumb: HTMLImageElement) {
  if (!s.masks.length) {
    thumb.src = s.image;
    return;
  }
  const cache = thumbs.get(s);
  if (
    cache &&
    cache.image === s.image &&
    cache.masks === JSON.stringify(s.masks)
  ) {
    thumb.src = cache.url;
    return;
  }
  try {
    const img = await picture(s);
    if (thumb.isConnected) thumb.src = thumbnail(s, img);
  } catch {
    toast("无法显示打码缩略图");
  }
}
function drawScreenshot() {
  const thumb = $<HTMLImageElement>(".row.active img");
  frame.querySelector("#screen")?.remove();
  thumb.removeAttribute("src");
  try {
    const masks = current().masks;
    const visible = masks.length ? redact(source, masks) : source;
    visible.id = "screen";
    visible.setAttribute("aria-label", "当前步骤截图");
    frame.prepend(visible);
    thumb.src = masks.length ? thumbnail(current(), visible) : current().image;
  } catch {
    toast("打码失败，已隐藏截图，请检查图片或重试");
  }
}
let masking = false,
  selected = -1;
const maskSelect = $<HTMLSelectElement>("#maskSelect");
const maskStyle = $<HTMLSelectElement>("#maskStyle");
function maskControls() {
  const masks = current()?.masks ?? [];
  const active = masks[selected];
  $("#privacy span").textContent = masks.length ? String(masks.length) : "";
  button("privacy").setAttribute("aria-pressed", String(masking));
  $("#maskTools").hidden = !masking;
  box.hidden = masking;
  $(".help span").textContent = masking
    ? "拖拽画框，选中后可移动或缩放。敏感文字建议用深色遮罩"
    : "在截图上拖拽框选热点，拖动边框调整大小";
  const layer = $("#maskBoxes");
  layer.replaceChildren();
  if (!masking) return;
  maskSelect.replaceChildren(new Option("＋ 新增框", "-1"));
  masks.forEach((m, i) => {
    maskSelect.add(new Option("隐私框 " + (i + 1), String(i)));
    const el = document.createElement("div");
    el.dataset.mask = String(i);
    el.className = "mask";
    if (i === selected) {
      el.classList.add("selected");
      el.innerHTML = handles;
    }
    place(el, m.box);
    layer.append(el);
  });
  maskSelect.value = String(selected);
  button("removeMask").disabled = !active;
  if (active) maskStyle.value = active.style;
}
function toggleMasks() {
  masking = !masking;
  selected = masking ? current().masks.length - 1 : -1;
  maskControls();
}
button("privacy").onclick = button("finishMasks").onclick = toggleMasks;
maskSelect.onchange = () => {
  selected = Number(maskSelect.value);
  maskControls();
};
maskStyle.onchange = () => {
  const active = current().masks[selected];
  if (!active) return;
  remember();
  active.style = maskStyle.value as Mask["style"];
  drawScreenshot();
  persist();
};
button("removeMask").onclick = () => {
  if (selected < 0) return;
  remember();
  current().masks.splice(selected, 1);
  selected = Math.min(selected, current().masks.length - 1);
  drawScreenshot();
  maskControls();
  persist();
};
let gesture:
  | {
      x: number;
      y: number;
      mode: string;
      box: Rect;
      id: number;
      changed: boolean;
    }
  | undefined;
function point(e: PointerEvent) {
  const r = frame.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * 100) / r.width,
    y: ((e.clientY - r.top) * 100) / r.height,
  };
}
frame.onpointerdown = (e) => {
  if (e.button || gesture || !source.naturalWidth) return;
  const el = e.target as HTMLElement;
  const region = el.closest<HTMLElement>("[data-mask]");
  let mode = el.dataset.dir || (el === box ? "move" : "draw");
  if (masking && region && selected >= 0) {
    selected = Number(region.dataset.mask);
    mode = el.dataset.dir || "move";
    maskControls();
  }
  gesture = {
    ...point(e),
    mode,
    changed: false,
    box:
      masking && mode !== "draw"
        ? current().masks[selected].box
        : current().box,
    id: e.pointerId,
  };
  frame.setPointerCapture(e.pointerId);
};
frame.onpointermove = (e) => {
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  const { x, y } = point(e);
  if (!g.changed) {
    if (Math.hypot(x - g.x, y - g.y) < 0.35) return;
    remember();
    g.changed = true;
    if (masking && g.mode === "draw") {
      selected = current().masks.length;
      current().masks.push({
        style: maskStyle.value as Mask["style"],
        box: g.box,
      });
      maskControls();
    }
  }
  const next = edit(g.box, g.mode, g.x, g.y, x - g.x, y - g.y);
  if (masking) {
    current().masks[selected].box = next;
    place($(".mask.selected"), next);
    drawScreenshot();
  } else {
    current().box = next;
    paint();
  }
};
frame.onlostpointercapture = () => {
  if (gesture) {
    if (gesture.changed) persist();
    gesture = undefined;
  }
};
const positions = document.querySelectorAll<HTMLButtonElement>(".sides button");
function mark() {
  positions.forEach((el, i) =>
    el.setAttribute("aria-pressed", String(current()?.side === sides[i])),
  );
}
positions.forEach(
  (el, i) =>
    (el.onclick = () => {
      remember();
      current().side = sides[i];
      mark();
      persist();
    }),
);
function fieldWidth() {
  input("name").style.width =
    Math.max(
      90,
      Math.min(
        320,
        input("name").value.replace(/[^\x00-\xff]/g, "aa").length * 8 + 10,
      ),
    ) + "px";
}
for (const k of ["name", "title", "hint", "error"] as const) {
  const el = input(k);
  let start = true;
  el.onfocus = () => (start = true);
  el.oninput = () => {
    if (start) {
      remember();
      start = false;
    }
    if (k === "name") {
      p.name = el.value;
      fieldWidth();
    } else current()[k] = el.value;
    if (k === "title")
      $(".row.active b").textContent = el.value || "未命名步骤";
    persist();
  };
}
function hideMenus() {
  button("formats").setAttribute("aria-expanded", "false");
  $("#formatsMenu").hidden = $("#project").hidden = $("#actions").hidden = true;
}
function menu(id: string, anchor: HTMLElement) {
  const node = $("#" + id),
    open = node.hidden;
  hideMenus();
  if (!open) return;
  node.hidden = false;
  const r = anchor.getBoundingClientRect();
  node.style.left =
    clamp(r.right - node.offsetWidth, 6, innerWidth - node.offsetWidth - 6) +
    "px";
  node.style.top =
    Math.min(innerHeight - node.offsetHeight - 8, r.bottom + 6) + "px";
}
document.addEventListener("click", (e) => {
  if (!(e.target as Element).closest("#files,#formats,.videoLabel,.row button"))
    hideMenus();
});
button("files").onclick = () => menu("project", button("files"));
let dragging = -1;
function move(to: number) {
  remember();
  p.steps = reorder(p.steps, index, to);
  index = to;
  refresh();
}
function render() {
  gesture = undefined;
  frame.querySelector("#screen")?.remove();
  source = new Image();
  hideMenus();
  updateHistory();
  input("name").value = p.name;
  fieldWidth();
  $("#count").textContent = String(p.steps.length);
  list.replaceChildren();
  p.steps.forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "row" + (index === i ? " active" : "");
    row.innerHTML = rowTemplate;
    row.tabIndex = 0;
    row.draggable = true;
    const thumb = row.querySelector("img")!;
    if (i !== index || !s.masks.length) showThumbnail(s, thumb);
    row.querySelector("small")!.textContent =
      "步骤 " + String(i + 1).padStart(2, "0");
    row.querySelector("b")!.textContent = s.title || "未命名步骤";
    row.onclick = (e) => {
      const actions = (e.target as Element).closest("button");
      if (index !== i) {
        index = i;
        render();
      }
      if (actions) menu("actions", $(".row.active button"));
    };
    row.onkeydown = (e) => {
      if (e.key === "Enter" && e.target === row) row.click();
    };
    row.ondragstart = (e) => {
      dragging = i;
      e.dataTransfer!.setData("text/plain", String(i));
    };
    row.ondragover = (e) => {
      if (dragging >= 0) {
        e.preventDefault();
        row.classList.add("over");
      }
    };
    row.ondragleave = () => row.classList.remove("over");
    row.ondragend = () => {
      dragging = -1;
      document
        .querySelectorAll(".over")
        .forEach((r) => r.classList.remove("over"));
    };
    row.ondrop = (e) => {
      if (dragging >= 0) {
        e.preventDefault();
        index = dragging;
        dragging = -1;
        move(i);
      }
    };
    list.append(row);
  });
  const active = list.querySelector<HTMLElement>(".active");
  if (active) {
    const rail = list.parentElement!;
    const r = active.getBoundingClientRect(),
      bounds = rail.getBoundingClientRect();
    if (r.left < bounds.left || r.right > bounds.right)
      rail.scrollLeft += r.left - bounds.left - 12;
    if (r.top < bounds.top || r.bottom > bounds.bottom)
      rail.scrollTop += r.top - bounds.top - 12;
  }
  const s = current();
  $("#number").textContent = s
    ? "步骤 " + (index + 1) + " / " + p.steps.length
    : "截图画布";
  for (const id of ["play", "export", "formats", "replace", "privacy"])
    button(id).disabled = !s;
  button("up").disabled = !index;
  button("down").disabled = index === p.steps.length - 1;
  $<HTMLFieldSetElement>("fieldset").disabled = !s;
  for (const k of ["title", "hint", "error"] as const)
    input(k).value = s?.[k] || "";
  mark();
  frame.hidden = $(".dock").hidden = $(".help").hidden = !s;
  $("#empty").hidden = !!s;
  if (!s) masking = false;
  selected = masking ? s.masks.length - 1 : -1;
  maskControls();
  if (!s) return;
  zoom = 1;
  const img = source;
  img.draggable = false;
  img.onload = () => {
    if (source !== img) return;
    if (s.masks.length) drawScreenshot();
    size();
  };
  img.src = s.image;
  if (!s.masks.length) {
    img.id = "screen";
    img.alt = "当前步骤截图";
    frame.prepend(img);
  }
  paint();
  size();
}
function refresh() {
  render();
  persist();
}
button("up").onclick = () => move(index - 1);
button("down").onclick = () => move(index + 1);
button("copy").onclick = () => {
  remember();
  const copy = structuredClone(current());
  p.steps.splice(++index, 0, copy);
  refresh();
};
button("delete").onclick = () => {
  remember();
  p.steps.splice(index, 1);
  index = Math.max(0, Math.min(index, p.steps.length - 1));
  refresh();
  toast("已删除步骤，可撤销");
};
function load(next: Project) {
  if (
    p.steps.length &&
    !confirm("替换当前项目和本地草稿？如需保留，请先导出 JSON。")
  )
    return;
  remember();
  p = next;
  index = 0;
  refresh();
}
button("new").onclick = () =>
  load({ name: "未命名教程", version: 1, steps: [] });
button("demo").onclick = () => load(demo());
const picker = input("picker");
function pick(mode: string) {
  picker.value = "";
  picker.accept =
    mode === "import" ? ".json" : "image/png,image/jpeg,image/webp";
  picker.multiple = mode === "add";
  picker.onchange = () => receive(Array.from(picker.files || []), mode);
  picker.click();
}
let busy = false;
async function receive(files: File[], mode: string) {
  if (!files.length || busy) return;
  busy = true;
  const target = current(),
    project = p;
  try {
    if (mode === "import") {
      const next = parseProject(await files[0].text());
      for (const s of next.steps) {
        const img = new Image();
        img.src = s.image;
        await img.decode();
      }
      load(next);
      return;
    }
    const steps = [];
    for (const f of sortScreenshots(files)) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw Error();
      steps.push(step(await compress(f), f.name.replace(/\.[^.]+$/, "")));
    }
    if (project !== p || (mode === "replace" && !p.steps.includes(target)))
      return;
    remember();
    if (mode === "replace") target.image = steps[0].image;
    else {
      index = p.steps.length;
      p.steps.push(...steps);
    }
    refresh();
    if (steps.length > 1) toast("已按文件名顺序添加 " + steps.length + " 步");
  } catch {
    toast(
      mode === "import"
        ? "无法读取项目，请检查 JSON 格式和图片"
        : "请使用有效的 PNG、JPEG 或 WebP 图片",
    );
  } finally {
    busy = false;
  }
}
for (const id of ["add", "empty", "plus", "replace", "import"])
  button(id).onclick = () => pick(["empty", "plus"].includes(id) ? "add" : id);
window.ondragover = (e) => {
  e.preventDefault();
  if (e.dataTransfer?.types.includes("Files")) $("#add").classList.add("over");
};
window.ondragleave = (e) => {
  if (!e.relatedTarget) $("#add").classList.remove("over");
};
window.ondrop = (e) => {
  e.preventDefault();
  $("#add").classList.remove("over");
  const files = Array.from(e.dataTransfer?.files || []);
  receive(
    files,
    files.length === 1 && /\.json$/i.test(files[0].name) ? "import" : "add",
  );
};
button("json").onclick = () => generate("json");
button("export").onclick = () => generate("html");
button("formats").onclick = () => {
  menu("formatsMenu", button("formats"));
  button("formats").setAttribute(
    "aria-expanded",
    String(!$("#formatsMenu").hidden),
  );
};
const dialog = $<HTMLDialogElement>("dialog");
async function generate(
  format: "markdown" | "json" | "html" | "preview" | keyof typeof tempos,
) {
  if (dialog.open || (!p.steps.length && format !== "json")) return;
  const video = format === "fast" || format === "standard";
  const status = dialog.querySelector("p")!;
  const bar = dialog.querySelector("progress")!;
  const cancel = button("cancel");
  const controller = new AbortController();
  const { signal } = controller;
  dialog.oncancel = (e) => {
    e.preventDefault();
    controller.abort();
  };
  cancel.onclick = () => controller.abort();
  cancel.textContent = "取消导出";
  $("#task").textContent = video
    ? "导出视频 · WebM"
    : format === "markdown"
      ? "导出图文文档 · Markdown"
      : "正在处理截图";
  bar.hidden = false;
  bar.max = p.steps.length;
  const progress = (n: number) => {
    bar.value = n;
    status.textContent =
      (video ? "正在录制" : format === "markdown" ? "正在标注" : "正在处理") +
      "第 " +
      n +
      " / " +
      bar.max +
      " 步" +
      (video ? "，请保持此页面在前台。" : "…");
  };
  progress(1);
  dialog.showModal();
  function failure(msg: string) {
    bar.hidden = true;
    status.textContent = msg;
    cancel.textContent = "关闭";
    dialog.oncancel = null;
    cancel.onclick = () => dialog.close();
  }
  if (video && !webmType()) {
    failure(
      "当前浏览器不支持 WebM 视频录制（MediaRecorder 或画布捕获不可用）。请使用新版 Edge 或 Chrome，也可以导出 HTML 或图文文档。",
    );
    return;
  }
  try {
    if (format === "html" || format === "json" || format === "preview") {
      const output = await publishProject(p, { progress, signal });
      dialog.close();
      if (signal.aborted) return;
      if (format === "preview") {
        preview.hidden = false;
        preview.srcdoc = html(output, true);
      } else {
        download(
          output,
          format === "html" ? html(output) : JSON.stringify(output),
          format,
        );
        if (format === "json" && p.steps.some((s) => s.masks.length))
          toast("JSON 已固化打码，原框仅可在本地草稿中修改");
      }
      return;
    }
    const project = copyProject(p);
    const file = video
      ? await videoFile(project, tempos[format], progress, signal)
      : await documentFile(project, progress, signal);
    if (!signal.aborted) download(project, file, video ? "webm" : "md");
    dialog.close();
  } catch {
    if (signal.aborted) dialog.close();
    else
      failure(
        "导出失败，请检查截图是否有效、浏览器内存是否充足，或在新版 Edge 中重试。",
      );
  } finally {
    controller.abort();
  }
}
button("markdown").onclick = () => generate("markdown");
button("video").onclick = () =>
  generate(
    $<HTMLSelectElement>("#tempo").value === "fast" ? "fast" : "standard",
  );
const preview = $<HTMLIFrameElement>("iframe");
button("play").onclick = () => generate("preview");
preview.onload = () => {
  if (!preview.hidden) preview.contentWindow?.focus();
};
window.onmessage = (e) => {
  if (e.source === preview.contentWindow && e.data === "close-preview") {
    preview.hidden = true;
    preview.removeAttribute("srcdoc");
    button("play").focus();
  }
};
window.onkeydown = (e) => {
  if (dialog.open) return;
  if (
    masking &&
    !gesture &&
    !(e.target as Element).matches("input,textarea,select")
  ) {
    if (e.key === "Escape") toggleMasks();
    if (e.key === "Delete") button("removeMask").click();
  }
  if (e.key === "Escape") hideMenus();
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "z" &&
    !(e.target as Element).matches("input,textarea") &&
    !gesture
  ) {
    e.preventDefault();
    button(e.shiftKey ? "redo" : "undo").click();
  }
};
render();
if (failed) $("#saved span").textContent = "草稿读取失败";
else if (!draft) persist();
