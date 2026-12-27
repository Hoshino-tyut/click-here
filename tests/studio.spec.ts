import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test("演示、编辑和离线播放", async ({ page, context }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".row")).toHaveCount(4);
  await page.waitForFunction(
    () => document.querySelector("img#screen")!.clientWidth > 100,
  );
  await page.screenshot({ path: "test-results/studio.png" });
  const sample = page.waitForEvent("download");
  await page.click("#export");
  await (await sample).saveAs("test-results/ClickHere.html");
  await page.click("#play");
  const preview = page.frameLocator("iframe");
  await preview.locator("#hit").waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/preview.png" });
  await preview.locator("#hit").click();
  await expect(preview.locator("#counter")).toHaveText("2 / 4");
  await preview.locator("#close").click();
  await page.fill("#title", "测试 </script><script>alert(1)</script>");
  await expect(page.locator("#saved")).toHaveText("本地已保存");
  await page.reload();
  await expect(page.locator("#title")).toHaveValue(/测试/);
  const download = page.waitForEvent("download");
  await page.click("#export");
  const target = info.outputPath("offline.html");
  await (await download).saveAs(target);
  await context.setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pathToFileURL(target).href);
  await expect(page.locator("#view")).toHaveText("看全景");
  await page.waitForSelector("#hit");
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/mobile.png" });
  await page.locator("main").click({ position: { x: 10, y: 10 } });
  await expect(page.locator("article")).toHaveClass("wrong");
  await page.click("#view");
  await page.click("#hit");
  await page.click("#prev");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#counter")).toHaveText("2 / 4");
  for (let i = 0; i < 3; i++) await page.click("#hit");
  await expect(page.locator("#done")).toBeVisible();
  await page.keyboard.press("r");
  await expect(page.locator("#counter")).toHaveText("1 / 4");
});
test("截图操作、热点几何、排序和 JSON 往返", async ({ page }, info) => {
  await page.goto("/");
  page.on("dialog", (d) => d.accept());
  await page.click("#files");
  await page.click("#new");
  const png = await page.screenshot();
  const file = (name) => ({
    name: name + ".png",
    mimeType: "image/png",
    buffer: png,
  });
  await page.click("#empty");
  await page.setInputFiles("#picker", [file("二"), file("一")]);
  const rows = page.locator(".row");
  await expect(rows).toHaveCount(2);
  const r = (await page.locator("#screen").boundingBox())!;
  const drag = async (x, y, x2, y2) => {
    await page.mouse.move(r.x + x * r.width, r.y + y * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + x2 * r.width, r.y + y2 * r.height, {
      steps: 5,
    });
    await page.mouse.up();
  };
  await drag(0.1, 0.1, 0.3, 0.3);
  const value = async (id) => Number(await page.inputValue("#" + id));
  expect(await value("w")).toBeCloseTo(20, 0);
  await drag(0.2, 0.2, 0.5, 0.5);
  expect(await value("x")).toBeCloseTo(40, 0);
  await drag(0.6, 0.6, 0.8, 0.8);
  expect(await value("h")).toBeCloseTo(40, 0);
  await rows.first().dragTo(rows.last());
  await expect(rows.last()).toContainText("一");
  await rows.last().locator("button").click();
  await page.click("#copy");
  await expect(rows).toHaveCount(3);
  await page.click("#replace");
  await page.setInputFiles("#picker", file("替换"));
  await expect(page.locator("#saved")).toHaveText("本地已保存");
  await rows.last().locator("button").click();
  await page.click("#delete");
  await expect(rows).toHaveCount(2);
  await page.click("#undo");
  await expect(rows).toHaveCount(3);
  await page.click("#files");
  const downloaded = page.waitForEvent("download");
  await page.click("#json");
  const path = info.outputPath("project.json");
  await (await downloaded).saveAs(path);
  await page.fill("#title", "修改");
  await page.click("#files");
  await page.click("#import");
  await page.setInputFiles("#picker", path);
  await expect(page.locator("#title")).toHaveValue("二");
  await rows.last().click();
  await expect(page.locator("#title")).toHaveValue("一");
  expect(await value("h")).toBeCloseTo(40, 0);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: "test-results/narrow.png", fullPage: true });
});

test("拖放图片与重复截图连续播放", async ({ page }) => {
  await page.goto("/");
  await page.locator(".row").first().waitFor();
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    const raw = atob(
      document.querySelector<HTMLImageElement>("#screen")!.src.split(",")[1],
    );
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    for (const name of ["截图10", "截图2"])
      transfer.items.add(
        new File([bytes], name + ".webp", { type: "image/webp" }),
      );
    window.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer }));
  });
  await expect(page.locator(".row")).toHaveCount(6);
  await expect(page.locator(".row b").nth(4)).toHaveText("截图2");
  await expect(page.locator(".row b").nth(5)).toHaveText("截图10");
  await page.click("#play");
  const preview = page.frameLocator("iframe");
  for (let n = 1; n <= 6; n++) {
    await expect(preview.locator("#counter")).toHaveText(n + " / 6");
    await preview.locator("#hit").click();
  }
  await expect(preview.locator("#done")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("iframe")).toBeHidden();
});
