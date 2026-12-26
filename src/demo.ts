import { step, type Project } from "./core";

// All scenery is rendered locally. A fixed seed keeps thumbnails stable.
function landscape(k: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 420;
  const c = canvas.getContext("2d")!;
  let seed = k + 13;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [sky, haze, far, mid, near, base] = [
    ["#529fe1", "#f6faf0", "#93aecc", "#476c87", "#14444b", "#092f2c"],
    ["#9078bf", "#ffbf9a", "#d98684", "#9f5973", "#5c425f", "#392d4b"],
    ["#83c9e8", "#fff7d1", "#a0b588", "#83ae54", "#50934e", "#175749"],
    ["#306590", "#ffdbaf", "#8795b3", "#3d5e81", "#213d5b", "#132838"],
    ["#fb9c66", "#fff1a9", "#ef985a", "#d46136", "#aa4029", "#602027"],
    ["#393475", "#eea8c0", "#9e74aa", "#5d5389", "#303363", "#161936"],
  ][k];
  function gradient(y: number, end: number, a: string, b: string) {
    const g = c.createLinearGradient(0, y, 0, end);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(0, y, 720, end - y);
  }
  gradient(0, 266, sky, haze);
  if (k === 5)
    for (let j = 0; j < 150; j++) {
      c.fillStyle = "#ffffff99";
      c.fillRect(rand() * 720, rand() * 200, 2, 2);
    }
  if (k % 2 || k === 4) {
    c.fillStyle = "#fff9d5";
    c.shadowBlur = 60;
    c.shadowColor = "#fff5b5";
    c.beginPath();
    c.arc(k === 5 ? 510 : 430, 145, k === 1 ? 54 : 34, 0, 7);
    c.fill();
    c.shadowBlur = 0;
  } else
    for (let j = 0; j < 65; j++) {
      c.fillStyle = "#ffffff25";
      c.beginPath();
      const x = rand() * 820 - 50;
      c.ellipse(
        x,
        65 + Math.sin(x / 90) * 28 + rand() * 32,
        rand() * 80 + 12,
        rand() * 16,
        0,
        0,
        7,
      );
      c.fill();
    }
  const smooth = k === 2 || k === 4;
  for (let i = 0; i < 4; i++) {
    let noise = 0;
    for (let x = 0; x < 720; x++) {
      noise = noise * 0.96 + (rand() - 0.5) * 7;
      const z = x / 85 + i * 3 + k;
      const h = smooth
        ? 175 + i * 67 + Math.sin(z * 0.64) * 47 + Math.cos(z * 1.2) * 14
        : 148 +
          i * 58 +
          Math.sin(z) * 41 +
          Math.cos(z * 2.6) * 17 +
          Math.sin(z * 5) * 7 +
          noise;
      const y =
        i >= 2 && !smooth ? h - 95 * Math.pow(Math.abs(x - 360) / 360, 2) : h;
      c.fillStyle = [far, mid, near, base][i];
      c.fillRect(x, y, 1, 440);
      if (!smooth && !i && (k === 0 || k === 3)) {
        c.fillStyle = "#fff7ed";
        c.fillRect(
          x,
          y,
          1,
          Math.max(0, (148 - y) * 0.65 + noise + rand() * 13),
        );
      }
      if (i === 3 || (smooth && i > 0)) {
        if (k !== 4 && rand() > 0.49) {
          let size = smooth ? rand() ** 6 * 23 : rand() * 47 + 8;
          for (let a = 0; a < size; a += 2) {
            let w = a * (0.08 + rand() * 0.16);
            c.fillRect(x - w, y - size + a, w * 2 + 1, 3);
          }
        }
      }
    }
    if (i === 2 && !smooth) {
      const layer = c.getImageData(0, 0, 720, 270);
      gradient(264, 420, k === 0 ? "#71dcd8" : haze, k === 0 ? "#007e91" : mid);
      const water = c.getImageData(0, 264, 720, 156);
      for (let y = 0; y < 156; y++)
        for (let x = 0; x < 720; x++) {
          const idx = (y * 720 + x) * 4,
            src = ((260 - y) * 720 + Math.floor(x + rand() * y * 0.18)) * 4;
          for (let a = 0; a < 3; a++)
            water.data[idx + a] =
              water.data[idx + a] * 0.65 + layer.data[src + a] * 0.35;
        }
      c.putImageData(water, 0, 264);
      for (let j = 0; j < 450; j++) {
        c.fillStyle = "#ffffff42";
        c.fillRect(rand() * 720, 264 + rand() * 156, rand() * 40, 1);
      }
      // Frame the water with trees on the shore.
      i = 3;
      for (let x = 0; x < 720; x++) {
        const h =
          490 - 260 * Math.pow(Math.abs(x - 360) / 360, 3) + rand() * 26;
        c.fillStyle = base;
        c.fillRect(x, h, 1, 420);
        if (rand() < 0.16) {
          const s = rand() * 110;
          for (let a = 0; a < s; a++) {
            let w = a * (0.04 + rand() * 0.15);
            c.fillRect(x - w, h - s + a, w * 2, 2);
          }
        }
      }
    }
  }
  const pixels = c.getImageData(0, 0, 720, 420);
  for (let j = 0; j < pixels.data.length; j += 4) {
    const n = (rand() - 0.5) * 13;
    for (let a = 0; a < 3; a++) pixels.data[j + a] += n;
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

export function demo(): Project {
  const canvas = document.createElement("canvas");
  canvas.width = 2160;
  canvas.height = 1500;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  const purple = "#6454ed",
    ink = "#202337",
    gray = "#747a90";
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
  ) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function label(
    value: string,
    x: number,
    y: number,
    size = 18,
    color = ink,
    bold = 500,
  ) {
    c.fillStyle = color;
    c.font = bold + " " + size + 'px "Segoe UI","Microsoft YaHei",sans-serif';
    c.fillText(value, x, y);
  }
  function button(title: string, x: number, y: number, w: number) {
    rect(x, y, w, 46, 11, purple);
    label(title, x + 18, y + 30, 18, "white", 600);
  }
  rect(0, 0, 1080, 750, 0, "white");
  rect(0, 0, 1080, 62, 0, "#f1f2f6");
  ["#ff625b", "#ffbe42", "#32ca67"].forEach((v, i) =>
    rect(23 + i * 23, 24, 14, 14, 8, v),
  );
  label("‹    ›", 128, 40, 30, gray);
  rect(270, 12, 540, 38, 9, "white");
  label("lumina.app/albums", 469, 37, 16, gray);
  label("•••", 1013, 37, 20, gray);
  for (let i = 0; i < 6; i++) {
    c.save();
    c.translate(67, 105);
    c.rotate((i * Math.PI) / 3);
    rect(-6, -22, 12, 21, 6, "hsl(" + (i * 48 + 10) + ", 86%, 62%)");
    c.restore();
  }
  label("Lumina", 99, 115, 29, ink, 750);
  label("照片", 285, 113, 19, gray);
  label("相册", 382, 113, 19, purple, 700);
  label("收藏", 480, 113, 19, gray);
  rect(0, 148, 1080, 1, 0, "#e5e7ed");
  rect(380, 145, 42, 4, 2, purple);
  c.strokeStyle = gray;
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(926, 102, 10, 0, 7);
  c.stroke();
  c.beginPath();
  c.moveTo(934, 110);
  c.lineTo(942, 118);
  c.stroke();
  rect(980, 82, 46, 46, 24, "#ffddbf");
  label("H", 995, 113, 22, "#8f492c", 700);
  label("我的相册", 50, 223, 32, ink, 700);
  label("6", 198, 222, 23, gray);
  button("＋ 新建相册", 883, 186, 147);
  const photos = Array.from({ length: 6 }, (_, i) => landscape(i));
  photos.forEach((pic, i) => {
    const x = 50 + (i % 3) * 332,
      y = 267 + Math.floor(i / 3) * 236;
    c.save();
    rect(x, y, 315, 160, 14, "white");
    c.clip();
    c.drawImage(pic, x, y, 315, 160);
    c.restore();
    label(
      ["山湖之间", "落日余晖", "夏日原野", "雪山漫游", "沙丘日记", "蓝调时刻"][
        i
      ],
      x,
      y + 32 + 160,
      21,
      ink,
      600,
    );
    label([128, 64, 32, 86, 24, 56][i] + " 张", x + 242, y + 191, 16, gray);
  });
  const image = () => canvas.toDataURL("image/webp", 0.92);
  const make = (
    title: string,
    hint: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) =>
    step(image(), title, hint, {
      x: x / 10.8,
      y: y / 7.5,
      w: w / 10.8,
      h: h / 7.5,
    });
  const steps = [
    make(
      "新建相册",
      "点击右上角的「新建相册」按钮，开始创建你的第一个相册。",
      873,
      176,
      167,
      66,
    ),
  ];
  rect(0, 62, 1080, 688, 0, "#10152870");
  rect(260, 146, 560, 500, 24, "white");
  label("新建相册", 304, 210, 28, ink, 700);
  label("相册名称", 304, 269);
  rect(304, 288, 472, 56, 8, "#f2f3f9");
  label("旅行记忆", 322, 323, 19);
  label("选择封面", 304, 397);
  photos
    .slice(0, 3)
    .forEach((p, i) => c.drawImage(p, 304 + i * 161, 419, 150, 90));
  label("取消", 578, 596, 18, gray);
  button("创建相册", 660, 566, 116);
  steps.push(
    make(
      "选择封面",
      "相册名称已填好，点击中间的落日照片作为封面。",
      461,
      415,
      158,
      98,
    ),
  );
  c.strokeStyle = purple;
  c.lineWidth = 5;
  c.strokeRect(461, 415, 158, 98);
  rect(577, 425, 31, 31, 16, purple);
  label("✓", 585, 448, 20, "white");
  steps.push(
    make("确认创建", "封面选好了，点击「创建相册」保存。", 652, 558, 132, 62),
  );
  rect(280, 160, 520, 470, 0, "white");
  c.drawImage(photos[1], 390, 213, 300, 180);
  label("相册创建成功", 453, 455, 28, ink, 700);
  label("旅行记忆", 499, 500, 20, gray);
  button("查看相册", 482, 546, 116);
  steps.push(
    make("查看相册", "点击「查看相册」，完成本次体验。", 474, 538, 132, 62),
  );
  return { version: 1, name: "如何创建相册", steps };
}
