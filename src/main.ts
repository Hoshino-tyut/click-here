import "./style.css";
import { ui, rowTemplate } from "./ui";
import {
  clamp,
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

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const input = (id: string) => $<HTMLInputElement>("#" + id);
const button = (id: string) => $<HTMLButtonElement>("#" + id);
let failed = false;
const draft = await restore().catch(() => {
  failed = true;
});
let p: Project = draft || demo(),
  index = 0,
  zoom = 1;
const current = () => p.steps[index];
$("#app").innerHTML = ui;
const list = $("#list"),
  frame = $("#frame"),
  screen = $<HTMLImageElement>("#screen"),
  viewport = $("#viewport"),
  box = $("#box");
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
    project: { ...p, steps: p.steps.map((s) => ({ ...s, box: { ...s.box } })) },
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
  if (!screen.naturalWidth) return;
  const scale =
    zoom *
    Math.min(
      (viewport.clientWidth - 56) / screen.naturalWidth,
      (viewport.clientHeight - 42) / screen.naturalHeight,
    );
  frame.style.width = screen.naturalWidth * scale + "px";
  frame.style.height = screen.naturalHeight * scale + "px";
  $("#zoom").textContent = Math.round(zoom * 100) + "%";
}
function changeZoom(n: number) {
  zoom = clamp(n, 0.4, 3);
  size();
  const b = current()?.box;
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
screen.onload = size;
new ResizeObserver(size).observe(viewport);
const keys = ["x", "y", "w", "h"] as const;
function paint() {
  const b = current().box;
  Object.assign(box.style, {
    left: b.x + "%",
    top: b.y + "%",
    width: b.w + "%",
    height: b.h + "%",
  });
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
let gesture:
  { x: number; y: number; mode: string; box: Rect; id: number } | undefined;
function point(e: PointerEvent) {
  const r = frame.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * 100) / r.width,
    y: ((e.clientY - r.top) * 100) / r.height,
  };
}
frame.onpointerdown = (e) => {
  if (e.button || gesture) return;
  const el = e.target as HTMLElement;
  gesture = {
    ...point(e),
    mode: el.dataset.dir || (el === box ? "move" : "draw"),
    box: current().box,
    id: e.pointerId,
  };
  frame.setPointerCapture(e.pointerId);
};
frame.onpointermove = (e) => {
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  const { x, y } = point(e);
  if (current().box === g.box) {
    if (Math.hypot(x - g.x, y - g.y) < 0.35) return;
    remember();
  }
  current().box = edit(g.box, g.mode, g.x, g.y, x - g.x, y - g.y);
  paint();
};
frame.onlostpointercapture = () => {
  if (gesture) {
    gesture = undefined;
    persist();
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
    row.querySelector("img")!.src = s.image;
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
  for (const id of ["play", "export", "formats", "replace"])
    button(id).disabled = !s;
  button("up").disabled = !index;
  button("down").disabled = index === p.steps.length - 1;
  $<HTMLFieldSetElement>("fieldset").disabled = !s;
  for (const k of ["title", "hint", "error"] as const)
    input(k).value = s?.[k] || "";
  mark();
  frame.hidden = $(".dock").hidden = $(".help").hidden = !s;
  $("#empty").hidden = !!s;
  if (!s) return;
  zoom = 1;
  screen.src = s.image;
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
    for (const f of files) {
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
button("json").onclick = () => download(p, JSON.stringify(p), "json");
button("export").onclick = () => download(p, html(p), "html");
button("formats").onclick = () => {
  menu("formatsMenu", button("formats"));
  button("formats").setAttribute(
    "aria-expanded",
    String(!$("#formatsMenu").hidden),
  );
};
const dialog = $<HTMLDialogElement>("dialog");
async function generate(format: "markdown" | keyof typeof tempos) {
  if (dialog.open || !p.steps.length) return;
  const video = format !== "markdown";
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
    : "导出图文文档 · Markdown";
  bar.hidden = false;
  bar.max = p.steps.length;
  const progress = (n: number) => {
    bar.value = n;
    status.textContent =
      (video ? "正在录制" : "正在标注") +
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
    const project = structuredClone(p);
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
button("play").onclick = () => {
  preview.hidden = false;
  preview.srcdoc = html(p, true);
  preview.onload = () => {
    if (!preview.hidden) preview.contentWindow?.focus();
  };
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
