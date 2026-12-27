import { test } from "node:test";
import assert from "node:assert/strict";
import { edit, step, reorder, parseProject, inlineData } from "../src/core.ts";

const b = { x: 20, y: 25, w: 60, h: 50 };
test("从右下往左上框选并裁剪到图片内", () => {
  assert.deepEqual(edit(b, "draw", 75, 88, -90, -65), {
    x: 0,
    y: 23,
    w: 75,
    h: 65,
  });
});
test("移动到边界保持尺寸", () => {
  assert.deepEqual(edit(b, "move", 50, 50, 200, -200), {
    x: 40,
    y: 0,
    w: 60,
    h: 50,
  });
});
test("调整左上角保持右下角不动", () => {
  assert.deepEqual(edit(b, "nw", 20, 25, 30, -20), {
    x: 50,
    y: 5,
    w: 30,
    h: 70,
  });
});
test("所有操作都保留有效热点", () => {
  for (const mode of [
    "draw",
    "move",
    "nw",
    "ne",
    "se",
    "sw",
    "n",
    "s",
    "e",
    "w",
  ])
    for (let x = -150; x <= 150; x += 10)
      for (let y = -150; y <= 150; y += 10) {
        const r = edit(b, mode, 25, 33, x, y);
        assert.ok(
          r.x >= 0 &&
            r.y >= 0 &&
            r.w >= 1 &&
            r.h >= 1 &&
            r.x + r.w <= 100 &&
            r.y + r.h <= 100,
        );
      }
});
test("重排不修改原数组", () => {
  const items = ["a", "b", "c"];
  assert.deepEqual(reorder(items, 0, 2), ["b", "c", "a"]);
  assert.deepEqual(reorder(items, 2, 0), ["c", "a", "b"]);
});
const project = {
  version: 1,
  name: "</script><script>danger",
  steps: [step("data:image/png;base64,YQ==", "标题", "提示", b)],
};
test("内联数据无法提前闭合脚本，导入后保留原文", () => {
  const data = inlineData(project);
  assert.ok(!data.includes("<"));
  assert.deepEqual(parseProject(data), project);
});
test("拒绝外链、未知版本、越界或损坏步骤", () => {
  for (const bad of [
    { image: "https://example.com" },
    { side: "中" },
    { box: { ...b, x: 70 } },
    { box: { ...b, w: 0 } },
    { title: null },
  ]) {
    assert.throws(() =>
      parseProject(
        JSON.stringify({
          ...project,
          steps: [{ ...project.steps[0], ...bad }],
        }),
      ),
    );
  }
  assert.throws(() => parseProject('{"version":2,"name":"x","steps":[]}'));
});

import { hotspot, section } from "../src/guide.ts";
import { fit, cursorAt, placement, tempos, webmType } from "../src/video.ts";

