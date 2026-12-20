/*!
 * Tech Visualizer · shared player engine
 * 非 ES Module：普通 <script> 引入，file:// 双击打开也能运行。
 * 负责：顶栏、步骤条、控制栏、快捷键、倍速、深链、失焦暂停。
 */
(function () {
  "use strict";

  var config = window.DEMO_CONFIG || {};
  var steps = Array.isArray(config.steps) ? config.steps : [];
  var app = document.getElementById("app");
  var stage = document.getElementById("stage");

  if (!app) return;

  var state = {
    index: 0,
    playing: false,
    speed: 1,
    timer: null
  };

  var isEmbed = /(?:^|[?&])embed=1(?:&|$)/.test(window.location.search);

  function create(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(label, action, extraClass) {
    var btn = create("button", "player-btn" + (extraClass ? " " + extraClass : ""), label);
    btn.type = "button";
    btn.setAttribute("data-action", action);
    return btn;
  }

  /* ---------- 挂载 UI ---------- */

  var topbar = create("header", "player-topbar");
  var back = create("a", "player-back", "← 返回全部演示");
  back.href = "../index.html";
  var brand = create("span", "player-brand", config.category || "TECH VISUALIZER");
  topbar.appendChild(back);
  topbar.appendChild(brand);

  var panel = create("section", "player-panel");
  var head = create("div", "player-head");
  var kicker = create("p", "player-kicker", "STEP 1 / 1");
  var title = create("h1", "player-title", "");
  title.id = "step-title";
  head.appendChild(kicker);
  head.appendChild(title);

  var desc = create("p", "player-desc", "");
  desc.id = "step-desc";
  desc.setAttribute("aria-live", "polite");

  var progress = create("div", "player-progress");
  progress.setAttribute("role", "progressbar");
  progress.setAttribute("aria-valuemin", "0");
  progress.setAttribute("aria-valuemax", "100");
  var progressBar = create("span", "player-progress-bar");
  progress.appendChild(progressBar);

  var controls = create("div", "player-controls");
  var prevBtn = button("← 上一步", "prev");
  var playBtn = button("▶ 播放", "play", "is-primary");
  var nextBtn = button("下一步 →", "next");
  var resetBtn = button("↺ 重置", "reset");

  var speedWrap = create("label", "player-speed");
  speedWrap.appendChild(create("span", "", "速度"));
  var speedSelect = document.createElement("select");
  [0.5, 1, 1.5, 2].forEach(function (value) {
    var option = document.createElement("option");
    option.value = String(value);
    option.textContent = value + "×";
    if (value === 1) option.selected = true;
    speedSelect.appendChild(option);
  });
  speedWrap.appendChild(speedSelect);

  controls.appendChild(prevBtn);
  controls.appendChild(playBtn);
  controls.appendChild(nextBtn);
  controls.appendChild(resetBtn);
  controls.appendChild(speedWrap);

  var dots = create("div", "player-dots");
  dots.setAttribute("role", "tablist");
  dots.setAttribute("aria-label", "步骤");

  panel.appendChild(head);
  panel.appendChild(desc);

  var dock = create("div", "player-dock");
  dock.setAttribute("role", "region");
  dock.setAttribute("aria-label", "播放器控制");

  var dockHead = create("div", "player-dock-head");
  var dockIndex = create("span", "player-dock-index", "");
  var dockTitle = create("span", "player-dock-title", "");
  dockHead.appendChild(dockIndex);
  dockHead.appendChild(dockTitle);

  dock.appendChild(dockHead);
  dock.appendChild(progress);
  dock.appendChild(controls);
  dock.appendChild(dots);

  if (stage) {
    var stageWrap = create("div", "player-stage");
    stage.parentNode.insertBefore(stageWrap, stage);
    stageWrap.appendChild(stage);
  }

  if (stage && stage.parentNode && stage.parentNode.parentNode === app) {
    app.insertBefore(topbar, stage.parentNode);
  } else {
    app.insertBefore(topbar, app.firstChild);
  }
  app.appendChild(panel);
  app.appendChild(dock);

  if (isEmbed) document.body.classList.add("is-embed");

  steps.forEach(function (step, i) {
    var dot = create("button", "player-dot");
    dot.type = "button";
    dot.setAttribute("role", "tab");
    dot.setAttribute("aria-label", "第 " + (i + 1) + " 步：" + (step.title || ""));
    dot.addEventListener("click", function () {
      pause();
      goTo(i);
    });
    dots.appendChild(dot);
  });

  /* ---------- 状态机 ---------- */

  function clamp(n) {
    return Math.max(0, Math.min(steps.length - 1, n));
  }

  function readHash() {
    var match = /(?:^|[#&])step=(\d+)/.exec(window.location.hash);
    if (!match) return null;
    var n = parseInt(match[1], 10);
    if (!n || n < 1 || n > steps.length) return null;
    return n - 1;
  }

  function writeHash(index) {
    if (!steps.length) return;
    var next = "#step=" + (index + 1);
    if (window.location.hash === next) return;
    try {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search + next
      );
    } catch (err) {
      /* file:// 下个别浏览器禁止 replaceState，忽略即可 */
    }
  }

  function clearTimer() {
    if (state.timer) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
  }

  function schedule() {
    clearTimer();
    if (!state.playing || !steps.length) return;
    var step = steps[state.index] || {};
    var duration =
      typeof step.duration === "number" && step.duration > 0 ? step.duration : 3000;
    state.timer = window.setTimeout(function () {
      if (state.index >= steps.length - 1) {
        setPlaying(false);
        return;
      }
      goTo(state.index + 1);
    }, duration / state.speed);
  }

  function setPlaying(value) {
    state.playing = !!value && steps.length > 0;
    playBtn.textContent = state.playing ? "⏸ 暂停" : "▶ 播放";
    playBtn.setAttribute("aria-pressed", state.playing ? "true" : "false");
    if (state.playing) schedule();
    else clearTimer();
  }

  function render() {
    if (!steps.length) {
      kicker.textContent = "NO STEPS";
      title.textContent = "这个演示还没有配置步骤";
      desc.textContent = "请在 DEMO_CONFIG.steps 中补充至少一个步骤。";
      dockIndex.textContent = "0 / 0";
      dockTitle.textContent = "未配置步骤";
      progressBar.style.width = "0%";
      return;
    }

    var step = steps[state.index] || {};
    kicker.textContent = "STEP " + (state.index + 1) + " / " + steps.length;
    title.textContent = step.title || "";
    desc.textContent = step.desc || "";
    dockIndex.textContent = state.index + 1 + " / " + steps.length;
    dockTitle.textContent = (step.title || "").replace(/^\d+\.\s*/, "");

    var pct = ((state.index + 1) / steps.length) * 100;
    progressBar.style.width = pct + "%";
    progress.setAttribute("aria-valuenow", String(Math.round(pct)));

    Array.prototype.forEach.call(dots.children, function (dot, i) {
      dot.classList.toggle("is-active", i === state.index);
      dot.setAttribute("aria-selected", i === state.index ? "true" : "false");
      dot.tabIndex = i === state.index ? 0 : -1;
    });

    prevBtn.disabled = state.index === 0;
    nextBtn.disabled = state.index === steps.length - 1;

    if (typeof config.renderStep === "function") {
      try {
        config.renderStep(state.index, step);
      } catch (err) {
        console.error("[TechVisualizer] renderStep 执行失败：", err);
      }
    }

    try {
      document.dispatchEvent(
        new CustomEvent("demo:step", { detail: { index: state.index, step: step } })
      );
    } catch (err) {
      /* 老浏览器不支持 CustomEvent 构造器时忽略 */
    }
  }

  function goTo(index, options) {
    if (!steps.length) return;
    options = options || {};
    state.index = clamp(index);
    if (!options.fromHash) writeHash(state.index);
    render();
    schedule();
  }

  function next() {
    goTo(state.index + 1);
  }

  function prev() {
    goTo(state.index - 1);
  }

  function play() {
    if (!steps.length) return;
    if (state.index >= steps.length - 1) goTo(0, { force: true });
    setPlaying(true);
  }

  function pause() {
    setPlaying(false);
  }

  function reset() {
    pause();
    goTo(0);
  }

  function toggle() {
    if (state.playing) pause();
    else play();
  }

  /* ---------- 交互 ---------- */

  controls.addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-action]");
    if (!btn) return;
    var action = btn.getAttribute("data-action");
    if (action === "prev") {
      pause();
      prev();
    } else if (action === "next") {
      pause();
      next();
    } else if (action === "play") {
      toggle();
    } else if (action === "reset") {
      reset();
    }
  });

  speedSelect.addEventListener("change", function () {
    state.speed = parseFloat(speedSelect.value) || 1;
    if (state.playing) schedule();
  });

  document.addEventListener("keydown", function (event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    var target = event.target;
    if (
      target &&
      target.closest &&
      target.closest("input, textarea, select, button, a, [contenteditable='true']")
    ) {
      return;
    }

    var key = event.key;
    if (key === " " || key === "Spacebar") {
      event.preventDefault();
      toggle();
    } else if (key === "ArrowRight") {
      event.preventDefault();
      pause();
      next();
    } else if (key === "ArrowLeft") {
      event.preventDefault();
      pause();
      prev();
    } else if (key === "r" || key === "R") {
      event.preventDefault();
      reset();
    } else if (key === "Home") {
      event.preventDefault();
      pause();
      goTo(0);
    } else if (key === "End") {
      event.preventDefault();
      pause();
      goTo(steps.length - 1);
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) pause();
  });

  window.addEventListener("blur", pause);

  window.addEventListener("hashchange", function () {
    var index = readHash();
    if (index != null && index !== state.index) goTo(index, { fromHash: true });
  });

  /* ---------- 启动 ---------- */

  var initial = readHash();
  goTo(initial == null ? 0 : initial, { fromHash: initial != null });

  window.TechVisualizer = {
    goTo: goTo,
    next: next,
    prev: prev,
    play: play,
    pause: pause,
    reset: reset,
    get index() {
      return state.index;
    },
    get playing() {
      return state.playing;
    }
  };
})();
