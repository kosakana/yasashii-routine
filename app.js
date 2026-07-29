import {
  ALL_DAYS,
  BASE_CATEGORIES,
  DAY_LABELS,
  DAY_ORDER,
  STORAGE_KEY,
  createInitialData,
  getDayLog,
  getTodayRoutines,
  localDateKey,
  makeId,
  reorderRoutines,
  setDayLog,
  toggleCompleted,
  validateBackup,
} from "./routine-core.js";

const app = document.querySelector("#app");
const celebration = document.querySelector("#celebration");
let data = loadData();
let activeView = "today";
let currentDay = localDateKey();
let editingId = null;
let draggedId = null;
let installPrompt = null;

const EFFECT_LABELS = {
  off: "オフ",
  soft: "控えめ",
  normal: "通常",
  full: "しっかり楽しむ",
};
const SHORT_MESSAGES = ["できた！", "ひとつ進んだね", "いい感じ"];
const ALL_MESSAGES = [
  "今日もできたね",
  "ここまで進めたよ",
  "おつかれさま",
  "今日の自分に、はなまる",
];

function loadData() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return validateBackup(stored) ? stored : createInitialData();
  } catch {
    return createInitialData();
  }
}

function saveAndRender(nextData = data) {
  data = nextData;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  render();
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function icon(name, className = "") {
  const paths = {
    check: '<path d="m6.5 12.4 3.4 3.3 7.7-8"/>',
    today:
      '<path d="M5 5.8h14v13H5zM8 3.8v4M16 3.8v4M5 9.2h14"/><path d="m8.5 14 2 2 4.3-4.5"/>',
    list:
      '<path d="M9 6h10M9 12h10M9 18h10"/><circle cx="5" cy="6" r=".8"/><circle cx="5" cy="12" r=".8"/><circle cx="5" cy="18" r=".8"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M12 3.6v2M12 18.4v2M3.6 12h2M18.4 12h2M6.1 6.1l1.4 1.4M16.5 16.5l1.4 1.4M17.9 6.1l-1.4 1.4M7.5 16.5l-1.4 1.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit:
      '<path d="m5 16.8-.6 3 3-.6L18.7 7.9 16.1 5.3z"/><path d="m14.8 6.6 2.6 2.6"/>',
    trash:
      '<path d="M5.5 7.5h13M9 7.5V5h6v2.5M7.5 7.5l.8 12h7.4l.8-12M10 11v5M14 11v5"/>',
    grip:
      '<path d="M8 7h.01M8 12h.01M8 17h.01M16 7h.01M16 12h.01M16 17h.01" stroke-width="3"/>',
    sparkle:
      '<path d="M12 3.5c.6 4 2.3 5.7 6.5 6.5-4.2.8-5.9 2.5-6.5 6.5-.6-4-2.3-5.7-6.5-6.5 4.2-.8 5.9-2.5 6.5-6.5Z"/><path d="M18.2 15.4c.2 1.5.9 2.2 2.3 2.5-1.4.3-2.1 1-2.3 2.5-.2-1.5-.9-2.2-2.3-2.5 1.4-.3 2.1-1 2.3-2.5Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    download: '<path d="M12 4v11M8 11l4 4 4-4M5 19h14"/>',
    upload: '<path d="M12 16V5M8 9l4-4 4 4M5 19h14"/>',
  };
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}

function navButton(view, label, iconName) {
  const current = activeView === view ? "is-active" : "";
  return `<button class="${current}" data-action="navigate" data-view="${view}">
    ${icon(iconName)}<span>${label}</span>
  </button>`;
}

function shell(content) {
  app.innerHTML = `
    <div class="app-shell" data-theme="${data.settings.theme}"
      data-mode="${data.settings.colorMode}" data-font="${data.settings.fontScale}">
      <header class="topbar">
        <button class="brand" data-action="navigate" data-view="today">
          <span class="brand-mark">${icon("sparkle")}</span>
          <span><strong>やさしいルーティン</strong><small>できたことを、ひとつずつ</small></span>
        </button>
        <nav class="desktop-nav" aria-label="メインメニュー">
          ${navButton("today", "今日", "today")}
          ${navButton("routines", "ルーティン", "list")}
          ${navButton("settings", "設定", "settings")}
        </nav>
      </header>
      <main class="main-content">${content}</main>
      <nav class="mobile-nav" aria-label="メインメニュー">
        ${navButton("today", "今日", "today")}
        ${navButton("routines", "ルーティン", "list")}
        ${navButton("settings", "設定", "settings")}
      </nav>
      <div id="modal-root"></div>
    </div>`;
}

function formatToday() {
  return new Intl.DateTimeFormat("ja-JP", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date());
}

function progressRing(progress) {
  const radius = 31;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;
  return `<div class="progress-ring" aria-label="進捗 ${progress}%">
    <svg viewBox="0 0 76 76" aria-hidden="true">
      <circle class="ring-track" cx="38" cy="38" r="${radius}"/>
      <circle class="ring-value" cx="38" cy="38" r="${radius}"
        stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"/>
    </svg><strong>${progress}%</strong>
  </div>`;
}

function renderToday() {
  const routines = getTodayRoutines(data);
  const log = getDayLog(data, currentDay);
  const completedCount = routines.filter((routine) =>
    log.completedIds.includes(routine.id),
  ).length;
  const remaining = Math.max(0, routines.length - completedCount);
  const progress = routines.length
    ? Math.round((completedCount / routines.length) * 100)
    : 0;
  const next = routines.find((routine) => !log.completedIds.includes(routine.id));
  const countSetting = data.settings.visibleCount ?? "all";
  const unfinished = routines.filter((routine) => !log.completedIds.includes(routine.id));
  const visible = data.settings.viewMode === "focus" && next
    ? [next]
    : countSetting === "all"
      ? routines
      : (unfinished.length ? unfinished : routines).slice(0, Number(countSetting));

  if (!routines.length) {
    shell(`
      <section class="welcome-row">
        <div><p class="date-label">${formatToday()}</p><h1>今日も、自分のペースで。</h1>
        <p>ひとつできたら、それでちゃんと前進です。</p></div>
        ${progressRing(0)}
      </section>
      <section class="empty-card"><span>✦</span><h2>今日は、ゆったりの日</h2>
        <p>表示するルーティンはまだありません。</p>
        <button class="primary-button" data-action="add">${icon("plus")}追加する</button>
      </section>`);
    return;
  }

  const items = visible.map((routine) => {
    const done = log.completedIds.includes(routine.id);
    const isNext = next?.id === routine.id;
    return `<article class="today-item ${done ? "is-complete" : ""} ${isNext ? "is-next" : ""}">
      <button class="check-button" data-action="toggle" data-id="${routine.id}"
        aria-pressed="${done}" aria-label="${escapeHtml(routine.title)}を${done ? "未完了に戻す" : "完了にする"}">
        ${icon("check")}
      </button>
      <div class="today-item-text">
        <strong>${escapeHtml(routine.title)}</strong>
        <span>${escapeHtml(routine.category)}</span>
      </div>
      ${isNext && !done ? '<span class="next-badge">NEXT</span>' : ""}
    </article>`;
  }).join("");

  shell(`
    <section class="today-page">
      <section class="welcome-row">
        <div><p class="date-label">${formatToday()}</p><h1>今日も、自分のペースで。</h1>
        <p>ひとつできたら、それでちゃんと前進です。</p></div>
        ${progressRing(progress)}
      </section>
      <section class="next-card">
        <div><span>次にやること</span><strong>${
          next
            ? escapeHtml(next.title)
            : log.stopped
              ? "今日はここまでで大丈夫"
              : "今日の分はできました"
        }</strong></div>
        <aside>${remaining ? `あと <strong>${remaining}</strong> 個` : "はなまる"}</aside>
      </section>
      <div class="view-controls">
        <div class="view-switch" aria-label="表示方法">
          <button class="${data.settings.viewMode === "all" ? "is-active" : ""}"
            data-action="view-mode" data-value="all">全部表示</button>
          <button class="${data.settings.viewMode === "focus" ? "is-active" : ""}"
            data-action="view-mode" data-value="focus">ひとつずつ</button>
        </div>
        <label class="count-select">表示数
          <select data-action="visible-count" ${data.settings.viewMode === "focus" ? "disabled" : ""}>
            <option value="3" ${countSetting === "3" ? "selected" : ""}>3個</option>
            <option value="5" ${countSetting === "5" ? "selected" : ""}>5個</option>
            <option value="all" ${countSetting === "all" ? "selected" : ""}>全部</option>
          </select>
        </label>
      </div>
      <section class="today-list" aria-label="今日のルーティン">${items}</section>
      ${
        remaining && !log.stopped
          ? '<button class="stop-button" data-action="stop">今日はここまででOK</button>'
          : ""
      }
      ${
        log.stopped
          ? `<div class="stopped-note"><span>今日できたのは ${completedCount} 個。十分です。</span>
            <button class="text-button" data-action="resume">もう少し続ける</button></div>`
          : ""
      }
    </section>`);
}

function renderRoutines() {
  const rows = [...data.routines]
    .sort((a, b) => a.order - b.order)
    .map((routine, index) => {
      const days = routine.days.length === 7
        ? "毎日"
        : DAY_ORDER.filter((day) => routine.days.includes(day))
          .map((day) => DAY_LABELS[day]).join("・");
      return `<article class="manager-item" draggable="true" data-drag-id="${routine.id}">
        <span class="drag-handle" aria-label="並べ替え">${icon("grip")}</span>
        <div class="manager-body"><strong>${escapeHtml(routine.title)}</strong>
          <div><span class="category-pill">${escapeHtml(routine.category)}</span>
          <span class="days-summary">${days}</span></div>
        </div>
        <div class="manager-actions">
          <button data-action="move-up" data-id="${routine.id}" aria-label="ひとつ上へ"
            ${index === 0 ? "disabled" : ""}>↑</button>
          <button data-action="move-down" data-id="${routine.id}" aria-label="ひとつ下へ"
            ${index === data.routines.length - 1 ? "disabled" : ""}>↓</button>
          <button data-action="edit" data-id="${routine.id}" aria-label="${escapeHtml(routine.title)}を編集">${icon("edit")}</button>
          <button class="danger" data-action="delete" data-id="${routine.id}"
            aria-label="${escapeHtml(routine.title)}を削除">${icon("trash")}</button>
        </div>
      </article>`;
    }).join("");

  shell(`
    <section class="sub-page">
      <header class="page-heading"><div><p class="eyebrow">MY ROUTINES</p>
        <h1>わたしのルーティン</h1><p>順番はつまんで動かせます。</p></div>
        <button class="primary-button" data-action="add">${icon("plus")}追加</button>
      </header>
      <section class="routine-manager">${rows || '<div class="empty-mini">まだルーティンがありません。</div>'}</section>
    </section>`);
  bindDragEvents();
}

function settingButtons(values, current, action, labels) {
  return values.map((value) =>
    `<button class="${current === value ? "is-active" : ""}"
      data-action="${action}" data-value="${value}">${labels[value]}</button>`,
  ).join("");
}

function toggleSetting(key, label) {
  return `<label class="toggle-row"><span>${label}</span>
    <input type="checkbox" data-setting="${key}" ${data.settings[key] ? "checked" : ""}/>
    <span class="toggle-track" aria-hidden="true"></span></label>`;
}

function renderSettings() {
  shell(`
    <section class="sub-page settings-page">
      <header class="page-heading"><div><p class="eyebrow">SETTINGS</p>
        <h1>心地よさの設定</h1><p>使いやすい感じに、少しずつ。</p></div></header>
      <section class="settings-card">
        <header><h2>テーマカラー</h2><p>好きな空気感を選べます。</p></header>
        <div class="theme-options">
          ${[
            ["rose", "くすみピンク"],
            ["sage", "セージ"],
            ["lavender", "ラベンダー"],
            ["sky", "淡い水色"],
          ].map(([value, label]) =>
            `<button class="${data.settings.theme === value ? "is-active" : ""}"
              data-action="theme" data-value="${value}">${label}</button>`,
          ).join("")}
        </div>
      </section>
      <section class="settings-card">
        <header><h2>画面の見やすさ</h2><p>文字と明るさを調整できます。</p></header>
        <div class="setting-line"><span>画面</span><div>
          ${settingButtons(["system", "light", "dark"], data.settings.colorMode, "color-mode",
            { system: "端末に合わせる", light: "明るい", dark: "暗い" })}
        </div></div>
        <div class="setting-line"><span>文字サイズ</span><div>
          ${settingButtons(["normal", "large"], data.settings.fontScale, "font-scale",
            { normal: "標準", large: "大きめ" })}
        </div></div>
      </section>
      <section class="settings-card">
        <header><h2>達成エフェクト</h2><p>その日の気分に合わせられます。</p></header>
        <div class="effect-levels">
          ${settingButtons(Object.keys(EFFECT_LABELS), data.settings.effectLevel, "effect-level", EFFECT_LABELS)}
        </div>
        <div class="toggle-list">
          ${toggleSetting("sound", "音")}
          ${toggleSetting("vibration", "バイブレーション")}
          ${toggleSetting("confetti", "紙吹雪")}
          ${toggleSetting("messages", "メッセージ表示")}
        </div>
        <button class="secondary-button test-effect" data-action="test-effect">${icon("sparkle")}エフェクトを試す</button>
      </section>
      <section class="settings-card">
        <header><h2>データ</h2><p>この端末のブラウザ内だけに保存されます。</p></header>
        <div class="data-actions">
          <button class="secondary-button" data-action="backup">${icon("download")}バックアップ</button>
          <button class="secondary-button" data-action="restore">${icon("upload")}復元</button>
          <input id="restore-file" type="file" accept="application/json,.json" hidden />
        </div>
      </section>
      ${
        installPrompt
          ? `<section class="install-card"><div><strong>ホーム画面に追加できます</strong>
            <p>アプリのように、すぐ開けます。</p></div>
            <button class="primary-button" data-action="install">追加する</button></section>`
          : ""
      }
      <button class="reset-link" data-action="reset">最初の状態に戻す</button>
    </section>`);
}

function render() {
  if (activeView === "today") renderToday();
  if (activeView === "routines") renderRoutines();
  if (activeView === "settings") renderSettings();
}

function openRoutineForm(routine = null) {
  editingId = routine?.id ?? null;
  const draft = routine ?? {
    id: makeId(),
    title: "",
    category: "朝",
    days: [...ALL_DAYS],
    order: data.routines.length,
    createdAt: new Date().toISOString(),
  };
  const categories = [...new Set([...BASE_CATEGORIES, ...data.customCategories])];
  const root = document.querySelector("#modal-root");
  root.innerHTML = `
    <div class="modal-backdrop" data-action="close-modal">
      <form class="modal-card" id="routine-form">
        <header><div><p class="eyebrow">ROUTINE</p>
          <h2>${routine ? "ルーティンを編集" : "ルーティンを追加"}</h2></div>
          <button type="button" class="icon-button" data-action="close-modal" aria-label="閉じる">${icon("close")}</button>
        </header>
        <label class="field"><span>やること</span>
          <input name="title" value="${escapeHtml(draft.title)}" maxlength="60"
            placeholder="例：お水をひと口飲む" required autofocus />
        </label>
        <label class="field"><span>カテゴリー</span>
          <select name="category">${categories.map((category) =>
            `<option ${category === draft.category ? "selected" : ""}>${escapeHtml(category)}</option>`,
          ).join("")}</select>
        </label>
        <div class="add-category"><input name="newCategory" maxlength="16"
          placeholder="新しいカテゴリー"/><button type="button" class="text-button" data-action="add-category">追加</button></div>
        <fieldset class="days-field"><legend>表示する曜日</legend>
          <div class="day-buttons">${DAY_ORDER.map((day) =>
            `<label><input type="checkbox" name="days" value="${day}"
              ${draft.days.includes(day) ? "checked" : ""}/><span>${DAY_LABELS[day]}</span></label>`,
          ).join("")}</div>
          <button type="button" class="everyday-button" data-action="everyday">毎日にする</button>
        </fieldset>
        <footer><button type="button" class="secondary-button" data-action="close-modal">キャンセル</button>
          <button class="primary-button" type="submit">保存する</button></footer>
      </form>
    </div>`;
  root.querySelector("input[name=title]")?.focus();
}

function closeModal() {
  const root = document.querySelector("#modal-root");
  if (root) root.innerHTML = "";
  editingId = null;
}

function bindDragEvents() {
  document.querySelectorAll("[data-drag-id]").forEach((row) => {
    row.addEventListener("dragstart", () => {
      draggedId = row.dataset.dragId;
      row.classList.add("is-dragging");
    });
    row.addEventListener("dragend", () => {
      draggedId = null;
      row.classList.remove("is-dragging");
    });
    row.addEventListener("dragover", (event) => event.preventDefault());
    row.addEventListener("drop", () => {
      if (draggedId) saveAndRender(reorderRoutines(data, draggedId, row.dataset.dragId));
    });
  });
}

function moveRoutine(id, direction) {
  const sorted = [...data.routines].sort((a, b) => a.order - b.order);
  const index = sorted.findIndex((item) => item.id === id);
  const target = sorted[index + direction];
  if (target) saveAndRender(reorderRoutines(data, id, target.id));
}

function playTone(isAll) {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const context = new Context();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.07, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55);
    gain.connect(context.destination);
    (isAll ? [523, 659, 784] : [659]).forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(context.currentTime + index * 0.1);
      oscillator.stop(context.currentTime + 0.4 + index * 0.1);
    });
    setTimeout(() => context.close(), 900);
  } catch {
    // Audio is optional.
  }
}

