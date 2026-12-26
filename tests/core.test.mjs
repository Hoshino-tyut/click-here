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
