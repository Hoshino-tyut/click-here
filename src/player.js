// Embedded verbatim in the exported file. Keep this script dependency-free.
(() => {
  const $ = (s) => document.querySelector(s);
  const { name, steps } = JSON.parse($("#project").textContent);
  const stage = $("#stage"),
    hit = $("#hit"),
    main = $("main"),
    tip = $("article"),
    img = $("img");
  const narrow = matchMedia("(max-width:700px)");
  let i = 0,
    focusView = narrow.matches,
    timer,
    ready = false;
  narrow.onchange = () => {
    focusView = narrow.matches;
    view();
  };
  document.title = $("strong").textContent = name || "未命名教程";
  $("progress").max = steps.length;
  function layout() {
    if (!ready) return;
    const { box: b, side } = steps[i];
    const W = main.clientWidth,
      H = main.clientHeight;
    if (W <= 24 || H <= 24) return;
    const fit = Math.min(
      (W - 24) / img.naturalWidth,
      (H - 24) / img.naturalHeight,
    );
    const w = fit * img.naturalWidth,
      h = fit * img.naturalHeight;
    const scale = focusView
      ? Math.max(
          1,
          Math.min(
            (W * 0.73) / ((b.w * w) / 100),
            (H * 0.44) / ((b.h * h) / 100),
            Math.max(3, 1100 / w, 680 / h, 4400 / (b.w * w), 4400 / (b.h * h)),
          ),
        )
      : 1;
    const sw = w * scale,
      sh = h * scale;
    const x = focusView ? W / 2 : (w * (b.x + b.w / 2)) / 100 + (W - w) / 2;
    const y = focusView ? H / 2 : (h * (b.y + b.h / 2)) / 100 + (H - h) / 2;
    Object.assign(stage.style, {
      width: sw + "px",
      height: sh + "px",
      left: x - (sw * (b.x + b.w / 2)) / 100 + "px",
      top: y - (sh * (b.y + b.h / 2)) / 100 + "px",
    });
    const dx = (sw * b.w) / 200 + 18,
      dy = (sh * b.h) / 200 + 18;
    tip.style.maxHeight = "";
    const tw = tip.offsetWidth,
      th = tip.offsetHeight;
    const points = {
      上: [x - tw / 2, y - dy - th],
      下: [x - tw / 2, y + dy],
      左: [x - dx - tw, y - th / 2],
      右: [x + dx, y - th / 2],
    };
    const order = [side, "下", "上", "左", "右"];
    const best = order.find((s) => {
      if (!points[s]) return false;
      const [a, b] = points[s];
      return s === "上" || s === "下"
        ? b >= 8 && b + th <= H - 8
        : a >= 8 && a + tw <= W - 8;
    });
    if (!best) {
      // Oversized targets leave no room alongside the image.
      tip.style.maxHeight = H * 0.29 + "px";
      stage.style.height = sh * 0.65 + "px";
      stage.style.width = sw * 0.65 + "px";
      stage.style.top = (y - (sh * (b.y + b.h / 2)) / 100) * 0.65 + "px";
      stage.style.left =
        W * 0.175 + (x - (sw * (b.x + b.w / 2)) / 100) * 0.65 + "px";
    }
    const [a, t] = points[best] || [(W - tw) / 2, H - tip.offsetHeight - 8];
    tip.style.left = Math.max(8, Math.min(W - tw - 8, a)) + "px";
    tip.style.top = Math.max(8, Math.min(H - tip.offsetHeight - 8, t)) + "px";
  }
  function show() {
    clearTimeout(timer);
    ready = false;
    const s = steps[i];
    $("#counter").textContent =
      Math.min(i + 1, steps.length) + " / " + steps.length;
    $("progress").value = Math.min(i + 1, steps.length);
    $("#prev").disabled = !i;
    stage.hidden = tip.hidden = $("#view").hidden = !s;
    $("#done").hidden = !!s;
    if (!s) {
      $("#done button").focus();
      return;
    }
    tip.classList.remove("wrong");
    tip.scrollTop = 0;
    tip.querySelector("small").textContent = String(i + 1).padStart(2, "0");
    tip.querySelector("b").textContent = s.title || "第 " + (i + 1) + " 步";
    tip.querySelector("div").textContent = s.hint || "点击高亮区域继续";
    const b = s.box;
    Object.assign(hit.style, {
      left: b.x + "%",
      top: b.y + "%",
      width: b.w + "%",
      height: b.h + "%",
    });
    stage.style.visibility = "hidden";
    img.onload = () => {
      ready = true;
      layout();
      stage.style.visibility = "";
      if (!matchMedia("(prefers-reduced-motion:reduce)").matches) {
        stage.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 260 });
        tip.animate(
          [
            { transform: "translateY(8px)", opacity: 0 },
            { transform: "none", opacity: 1 },
          ],
          { duration: 230 },
        );
      }
    };
    img.src = s.image;
  }
  function change(n) {
    i = n;
    show();
  }
  hit.onclick = () => {
    if (ready) change(i + 1);
  };
  main.onclick = (e) => {
    if (
      !ready ||
      hit.contains(e.target) ||
      tip.contains(e.target) ||
      $("#done").contains(e.target)
    )
      return;
    const s = steps[i];
    tip.classList.add("wrong");
    tip.scrollTop = 0;
    tip.querySelector("div").textContent = s.error || "请点击高亮区域";
    layout();
    hit.animate([{ outlineColor: "#ffc047" }, { outlineColor: "white" }], {
      duration: 260,
      iterations: 3,
    });
    clearTimeout(timer);
    timer = setTimeout(() => {
      tip.classList.remove("wrong");
      tip.querySelector("div").textContent = s.hint || "点击高亮区域继续";
      layout();
    }, 1800);
  };
  $("#prev").onclick = () => change(Math.max(0, i - 1));
  $("#reset").onclick = $("#done button").onclick = () => change(0);
  function view() {
    $("#view").textContent = focusView ? "看全景" : "聚焦热点";
    layout();
  }
  $("#view").onclick = () => {
    focusView = !focusView;
    view();
  };
  function exit() {
    if ($("#close")) parent.postMessage("close-preview", "*");
  }
  if ($("#close")) $("#close").onclick = exit;
  window.onkeydown = (e) => {
    if (e.repeat) return;
    if (e.key === "Escape") exit();
    if (e.key === "ArrowLeft") $("#prev").click();
    if (e.key === "ArrowRight") hit.click();
    if (["Enter", " "].includes(e.key) && e.target.tagName !== "BUTTON") {
      e.preventDefault();
      hit.click();
    }
    if (e.key.toLowerCase() === "r") change(0);
    if (e.key.toLowerCase() === "f") $("#view").click();
  };
  // A cached image can load before the preview iframe has a layout box.
  new ResizeObserver(layout).observe(main);
  view();
  show();
})();
