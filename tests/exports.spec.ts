import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

test("断网导出完整的单文件 Markdown", async ({ page, context }, info) => {
  await page.goto("/");
  await page.locator(".row").first().waitFor();
  const steps = [];
  for (const row of await page.locator(".row").all()) {
    await row.click();
    steps.push([
      await page.inputValue("#title"),
      await page.inputValue("#hint"),
    ]);
  }
  expect(steps).toHaveLength(4);
  await context.setOffline(true);
  await page.click("#formats");
  const pending = page.waitForEvent("download");
  await page.click("#markdown");
  const file = await pending;
  expect(file.suggestedFilename()).toBe("如何创建相册.md");
  const path = info.outputPath("guide.md");
  await file.saveAs(path);
  const md = await readFile(path, "utf8");
  const blocks = md.split(/^## /m);
  expect(blocks.shift()).toContain("# 如何创建相册");
  expect(blocks).toHaveLength(4);
  const images = [];
  for (const [i, block] of blocks.entries()) {
    const [title, hint] = steps[i];
    expect(
      block.startsWith("第 " + (i + 1) + " 步 · " + title + "\n\n" + hint),
    ).toBeTruthy();
    const url = block.match(
      /!\[.*?\]\((data:image\/png;base64,[\w+/=]+)\)/,
    )?.[1];
    expect(url).toBeTruthy();
    images.push(url);
    expect(
      await page.evaluate(async (src) => {
        const image = new Image();
        image.src = src!;
        await image.decode();
        return image.naturalWidth;
      }, url),
    ).toBeGreaterThan(800);
  }
  expect(new Set(images).size).toBe(4);
});

for (const [id, duration] of [
  ["fast", 7.2],
  ["standard", 12.8],
] as const) {
  test("断网录制并播放 WebM " + id, async ({ page, context }, info) => {
    test.setTimeout(50000);
    await page.goto("/");
    await context.setOffline(true);
    await page.click("#formats");
    const pending = page.waitForEvent("download");
    await page.selectOption("#tempo", id);
    await page.click("#video");
    const file = await pending;
    expect(file.suggestedFilename()).toBe("如何创建相册.webm");
    const path = info.outputPath(id + ".webm");
    await file.saveAs(path);
    const bytes = await readFile(path);
    expect(bytes.length).toBeGreaterThan(10000);
    expect(bytes.subarray(0, 4).toString("hex")).toBe("1a45dfa3");
    await page.goto(pathToFileURL(path).href, {
      waitUntil: "domcontentloaded",
    });
    const result = await page.locator("video").evaluate(async (video) => {
      video.playbackRate = 4;
      video.muted = true;
      const ended = new Promise<void>((resolve, reject) => {
        video.onended = () => resolve();
        video.onerror = () => reject(Error("播放失败"));
      });
      await video.play();
      await ended;
      return [video.videoWidth, video.videoHeight, video.currentTime];
    });
    expect(result.slice(0, 2)).toEqual([1280, 720]);
    expect(result[2]).toBeGreaterThan(duration - 0.6);
  });
}
test("取消录制和不支持录制时仍能使用工作室", async ({ page }) => {
  await page.goto("/");
  await page.click("#formats");
  await page.click("#video");
  await page.click("#cancel");
  await expect(page.locator("dialog")).toBeHidden();
  await page.evaluate(() =>
    Object.defineProperty(window, "MediaRecorder", { value: undefined }),
  );
  await page.click("#formats");
  await page.click("#video");
  await expect(page.locator("dialog")).toContainText("不支持 WebM 视频录制");
  await page.click("#cancel");
  await page.click("#play");
  await expect(page.frameLocator("iframe").locator("#hit")).toBeVisible();
});
