import { clamp, type Rect, type Project, type Step } from "./core.ts";

export type Progress = (step: number) => void;
export async function picture(step: Step) {
  const img = new Image();
  img.src = step.image;
  await img.decode();
  return img;
}
export function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("无法创建画布");
  return ctx;
}
export function hotspot(box: Rect, image: Rect): Rect {
  return {
    x: image.x + (image.w * box.x) / 100,
    y: image.y + (image.h * box.y) / 100,
    w: (image.w * box.w) / 100,
    h: (image.h * box.h) / 100,
  };
}
export const purple = "#6049ee";
export const font = '"Segoe UI","Microsoft YaHei",sans-serif';
export function outline(ctx: CanvasRenderingContext2D, b: Rect, scale = 1) {
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 9 * scale);
  ctx.strokeStyle = "white";
  ctx.lineWidth = 8 * scale;
  ctx.stroke();
  ctx.strokeStyle = purple;
  ctx.lineWidth = 4 * scale;
  ctx.stroke();
}
function annotate(img: HTMLImageElement, step: Step, n: number) {
  const ratio = Math.min(
    2560 / Math.max(img.width, img.height),
    Math.max(1, 800 / Math.max(img.width, img.height)),
  );
  const w = Math.max(1, Math.round(img.width * ratio)),
    h = Math.max(1, Math.round(img.height * ratio));
  const scale = Math.max(1, Math.max(w, h) / 1250);
  const r = 22 * scale,
    pad = Math.ceil(2 * r + 6 * scale);
  const c = surface(w + 2 * pad, h + 2 * pad);
  c.fillStyle = "#f2f3fa";
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.drawImage(img, pad, pad, w, h);
  const b = hotspot(step.box, { x: pad, y: pad, w, h });
  outline(c, b, scale);
  const x = clamp(b.x + r, r + 3, c.canvas.width - r - 3),
    y = b.y - r;
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = purple;
  c.fill();
  c.strokeStyle = "white";
  c.lineWidth = 3 * scale;
  c.stroke();
  c.fillStyle = "white";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold " + 24 * scale + "px " + font;
  c.fillText(String(n), x, y, 1.6 * r);
  const url = c.canvas.toDataURL("image/png");
  if (!url.startsWith("data:image/png;base64,")) throw Error("图片生成失败");
  return url;
}

function literal(text: string) {
  return text
    .trim()
    .replace(/[!"#$%&'()*+,\-./:;<=>?@\[\\\]^_{}|~\x60]/g, "\\$&");
}
function heading(text: string) {
  return literal(text.replace(/\s+/g, " "));
}
export function section(step: Step, n: number, url: string) {
  const title = heading(step.title) || "未命名步骤";
  const hint =
    step.hint
      .split(/\r\n?|\n/)
      .map(literal)
      .join("  \n")
      .trim() || "点击截图中的高亮区域。";
  return (
    "## 第 " +
    n +
    " 步 · " +
    title +
    "\n\n" +
    hint +
    "\n\n![第 " +
    n +
    " 步的操作截图](" +
    url +
    ")\n\n"
  );
}
export async function documentFile(
  p: Project,
  progress: Progress,
  signal: AbortSignal,
) {
  const parts = [
    "# " +
      (heading(p.name) || "未命名教程") +
      "\n\n共 " +
      p.steps.length +
      " 步，按顺序点击图中标注的区域。\n\n",
  ];
  for (const [i, s] of p.steps.entries()) {
    progress(i + 1);
    const img = await picture(s);
    signal.throwIfAborted();
    parts.push(section(s, i + 1, annotate(img, s, i + 1)));
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return new Blob(parts, { type: "text/markdown;charset=utf-8" });
}
