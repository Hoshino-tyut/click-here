# 点这里 · ClickHere

**把几张软件截图，变成一份能跟着点的离线互动教程。** 每张截图是一步，在图上框出要点的按钮，写一句提示，导出一个文件发给对方，对方双击就能一步步练。

**Turn a few screenshots into an offline, click-along tutorial.** Each screenshot is one step. Draw a box around the button to click, write a short hint, and export a single file. The other person opens it and practices step by step.

纯前端，无需账号或后端。截图、草稿和导出都在浏览器本地处理。
Frontend only. No account, no backend. Screenshots, drafts and exports stay in your browser.

[简体中文](#简体中文) · [English](#english) · [MIT License](LICENSE)

![点这里工作室：左侧步骤列表，中间框选热点，右侧编辑提示](docs/studio.png)

---

## 简体中文

### 适合谁

- 要教家人、同事或同学用某个软件，又不想一遍遍重复同样的步骤。
- 想发一份教程，但对方不方便装软件、注册账号或联网看视频。
- 截图里有账号、姓名等敏感信息，需要在分享前打码。

### 本地试玩

推荐 Node.js 22.18 及以上。

```powershell
git clone https://github.com/Hoshino-tyut/click-here.git
cd click-here
npm.cmd ci
npm.cmd run dev
```

macOS 和 Linux 把 `npm.cmd` 换成 `npm`。打开终端显示的本地地址，点右上角 **试玩**。首次打开会载入四步示例「如何创建相册」，示例画面全部由本地代码绘制。之后可以在 **项目 → 载入演示项目** 重新体验。

<!-- 建议补充：如果以后把 dist/ 发布到 GitHub Pages，在这里放“在线试玩”链接，访客不用装 Node 就能体验工作室。 -->

### 做一个教程

1. **项目 → 新建项目**，点顶部名称改名。拖入多张 PNG、JPEG 或 WebP，或点 **添加截图** 多选。每批按文件名自然排序后追加，例如「截图1、截图2、截图10」。
2. 拖动左侧卡片调整顺序。
3. 在截图上拖出矩形，框住要点的位置。拖动内部移动，拖动边角缩放。
4. 需要时用 **隐私打码** 遮住敏感信息，写好标题、引导和点错提示。
5. 点 **试玩** 检查，再点 **导出 HTML**，把下载的文件发给对方。想以后继续修改，另存一份 **项目 → 导出 JSON**。

![试玩时只有目标区域高亮，并显示本步引导](docs/preview.png)

### 核心特性

- **批量导入截图**：一次拖入多张，自动按文件名排序，每张生成一步，可一次撤销整批。
- **互动 HTML**：导出的文件包含播放器、样式和图片，离线双击即可打开。点高亮区域进入下一步，点错会提示并闪烁目标。
- **自动演示视频**：导出 1280 × 720 的无声 WebM，包含聚光灯、提示气泡、光标移动和点击波纹。
- **图文 Markdown**：导出一个 `.md` 文件，截图以图片数据内嵌，带编号高亮框。
- **像素级隐私打码**：深色遮罩、马赛克或模糊。导出时打码会写进图片像素，不再保留原图。
- **本地草稿**：自动保存在浏览器 IndexedDB，支持撤销和重做。

![第一张照片用马赛克，第二张用模糊，头像用深色遮罩](docs/privacy.png)

**账号、证件号等敏感内容请用深色遮罩，并向外多框一点。** 模糊和马赛克仍会保留大致颜色与轮廓。导出的 JSON 也会固化打码，重新导入后无法撤掉已经固化的部分。

### 对方怎么打开

双击 HTML，用允许本地文件运行脚本的现代浏览器打开。部分手机文件管理器和聊天软件的预览窗口会禁用脚本，请先保存文件，再用浏览器打开。

| 快捷键 | 操作 |
| --- | --- |
| → / ← | 下一步 / 上一步 |
| Enter / 空格 | 激活当前按钮，没有按钮聚焦时进入下一步 |
| F | 切换聚焦和全景 |
| R | 重玩 |

### 目录结构

```text
click-here/
├─ index.html            # 工作室入口
├─ src/
│  ├─ main.ts, ui.ts     # 工作室交互与布局
│  ├─ core.ts            # 热点几何、排序、项目校验
│  ├─ privacy.ts         # 像素打码与发布项目
│  ├─ storage.ts         # 草稿、压缩、下载
│  ├─ demo.ts            # 演示项目
│  ├─ export.ts          # 组合离线 HTML
│  ├─ player.js/.css     # 无依赖播放器
│  ├─ guide.ts           # 画布标注与 Markdown
│  └─ video.ts           # WebM 录制
├─ tests/                # Node 单元测试与 Playwright 测试
└─ docs/                 # 截图
```

### 构建和测试

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

把 `dist/` 发布到静态站点即可部署工作室。工作室需要通过 HTTP 访问，导出的独立 HTML 可以直接在本地打开。

### 许可

[MIT](LICENSE) © 2026 Hoshino。Lucide 图标遵循[随附许可](public/LUCIDE-LICENSE.txt)。

---

## English

### Who it is for

- You keep explaining the same software steps to family, coworkers or classmates.
- You want to send a tutorial, but the other person cannot easily install software, sign up, or watch a video online.
- Your screenshots contain account names or other sensitive details that should be hidden before sharing.

### Try it locally

Node.js 22.18 or newer is recommended.

```bash
git clone https://github.com/Hoshino-tyut/click-here.git
cd click-here
npm ci
npm run dev
```

Open the local address printed in the terminal and click **试玩 (Play)** in the top right. The first visit loads a four-step sample, "如何创建相册" (How to create an album), drawn entirely by local code. Use **项目 (Project) → 载入演示项目 (Load demo project)** to see it again.

The studio interface is currently in Chinese; English glosses are added here to help you navigate.

<!-- Suggested: if dist/ is later published to GitHub Pages, add a "Try online" link here so visitors can use the studio without installing Node. -->

### Make a tutorial

1. Choose **项目 → 新建项目 (New project)** and click the name at the top to rename it. Drop in several PNG, JPEG or WebP files, or click **添加截图 (Add screenshots)**. Each batch is appended in natural filename order, such as "截图1, 截图2, 截图10".
2. Drag the cards on the left to reorder steps.
3. Drag a rectangle on the screenshot around the spot to click. Drag inside to move it, drag a corner to resize.
4. Use **隐私打码 (Privacy redaction)** to hide sensitive details if needed, and write the title, hint and wrong-click message.
5. Click **试玩 (Play)** to check, then **导出 HTML (Export HTML)** and send the downloaded file. To keep editing later, also save **项目 → 导出 JSON (Export JSON)**.

![Only the target area stays highlighted during playback](docs/preview.png)

### Features

- **Batch screenshot import**: drop several images at once, sorted by filename, one step per image, undo the whole batch at once.
- **Interactive HTML**: one file with the player, styles and images, opened offline by double-clicking. Clicking the highlighted area advances; a wrong click shows a hint and flashes the target.
- **Auto-play video**: export a silent 1280 × 720 WebM with spotlight, hint bubble, cursor movement and click ripple.
- **Illustrated Markdown**: one `.md` file with screenshots embedded as image data and numbered highlight boxes.
- **Pixel-level redaction**: dark cover, mosaic or blur. On export, redaction is baked into the image pixels and the original is not kept.
- **Local drafts**: saved automatically in the browser's IndexedDB, with undo and redo.

![Mosaic on the first photo, blur on the second, dark cover on the avatar](docs/privacy.png)

**Use the dark cover for account numbers, ID numbers and similar secrets, and draw the box a little larger.** Blur and mosaic still keep rough colors and outlines. Exported JSON also bakes in redaction, so baked areas cannot be undone after re-import.

### How the recipient opens it

Double-click the HTML and open it in a modern browser that allows scripts in local files. Some phone file managers and chat app previews disable scripts; save the file first, then open it with a browser.

| Key | Action |
| --- | --- |
| → / ← | Next / previous step |
| Enter / Space | Activate the focused button, otherwise advance |
| F | Toggle focus and overview |
| R | Restart |

### Project layout

```text
click-here/
├─ index.html            # Studio entry
├─ src/
│  ├─ main.ts, ui.ts     # Studio interactions and layout
│  ├─ core.ts            # Hotspot geometry, sorting, project validation
│  ├─ privacy.ts         # Pixel redaction and published project
│  ├─ storage.ts         # Drafts, compression, downloads
│  ├─ demo.ts            # Demo project
│  ├─ export.ts          # Offline HTML assembly
│  ├─ player.js/.css     # Dependency-free player
│  ├─ guide.ts           # Canvas annotation and Markdown
│  └─ video.ts           # WebM recording
├─ tests/                # Node unit tests and Playwright tests
└─ docs/                 # Screenshots
```

### Build and test

```bash
npm test
npm run build
npm run preview
```

Publish `dist/` to any static host to deploy the studio. The studio needs HTTP; exported standalone HTML files open directly from disk.

### License

[MIT](LICENSE) © 2026 Hoshino. Lucide icons are under the [bundled license](public/LUCIDE-LICENSE.txt).
