export type Rect = { x: number; y: number; w: number; h: number };
export const maskStyles = { solid: "深色遮罩", mosaic: "马赛克", blur: "模糊" };
export type Mask = { style: keyof typeof maskStyles; box: Rect };
export const sides = ["自动", "上", "下", "左", "右"] as const;
export type Step = {
  image: string;
  title: string;
  hint: string;
  error: string;
  side: (typeof sides)[number];
  box: Rect;
  masks: Mask[];
};
export type Project = { version: 1; name: string; steps: Step[] };
export function step(
  image: string,
  title: string,
  hint = "",
  box: Rect = { x: 40, y: 42, w: 20, h: 16 },
): Step {
  return {
    image,
    title,
    hint,
    error: "再试一次，点击高亮区域哦",
    side: "自动",
    box,
    masks: [],
  };
}
const filenames = new Intl.Collator("zh-CN-u-co-stroke", {
  numeric: true,
  sensitivity: "base",
});
export function sortScreenshots<T extends { name: string }>(files: T[]) {
  return files.slice().sort((a, b) => filenames.compare(a.name, b.name));
}

function copyRect({ x, y, w, h }: Rect): Rect {
  return { x, y, w, h };
}
// Copy only known fields. History shares immutable image strings, never rectangles.
export function copyProject({ name, steps }: Project): Project {
  return {
    version: 1,
    name,
    steps: steps.map(({ image, title, hint, error, side, box, masks }) => ({
      image,
      title,
      hint,
      error,
      side,
      box: copyRect(box),
      masks: masks.map((m) => ({ style: m.style, box: copyRect(m.box) })),
    })),
  };
}
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));
export function edit(
  b: Rect,
  mode: string,
  x: number,
  y: number,
  dx: number,
  dy: number,
): Rect {
  if (mode === "move")
    return {
      ...b,
      x: clamp(b.x + dx, 0, 100 - b.w),
      y: clamp(b.y + dy, 0, 100 - b.h),
    };
  let l = b.x,
    t = b.y,
    r = l + b.w,
    d = t + b.h;
  if (mode === "draw") {
    l = Math.min(x, x + dx);
    r = Math.max(x, x + dx);
    t = Math.min(y, y + dy);
    d = Math.max(y, y + dy);
  } else {
    if (mode.includes("w")) l = Math.min(r - 1, l + dx);
    if (mode.includes("e")) r = Math.max(l + 1, r + dx);
    if (mode.includes("n")) t = Math.min(d - 1, t + dy);
    if (mode.includes("s")) d = Math.max(t + 1, d + dy);
  }
  l = clamp(l, 0, 99);
  t = clamp(t, 0, 99);
  return {
    x: l,
    y: t,
    w: clamp(r - l, 1, 100 - l),
    h: clamp(d - t, 1, 100 - t),
  };
}
function validRect(box: Rect) {
  const { x, y, w, h } = box ?? {};
  return (
    [x, y, w, h].every(Number.isFinite) &&
    x >= 0 &&
    y >= 0 &&
    w >= 1 &&
    h >= 1 &&
    x + w <= 100.000001 &&
    y + h <= 100.000001
  );
}
export function validateMasks(masks: Mask[]) {
  if (
    !Array.isArray(masks) ||
    masks.some(
      (m) =>
        typeof m?.style !== "string" ||
        !Object.hasOwn(maskStyles, m.style) ||
        !validRect(m.box),
    )
  )
    throw Error("隐私框样式或范围无效");
}
export function validateProject(p: Project): Project {
  if (p?.version !== 1 || typeof p.name !== "string" || !Array.isArray(p.steps))
    throw Error("项目格式或版本无效");
  for (const s of p.steps) {
    if (
      ![s?.title, s?.hint, s?.error, s?.image].every(
        (v) => typeof v === "string",
      ) ||
      !/^data:image\/(png|jpeg|webp);base64,[\w+/]+=*$/.test(s.image) ||
      !sides.includes(s.side) ||
      !validRect(s.box)
    )
      throw Error("步骤数据或热点范围无效");
    if (s.masks === undefined) s.masks = []; // v1.0 / v1.1
    validateMasks(s.masks);
  }
  return copyProject(p);
}
export function parseProject(raw: string): Project {
  return validateProject(JSON.parse(raw));
}
export function inlineData(project: Project) {
  if (project.steps.some((s) => s.masks.length)) throw Error("请先固化隐私框");
  return JSON.stringify(project).replaceAll("<", "\\u003c");
}
export function reorder<T>(items: T[], from: number, to: number) {
  const result = items.slice();
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
