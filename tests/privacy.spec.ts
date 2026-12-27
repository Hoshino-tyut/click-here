import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function download(page: Page, id: string, path: string) {
  const pending = page.waitForEvent("download");
  await page.click("#" + id);
  await (await pending).saveAs(path);
}

// Black and white bars must disappear in each masked patch but survive outside.
// Measure decoded pixels, independent of editing handles and player overlays.
async function inspect(page: Page, src: string, pad = 0, video = false) {
  const patches = await page.evaluate(
    async ({ src, pad, video }) => {
      const img = new Image();
      if (!video) {
        img.src = src;
        await img.decode();
      }
      const c = document.createElement("canvas");
      c.width = 1280 + 2 * pad;
      c.height = 720 + 2 * pad;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(
        video ? document.querySelector("video")! : img,
        0,
        0,
        c.width,
        c.height,
      );
      return [0.15, 0.4, 0.65, 0.9].map((f) => {
        const data = ctx.getImageData(
          pad + 1280 * f - 50,
          pad + 110,
          100,
          1,
        ).data;
        const red = Array.from(data).filter((_, i) => i % 4 === 0);
        return { low: Math.min(...red), high: Math.max(...red) };
      });
    },
    { src, pad, video },
  );
  expect(patches[0].high).toBeLessThan(50);
  for (const patch of patches.slice(1, 3)) {
    expect(patch.low).toBeGreaterThan(video ? 29 : 65);
    expect(patch.high - patch.low).toBeLessThan(video ? 60 : 100);
  }
  expect(patches[3].high - patches[3].low).toBeGreaterThan(video ? 80 : 170);
}

test("逐步编辑隐私框，离线核对画布、缩略图、试玩、HTML、JSON、Markdown 和 WebM", async ({
  page,
  context,
}, info) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  page.on("dialog", (d) => d.accept());
  await page.click("#files");
  await page.click("#new");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1280;
    c.height = 720;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = "black";
    for (let x = 0; x < 1280; x += 8) ctx.fillRect(x, 0, 4, 720);
    return c.toDataURL().split(",")[1];
  });
  await page.click("#empty");
  await page.setInputFiles("#picker", {
    name: "隐私测试.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await expect(page.locator("#title")).toHaveValue("隐私测试");
  const raw = await page.locator("img#screen").getAttribute("src");
  expect(raw).toBeTruthy();
  await page.click("#privacy");
  const frame = page.locator("#frame");
  const drag = async (x: number, y: number, u: number, v: number) => {
    const r = (await frame.boundingBox())!;
    await page.mouse.move(r.x + x * r.width, r.y + y * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + u * r.width, r.y + v * r.height, { steps: 4 });
    await page.mouse.up();
  };
  await drag(0.03, 0.04, 0.18, 0.19);
  await drag(0.1, 0.11, 0.12, 0.13);
  await drag(0.2, 0.21, 0.25, 0.26);
  const first = page.locator(".mask").first();
  const rect = (await first.boundingBox())!,
    bounds = (await frame.boundingBox())!;
  expect((rect.x - bounds.x) / bounds.width).toBeCloseTo(0.05, 2);
  expect(rect.width / bounds.width).toBeCloseTo(0.2, 2);
  await drag(0.3, 0.06, 0.5, 0.26);
  await page.selectOption("#maskStyle", "mosaic");
  await drag(0.55, 0.06, 0.75, 0.26);
  await page.selectOption("#maskStyle", "blur");
  await expect(page.locator(".mask")).toHaveCount(3);
  await page.click("#removeMask");
  await expect(page.locator(".mask")).toHaveCount(2);
  await page.click("#undo");
  await expect(page.locator(".mask")).toHaveCount(3);
  await expect(page.locator("#maskStyle")).toHaveValue("blur");
  await expect(page.locator("#saved")).toHaveText("本地已保存");
  await page.reload();
  await expect(page.locator("canvas#screen")).toBeVisible();
  await page.click("#privacy");
  await expect(page.locator(".mask")).toHaveCount(3);
  await page.screenshot({ path: "test-results/privacy.png" });
  await page.click("#finishMasks");
  await context.setOffline(true);
  await inspect(
    page,
    await page
      .locator("canvas#screen")
      .evaluate((c) => (c as HTMLCanvasElement).toDataURL()),
  );
  const thumb = await page.locator(".row img").getAttribute("src");
  expect(thumb).toBeTruthy();
  expect(thumb === raw).toBeFalsy();
  await inspect(page, thumb!);
  expect(await page.content().then((s) => s.includes(raw!))).toBeFalsy();
  await page.click("#play");
  const preview = page.frameLocator("iframe");
  await expect(preview.locator("#hit")).toBeVisible();
  expect(
    (await page.locator("iframe").getAttribute("srcdoc"))!.includes(raw!),
  ).toBeFalsy();
  await inspect(
    page,
    (await preview.locator("#stage img").getAttribute("src"))!,
  );
  await preview.locator("#close").click();
  const html = info.outputPath("safe.html");
  const md = info.outputPath("safe.md");
  const json = info.outputPath("safe.json");
  const video = info.outputPath("safe.webm");
  await download(page, "export", html);
  await page.click("#files");
  await download(page, "json", json);
  await page.click("#formats");
  await download(page, "markdown", md);
  for (const path of [html, md, json]) {
    const text = await readFile(path, "utf8");
    expect(text.includes(raw!)).toBeFalsy();
    const urls = text.match(/data:image\/png;base64,[\w+/=]+/g)!;
    expect(urls.length).toBe(1);
    await inspect(page, urls[0], path === md ? 52 : 0);
  }
  await page.click("#formats");
  await page.selectOption("#tempo", "fast");
  await download(page, "video", video);
  await page.evaluate(
    async (data) => {
      const video = document.createElement("video");
      document.body.append(video);
      video.src = "data:video/webm;base64," + data;
      video.muted = true;
      await video.play();
      await new Promise<void>((resolve) =>
        video.requestVideoFrameCallback(() => resolve()),
      );
      video.pause();
    },
    (await readFile(video)).toString("base64"),
  );
  await inspect(page, "", 0, true);
});

