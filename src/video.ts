import { picture, surface } from "./privacy.ts";
import { clamp, type Project, type Rect, type Step } from "./core.ts";
import { hotspot, outline, font, purple, type Progress } from "./guide.ts";

const W = 1280,
  H = 720;
export const tempos = { standard: 3200, fast: 1800 };
type Point = { x: number; y: number };
type Context = CanvasRenderingContext2D;

export function webmType() {
  if (
    typeof MediaRecorder === "undefined" ||
    !MediaRecorder.isTypeSupported ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return;
  return ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(
    (type) => MediaRecorder.isTypeSupported(type),
  );
}
export function fit(w: number, h: number): Rect {
  const k = Math.min(W / w, H / h);
  return { x: (W - w * k) / 2, y: (H - h * k) / 2, w: w * k, h: h * k };
}
function smooth(t: number) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}
const clickTime = 0.68;
export function cursorAt(from: Point, to: Point, t: number) {
  const u = smooth((t - 0.08) / (clickTime - 0.08));
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const bend = 4 * u * (1 - u) * 0.14;
  return {
    x: clamp(from.x + dx * u + dy * bend, 0, W),
    y: clamp(from.y + dy * u - dx * bend, 0, H),
  };
}
export function placement(b: Rect, h: number, side: Step["side"]): Rect {
  const w = 432,
    m = 22;
  const cx = b.x + b.w / 2,
    cy = b.y + b.h / 2;
  const x = clamp(cx - w / 2, m, W - w - m),
    y = clamp(cy - h / 2, m, H - h - m);
  const options = {
    下: { x, y: b.y + b.h + m },
    上: { x, y: b.y - m - h },
    右: { x: b.x + b.w + m, y },
    左: { x: b.x - m - w, y },
  };
  const candidates = Object.values(options);
  if (side !== "自动") candidates.unshift(options[side]);
  const pos = candidates.find(
    (p) => p.x >= m && p.y >= m && p.x + w <= W - m && p.y + h <= H - m,
  );
  return {
    w,
    h,
    ...(pos ?? {
      x: cx < W / 2 ? W - w - m : m,
      y: cy < H / 2 ? H - h - m : m,
    }),
  };
}