function triggerEffect(kind) {
  const settings = data.settings;
  if (settings.effectLevel === "off") return;
  if (settings.sound) playTone(kind === "all");
  if (settings.vibration && navigator.vibrate) {
    navigator.vibrate(kind === "all" ? [35, 45, 35] : 28);
  }
  const count = settings.effectLevel === "soft"
    ? (kind === "all" ? 12 : 5)
    : settings.effectLevel === "full"
      ? (kind === "all" ? 42 : 16)
      : (kind === "all" ? 26 : 10);
  const particles = settings.confetti
    ? Array.from({ length: count }, (_, index) =>
      `<i class="particle p${index % 4}" style="--x:${8 + ((index * 37) % 84)}%;
        --delay:${(index % 7) * 0.07}s;--duration:${1.2 + (index % 5) * 0.18}s"></i>`,
    ).join("")
    : "";
  const messages = kind === "all" ? ALL_MESSAGES : SHORT_MESSAGES;
  celebration.innerHTML = `<div class="celebration ${kind}">
    <div class="particles">${particles}</div>
    ${settings.messages ? `<div class="celebration-message">${icon("sparkle")}<span>${messages[Math.floor(Math.random() * messages.length)]}</span></div>` : ""}
  </div>`;
  setTimeout(() => {
    celebration.innerHTML = "";
  }, kind === "all" ? 3200 : 1800);
}

