import {
  copyProject,
  validateMasks,
  type Mask,
  type Project,
  type Rect,
  type Step,
} from "./core.ts";

export function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("无法创建画布");
  return ctx;
}

async function decodeImage(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

// Cover every touched source pixel, including fractional and edge coordinates.
export function pixels(b: Rect, width: number, height: number): Rect {
  const x = Math.floor((b.x * width) / 100);
  const y = Math.floor((b.y * height) / 100);
  return {
    x,
    y,
    w: Math.min(width, Math.ceil(((b.x + b.w) * width) / 100)) - x,
    h: Math.min(height, Math.ceil(((b.y + b.h) * height) / 100)) - y,
  };
}

const dark = "#202336";
function cover(ctx: CanvasRenderingContext2D, { x, y, w, h }: Rect) {
  ctx.fillStyle = dark;
  ctx.fillRect(x, y, w, h);
}

function obscure(ctx: CanvasRenderingContext2D, b: Rect, blur: boolean) {
  const { x, y, w, h } = b;
  if (w < 8 || h < 8) return cover(ctx, b);
  // Average whole cells explicitly. Browser downscaling can pick a single
  // source pixel, and a translucent overlay would leave the original underneath.
  const block = Math.max(
    14,
    Math.ceil(Math.max(ctx.canvas.width, ctx.canvas.height) / 80),
  );
  const cols = Math.max(1, Math.floor(w / block));
  const rows = Math.max(1, Math.floor(h / block));
  const grid = surface(cols, rows);
  const data = ctx.getImageData(x, y, w, h).data;
  for (let j = 0; j < rows; j++) {
    const top = Math.floor((j * h) / rows),
      bottom = Math.floor(((j + 1) * h) / rows);
    for (let i = 0; i < cols; i++) {
      const left = Math.floor((i * w) / cols),
        right = Math.floor(((i + 1) * w) / cols);
      let r = 0,
        g = 0,
        blue = 0;
      for (let py = top; py < bottom; py++) {
        for (let k = (py * w + left) * 4; k < (py * w + right) * 4; k += 4) {
          r += data[k];
          g += data[k + 1];
          blue += data[k + 2];
        }
      }
      const count = (bottom - top) * (right - left);
      grid.fillStyle =
        "rgb(" + [r, g, blue].map((v) => Math.round(v / count)).join(",") + ")";
      grid.fillRect(i, j, 1, 1);
    }
  }
  cover(ctx, b);
  // A box blur with smooth interpolation, or hard-edged mosaic cells.
  ctx.imageSmoothingEnabled = blur;
  ctx.drawImage(grid.canvas, x, y, w, h);
}

// Only the detached working surface ever receives the unredacted source.
export function redact(img: HTMLImageElement, masks: Mask[]) {
  validateMasks(masks);
  const ctx = surface(img.naturalWidth, img.naturalHeight);
  ctx.drawImage(img, 0, 0);
  const regions = masks.map((m) => ({
    style: m.style,
    box: pixels(m.box, img.naturalWidth, img.naturalHeight),
  }));
  // Never sample a solid region into its neighbours, regardless of draw order.
  for (const m of regions) if (m.style === "solid") cover(ctx, m.box);
  for (const m of regions)
    if (m.style !== "solid") obscure(ctx, m.box, m.style === "blur");
  for (const m of regions) if (m.style === "solid") cover(ctx, m.box);
  if (ctx.isContextLost?.()) throw Error("打码画布不可用");
  return ctx.canvas;
}

export async function picture(step: Step) {
  const img = await decodeImage(step.image);
  return step.masks.length ? redact(img, step.masks) : img;
}

async function bakedImage(step: Step) {
  const result = redact(await decodeImage(step.image), step.masks).toDataURL(
    "image/png",
  );
  if (!result.startsWith("data:image/png;base64,"))
    throw Error("打码图片生成失败");
  return result;
}

// The only project permitted to leave the editor has no reversible layers.
export async function publishProject(
  project: Project,
  {
    bake = bakedImage,
    progress,
    signal,
  }: {
    bake?: typeof bakedImage;
    progress?: (n: number) => void;
    signal?: AbortSignal;
  } = {},
) {
  const output = copyProject(project);
  for (const [i, step] of output.steps.entries()) {
    signal?.throwIfAborted();
    progress?.(i + 1);
    validateMasks(step.masks);
    if (!step.masks.length) continue;
    const url = await bake(step);
    if (!url || url === step.image) throw Error("打码图片未生成");
    step.image = url;
    step.masks = [];
  }
  return output;
}
