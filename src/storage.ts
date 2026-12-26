import type { Project } from "./core";
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open("click-here", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("projects");
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
export async function restore(): Promise<Project | undefined> {
  const store = (await db).transaction("projects").objectStore("projects");
  return new Promise((resolve, reject) => {
    const r = store.get("draft");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function save(p: Project) {
  const tx = (await db).transaction("projects", "readwrite");
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore("projects").put(p, "draft");
  });
}
export function download(p: Project, data: string | Blob, ext: string) {
  const a = document.createElement("a");
  a.download =
    (p.name.trim() || "未命名教程").replace(/[\\/:*?"<>|]/g, "_") + "." + ext;
  a.href = URL.createObjectURL(
    data instanceof Blob
      ? data
      : new Blob([data], {
          type: ext === "html" ? "text/html;charset=utf-8" : "application/json",
        }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function compress(file: File) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 2560 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.91);
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