function backup() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `yasashii-routine-${currentDay}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function restore(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const restored = JSON.parse(String(reader.result));
      if (!validateBackup(restored)) throw new Error("invalid");
      if (confirm("今の内容をバックアップの内容に置き換えますか？")) {
        saveAndRender(restored);
      }
    } catch {
      alert("このファイルは読み込めませんでした。");
    }
  };
  reader.readAsText(file);
}

app.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  const value = button.dataset.value;
  const id = button.dataset.id;

  if (action === "navigate") {
    activeView = button.dataset.view;
    render();
  }
  if (action === "add") {
    if (activeView !== "routines") {
      activeView = "routines";
      render();
    }
    openRoutineForm();
  }
  if (action === "edit") openRoutineForm(data.routines.find((item) => item.id === id));
  if (action === "delete") {
    const routine = data.routines.find((item) => item.id === id);
    if (routine && confirm(`「${routine.title}」を削除しますか？`)) {
      saveAndRender({ ...data, routines: data.routines.filter((item) => item.id !== id) });
    }
  }
  if (action === "move-up") moveRoutine(id, -1);
  if (action === "move-down") moveRoutine(id, 1);
  if (action === "view-mode") {
    saveAndRender({ ...data, settings: { ...data.settings, viewMode: value } });
  }
  if (action === "toggle") {
    const before = getDayLog(data, currentDay);
    const wasDone = before.completedIds.includes(id);
    const nextData = toggleCompleted(data, currentDay, id);
    saveAndRender(nextData);
    if (!wasDone) {
      const routines = getTodayRoutines(nextData);
      const nextLog = getDayLog(nextData, currentDay);
      const allDone = routines.length && routines.every((item) => nextLog.completedIds.includes(item.id));
      triggerEffect(allDone ? "all" : "task");
    }
  }
  if (action === "stop") {
    const log = getDayLog(data, currentDay);
    saveAndRender(setDayLog(data, currentDay, log.completedIds, true));
  }
  if (action === "resume") {
    const log = getDayLog(data, currentDay);
    saveAndRender(setDayLog(data, currentDay, log.completedIds, false));
  }
  if (action === "theme" || action === "color-mode" || action === "font-scale" || action === "effect-level") {
    const key = {
      theme: "theme",
      "color-mode": "colorMode",
      "font-scale": "fontScale",
      "effect-level": "effectLevel",
    }[action];
    saveAndRender({ ...data, settings: { ...data.settings, [key]: value } });
  }
  if (action === "test-effect") triggerEffect("task");
  if (action === "backup") backup();
  if (action === "restore") document.querySelector("#restore-file")?.click();
  if (action === "install" && installPrompt) {
    await installPrompt.prompt();
    installPrompt = null;
    render();
  }
  if (action === "reset" && confirm("すべてのルーティンと記録を初期状態に戻しますか？")) {
    saveAndRender(createInitialData());
  }
});

app.addEventListener("change", (event) => {
  if (event.target.matches('[data-action="visible-count"]')) {
    saveAndRender({
      ...data,
      settings: { ...data.settings, visibleCount: event.target.value },
    });
  }
  if (event.target.matches("[data-setting]")) {
    const key = event.target.dataset.setting;
    saveAndRender({ ...data, settings: { ...data.settings, [key]: event.target.checked } });
  }
  if (event.target.id === "restore-file" && event.target.files?.[0]) {
    restore(event.target.files[0]);
  }
});

app.addEventListener("click", (event) => {
  const actionElement = event.target.closest("[data-action]");
  if (!actionElement) return;
  if (actionElement.dataset.action === "close-modal") {
    if (event.target === actionElement || actionElement.tagName === "BUTTON") closeModal();
  }
  if (actionElement.dataset.action === "everyday") {
    document.querySelectorAll('input[name="days"]').forEach((input) => {
      input.checked = true;
    });
  }
  if (actionElement.dataset.action === "add-category") {
    const form = document.querySelector("#routine-form");
    const input = form?.elements.newCategory;
    const select = form?.elements.category;
    const value = input?.value.trim();
    if (value && select) {
      if (![...select.options].some((option) => option.value === value)) {
        select.add(new Option(value, value));
      }
      select.value = value;
      input.value = "";
    }
  }
});

app.addEventListener("submit", (event) => {
  if (event.target.id !== "routine-form") return;
  event.preventDefault();
  const form = new FormData(event.target);
  const title = String(form.get("title") ?? "").trim();
  const days = form.getAll("days").map(Number);
  if (!title || !days.length) {
    alert("やることと、表示する曜日を選んでください。");
    return;
  }
  const category = String(form.get("category"));
  const existing = editingId ? data.routines.find((item) => item.id === editingId) : null;
  const routine = {
    ...(existing ?? {
      id: makeId(),
      order: data.routines.length,
      createdAt: new Date().toISOString(),
    }),
    title,
    category,
    days,
  };
  const routines = existing
    ? data.routines.map((item) => item.id === routine.id ? routine : item)
    : [...data.routines, routine];
  const customCategories = BASE_CATEGORIES.includes(category)
    || data.customCategories.includes(category)
    ? data.customCategories
    : [...data.customCategories, category];
  closeModal();
  saveAndRender({ ...data, routines, customCategories });
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  if (activeView === "settings") render();
});

setInterval(() => {
  const nextDay = localDateKey();
  if (nextDay !== currentDay) {
    currentDay = nextDay;
    render();
  }
}, 30_000);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // Online use continues even when service workers are unavailable.
  });
}

render();