test("混合横竖屏截图等比居中，热点包含留白偏移", () => {
  assert.deepEqual(fit(2560, 720), { x: 0, y: 180, w: 1280, h: 360 });
  assert.deepEqual(hotspot({ x: 50, y: 50, w: 50, h: 50 }, fit(500, 1000)), {
    x: 640,
    y: 360,
    w: 180,
    h: 360,
  });
});
test("光标走弧线，在点击前到达中心并停留", () => {
  const a = { x: 100, y: 200 },
    b = { x: 900, y: 200 };
  assert.deepEqual(cursorAt(a, b, 0), a);
  assert.ok(cursorAt(a, b, 0.38).y < 200);
  assert.deepEqual(cursorAt(a, b, 0.68), b);
  assert.deepEqual(cursorAt(a, b, 1), b);
  assert.ok(tempos.fast > 0 && tempos.fast < tempos.standard);
});
test("气泡尊重指定方向，贴边时换边且不越界", () => {
  const b = { x: 100, y: 350, w: 100, h: 60 };
  assert.ok(placement(b, 150, "上").y < b.y);
  const pos = placement({ ...b, y: 0 }, 150, "上");
  assert.ok(pos.y > 60 && pos.x >= 0 && pos.x + pos.w <= 1280);
});
test("Markdown 保留多行说明，避免用户文字插入外部图片或标签", () => {
  const md = section(
    step("", "标题\n## 二", "![图](https://x)\n<script>"),
    2,
    "data:image/png;base64,AA==",
  );
  assert.equal(md.match(/^## /gm).length, 1);
  assert.equal(md.match(/!\[/g).length, 1);
  assert.ok(!md.includes("<script>"));
  assert.ok(md.includes("  \n"));
  assert.ok(md.endsWith("(data:image/png;base64,AA==)\n\n"));
});
test("空文案使用中文标题与引导", () => {
  const md = section(step("", "  "), 1, "data:image/png;base64,AA==");
  assert.match(md, /第 1 步 · 未命名步骤/);
  assert.match(md, /点击截图中的高亮区域/);
});
test("没有 MediaRecorder 时安全返回不支持", () => {
  assert.equal(webmType(), undefined);
});

import { sortScreenshots, copyProject } from "../src/core.ts";
import { pixels, publishProject } from "../src/privacy.ts";

test("批量导入按文件名各段数字自然排序，保留重名顺序和输入列表", () => {
  const files = [
    "截图10-1.png",
    "截图2-11.png",
    "截图2-3.png",
    "截图1.png",
    "截图2-3.png",
  ].map((name, i) => ({ name, i }));
  assert.deepEqual(
    sortScreenshots(files).map((f) => f.i),
    [3, 2, 4, 1, 0],
  );
  assert.deepEqual(
    files.map((f) => f.i),
    [0, 1, 2, 3, 4],
  );
  assert.deepEqual(sortScreenshots([files[1]]), [files[1]]);
});

test("旧版项目补齐空隐私框，新步骤的默认热点和隐私框相互独立", () => {
  const legacy = structuredClone(project);
  delete legacy.steps[0].masks;
  assert.deepEqual(parseProject(JSON.stringify(legacy)), project);
  const a = step("", "A"),
    b = step("", "B");
  a.box.x = 5;
  a.masks.push({ style: "solid", box: a.box });
  assert.equal(b.box.x, 40);
  assert.deepEqual(b.masks, []);
});

function maskedProject() {
  const p = copyProject(project);
  p.steps[0].masks = ["solid", "mosaic", "blur"].map((style) => ({
    style,
    box: { ...b },
  }));
  return p;
}
test("多框可独立编辑，撤销快照保留位置、样式和数量", () => {
  const p = maskedProject(),
    before = copyProject(p);
  const masks = p.steps[0].masks;
  masks[0].box.x = 10;
  masks[1].style = "solid";
  masks.splice(2, 1);
  assert.deepEqual(before, maskedProject());
  assert.deepEqual(parseProject(JSON.stringify(p)), p);
});
test("隐私框类型、样式和坐标异常均拒绝导入", () => {
  for (const masks of [
    null,
    {},
    [null],
    [{ style: "toString", box: b }],
    [{ style: "blur", box: { ...b, w: 0 } }],
    [{ style: "mosaic", box: { ...b, y: 99 } }],
    [{ style: "solid", box: { ...b, x: "0" } }],
  ]) {
    const p = maskedProject();
    p.steps[0].masks = masks;
    assert.throws(() => parseProject(JSON.stringify(p)), /隐私框/);
  }
});
test("隐私框朝外取整，覆盖小数边缘且不越界", () => {
  assert.deepEqual(pixels({ x: 12.1, y: 25, w: 24.5, h: 75 }, 101, 71), {
    x: 12,
    y: 17,
    w: 25,
    h: 54,
  });
});
test("发布前固化图片，屏蔽额外原图字段，禁止内联未处理项目", async () => {
  const p = maskedProject();
  const raw = p.steps[0].image;
  p.original = p.steps[0].box.original = p.steps[0].backup = raw;
  p.steps.push(step("data:image/png;base64,Qg==", "其他"));
  assert.throws(() => inlineData(p));
  let count = 0;
  const safe = await publishProject(p, {
    bake: async (s) => {
      count++;
      assert.deepEqual(s.masks, maskedProject().steps[0].masks);
      return "data:image/png;base64,Qw==";
    },
  });
  assert.equal(count, 1);
  assert.equal(inlineData(safe).includes(raw), false);
  assert.deepEqual(safe.steps[0].masks, []);
  assert.deepEqual(p.steps[0].masks, maskedProject().steps[0].masks);
  assert.equal(p.steps[0].image, raw);
  assert.deepEqual(safe.steps[1], p.steps[1]);
});
test("固化失败或返回原图时中止发布", async () => {
  await assert.rejects(
    publishProject(maskedProject(), { bake: async (s) => s.image }),
  );
  await assert.rejects(
    publishProject(maskedProject(), {
      bake: async () => {
        throw Error("编码失败");
      },
    }),
    /编码失败/,
  );
});