test("多选自然排序、整批撤销、复制后独立修改，重叠框保留纯色保护", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("#screen")).toBeVisible();
  const png = await page.locator("#screen").screenshot();
  await page.click("#add");
  await page.setInputFiles(
    "#picker",
    [10, 2, 1].map((n) => ({
      name: "截图" + n + ".png",
      mimeType: "image/png",
      buffer: png,
    })),
  );
  await expect(page.locator(".row b")).toHaveText([
    "新建相册",
    "选择封面",
    "确认创建",
    "查看相册",
    "截图1",
    "截图2",
    "截图10",
  ]);
  await page.click("#undo");
  await expect(page.locator(".row")).toHaveCount(4);
  await page.click("#privacy");
  const frame = page.locator("#frame");
  await expect(page.locator("#screen")).toBeVisible();
  const r = (await frame.boundingBox())!;
  async function draw(x: number, y: number, u: number, v: number) {
    await page.mouse.move(r.x + x * r.width, r.y + y * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + u * r.width, r.y + v * r.height, { steps: 3 });
    await page.mouse.up();
  }
  await draw(0.9, 0.09, 0.97, 0.18);
  await draw(0.05, 0.35, 0.34, 0.57);
  await page.selectOption("#maskStyle", "mosaic");
  await draw(0.36, 0.35, 0.65, 0.57);
  await page.selectOption("#maskStyle", "blur");
  await expect(page.locator("output")).toBeHidden();
  await expect(page.locator("#saved")).toHaveText("本地已保存");
  await page.screenshot({ path: "test-results/masks-demo.png" });
  await page.locator(".row.active button").click();
  await page.click("#copy");
  await expect(page.locator(".mask")).toHaveCount(3);
  await page.click("#removeMask");
  await expect(page.locator(".mask")).toHaveCount(2);
  await page.locator(".row").first().click();
  await expect(page.locator(".mask")).toHaveCount(3);
  await page.selectOption("#maskSelect", "-1");
  await draw(0.91, 0.1, 0.99, 0.2);
  await expect(page.locator(".mask")).toHaveCount(4);
  expect(
    await page.locator("canvas#screen").evaluate((c) => {
      const canvas = c as HTMLCanvasElement;
      return Array.from(
        canvas
          .getContext("2d")!
          .getImageData(0.94 * canvas.width, 0.14 * canvas.height, 1, 1).data,
      );
    }),
  ).toEqual([32, 35, 54, 255]);
});