function wrap(c: Context, text: string, limit: number) {
  const lines: string[] = [];
  let line = "";
  for (const char of text.trim()) {
    if (char === "\n" || c.measureText(line + char).width > 388) {
      lines.push(line);
      if (lines.length === limit) {
        lines[limit - 1] = Array.from(line).slice(0, -1).join("") + "…";
        return lines;
      }
      line = "";
    }
    if (char !== "\n") line += char;
  }
  if (line) lines.push(line);
  return lines;
}
function bubble(c: Context, b: Rect, s: Step, n: number, total: number) {
  c.save();
  const titleFont = "bold 24px " + font,
    hintFont = "19px " + font;
  c.font = titleFont;
  const title = wrap(c, s.title.trim() || "未命名步骤", 2);
  c.font = hintFont;
  const hint = wrap(c, s.hint, 5);
  const { x, y, w, h } = placement(
    b,
    72 + title.length * 32 + hint.length * 28,
    s.side,
  );
  c.translate(x, y);
  c.shadowColor = "#10152a55";
  c.shadowBlur = 26;
  c.shadowOffsetY = 8;
  c.fillStyle = "white";
  c.beginPath();
  c.roundRect(0, 0, w, h, 18);
  c.fill();
  c.shadowColor = "transparent";
  c.font = "bold 16px " + font;
  c.fillStyle = purple;
  c.fillText("步骤 " + n + " / " + total, 22, 33);
  c.fillStyle = "#e9e6ff";
  c.fillRect(w - 126, 24, 104, 5);
  c.fillStyle = purple;
  c.fillRect(w - 126, 24, (104 * n) / total, 5);
  c.font = titleFont;
  c.fillStyle = "#1c2035";
  title.forEach((line, i) => c.fillText(line, 22, 67 + i * 32, 388));
  c.font = hintFont;
  c.fillStyle = "#51576c";
  hint.forEach((line, i) =>
    c.fillText(line, 22, 68 + title.length * 32 + i * 28, 388),
  );
  c.restore();
}
function scene(
  c: Context,
  img: HTMLImageElement | HTMLCanvasElement,
  s: Step,
  n: number,
  total: number,
) {
  const area = fit(img.width, img.height);
  const b = hotspot(s.box, area);
  c.fillStyle = "#202336";
  c.fillRect(0, 0, W, H);
  c.drawImage(img, area.x, area.y, area.w, area.h);
  c.beginPath();
  c.rect(0, 0, W, H);
  c.roundRect(b.x, b.y, b.w, b.h, 9);
  c.fillStyle = "rgba(12,15,35,.56)";
  c.fill("evenodd");
  outline(c, b);
  bubble(c, b, s, n, total);
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}
function pointer(c: Context, p: Point, t: number) {
  c.save();
  c.translate(p.x, p.y);
  const pulse = clamp((t - clickTime) / 0.25, 0, 1);
  if (pulse > 0 && pulse < 1) {
    c.save();
    c.globalAlpha = 1 - pulse;
    c.beginPath();
    c.arc(0, 0, 6 + 54 * (1 - (1 - pulse) ** 2), 0, 2 * Math.PI);
    c.fillStyle = "#7655ff55";
    c.fill();
    c.strokeStyle = purple;
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = "white";
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
  const k = 1 - 0.21 * Math.max(0, 1 - Math.abs(t - clickTime) / 0.06);
  c.scale(k, k);
  c.shadowColor = "#05091d88";
  c.shadowBlur = 6;
  c.shadowOffsetY = 3;
  c.beginPath();
  c.moveTo(0, 0);
  for (const [x, y] of [
    [5, 34],
    [13, 25],
    [21, 40],
    [28, 36],
    [20, 22],
    [33, 21],
  ])
    c.lineTo(x, y);
  c.closePath();
  c.lineJoin = "round";
  c.strokeStyle = "white";
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = "#17192e";
  c.fill();
  c.restore();
}
async function animate(
  p: Project,
  ms: number,
  c: Context,
  progress: Progress,
  signal: AbortSignal,
) {
  const layer = surface(W, H),
    previous = surface(W, H);
  let from = { x: W * 0.34, y: H * 0.8 };
  for (const [i, s] of p.steps.entries()) {
    signal.throwIfAborted();
    const img = await picture(s);
    signal.throwIfAborted();
    progress(i + 1);
    if (i) previous.drawImage(layer.canvas, 0, 0);
    const to = scene(layer, img, s, i + 1, p.steps.length);
    let last = performance.now();
    let t = 0;
    do {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      signal.throwIfAborted();
      // A throttled background tab must not skip the rest of a step.
      const now = performance.now();
      t = Math.min(1, t + Math.min(now - last, 150) / ms);
      last = now;
      c.drawImage(layer.canvas, 0, 0);
      if (i && t < 0.16) {
        c.globalAlpha = 1 - smooth(t / 0.16);
        c.drawImage(previous.canvas, 0, 0);
        c.globalAlpha = 1;
      }
      pointer(c, cursorAt(from, to, t), t);
    } while (t < 1);
    from = to;
  }
}

export async function videoFile(
  p: Project,
  ms: number,
  progress: Progress,
  signal: AbortSignal,
) {
  const mimeType = webmType();
  if (!mimeType) throw Error("不支持 WebM");
  const c = surface(W, H);
  const stream = c.canvas.captureStream(30);
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort);
  try {
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 5000000,
    });
    const chunks: Blob[] = [];
    let complete = false;
    const stopped = new Promise<void>((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => reject(Error("录制失败"));
      recorder.onstop = () =>
        complete ? resolve() : reject(Error("录制中断"));
      controller.signal.onabort = () => {
        if (recorder.state === "recording") recorder.stop();
      };
    });
    recorder.start(1000);
    const recording = async () => {
      await animate(p, ms, c, progress, controller.signal);
      complete = true;
      recorder.stop();
    };
    await Promise.race([recording(), stopped]);
    await stopped;
    if (!chunks.length) throw Error("空视频");
    return new Blob(chunks, { type: "video/webm" });
  } finally {
    controller.abort();
    signal.removeEventListener("abort", abort);
    stream.getTracks().forEach((track) => track.stop());
  }
}
