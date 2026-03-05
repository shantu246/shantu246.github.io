const STORAGE_KEY = "daily-8-grid-app-v2";
const FONT_KEY = "daily-8-grid-font";

const defaultCategories = [
  { id: crypto.randomUUID(), name: "阅读", color: "#b7aedf" },
  { id: crypto.randomUUID(), name: "学习", color: "#a9d4ea" },
  { id: crypto.randomUUID(), name: "健身", color: "#b9d8c4" },
  { id: crypto.randomUUID(), name: "出游", color: "#f3d6a4" },
  { id: crypto.randomUUID(), name: "早睡", color: "#d6b9e9" },
  { id: crypto.randomUUID(), name: "整理", color: "#f4b7cb" },
  { id: crypto.randomUUID(), name: "社交", color: "#9fd9d0" },
  { id: crypto.randomUUID(), name: "兴趣", color: "#f2b3a8" },
];

let monthCursor = new Date();
let yearCursor = new Date().getFullYear();
const todayKey = getDateKey();

const state = loadState();
applySavedFont();
boot();

function boot() {
  const todayText = document.querySelector("#todayText");
  if (todayText) todayText.textContent = formatTodayLabel();

  initTodayPage();
  initMonthPage();
  initYearPage();
  initJournalPage();
}

function initTodayPage() {
  const grid = document.querySelector("#grid");
  if (!grid) return;

  ensureDailyDoneState(todayKey);
  const els = {
    streakText: document.querySelector("#streakText"),
    grid,
    doneCount: document.querySelector("#doneCount"),
    progressBar: document.querySelector("#progressBar"),
    addForm: document.querySelector("#addForm"),
    nameInput: document.querySelector("#nameInput"),
    colorInput: document.querySelector("#colorInput"),
    categoryList: document.querySelector("#categoryList"),
    stickerPanel: document.querySelector("#stickerPanel"),
    resetTodayBtn: document.querySelector("#resetTodayBtn"),
    celebrationOverlay: document.querySelector("#celebrationOverlay"),
    closeCelebrateBtn: document.querySelector("#closeCelebrateBtn"),
    confettiLayer: document.querySelector("#confettiLayer"),
    gridItemTemplate: document.querySelector("#gridItemTemplate"),
    categoryItemTemplate: document.querySelector("#categoryItemTemplate"),
  };

  els.addForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = els.nameInput.value.trim();
    const color = els.colorInput.value;
    if (!name) return;
    if (state.categories.length >= 8) return alert("最多 8 个分类");
    state.categories.push({ id: crypto.randomUUID(), name, color });
    els.nameInput.value = "";
    persist();
    renderToday();
  });

  els.resetTodayBtn?.addEventListener("click", () => {
    state.doneByDate[todayKey] = {};
    persist();
    renderToday();
  });

  els.closeCelebrateBtn?.addEventListener("click", () => {
    els.celebrationOverlay?.classList.add("hidden");
    if (els.confettiLayer) els.confettiLayer.innerHTML = "";
  });

  function toggleDone(categoryId) {
    const doneMap = state.doneByDate[todayKey] || {};
    doneMap[categoryId] = !doneMap[categoryId];
    state.doneByDate[todayKey] = doneMap;
    persist();
    renderToday();
  }

  function renderGrid() {
    els.grid.innerHTML = "";
    const doneMap = state.doneByDate[todayKey] || {};
    state.categories.forEach((category) => {
      const node = els.gridItemTemplate.content.firstElementChild.cloneNode(true);
      const done = !!doneMap[category.id];
      node.querySelector(".dot").style.backgroundColor = category.color;
      node.querySelector(".name").textContent = category.name;
      node.querySelector(".status").textContent = done ? "已完成" : "未完成";
      if (done) {
        node.classList.add("done");
        node.style.background = category.color;
      }
      node.addEventListener("click", () => toggleDone(category.id));
      els.grid.appendChild(node);
    });
    for (let i = state.categories.length; i < 8; i += 1) {
      const empty = document.createElement("div");
      empty.className = "grid-item";
      empty.style.opacity = "0.45";
      empty.innerHTML = "<span class='name'>空位</span><span class='status'>可添加新分类</span>";
      els.grid.appendChild(empty);
    }
  }

  function renderCategoryList() {
    els.categoryList.innerHTML = "";
    state.categories.forEach((category) => {
      const li = els.categoryItemTemplate.content.firstElementChild.cloneNode(true);
      const swatch = li.querySelector(".swatch");
      const nameInput = li.querySelector(".category-name");
      const colorInput = li.querySelector(".category-color");
      const delBtn = li.querySelector(".btn-danger");
      swatch.style.backgroundColor = category.color;
      nameInput.value = category.name;
      colorInput.value = category.color;
      nameInput.addEventListener("change", () => {
        category.name = nameInput.value.trim() || category.name;
        persist();
        renderToday();
      });
      colorInput.addEventListener("input", () => {
        category.color = colorInput.value;
        persist();
        renderToday();
      });
      delBtn.addEventListener("click", () => {
        state.categories = state.categories.filter((c) => c.id !== category.id);
        const doneMap = state.doneByDate[todayKey] || {};
        delete doneMap[category.id];
        state.doneByDate[todayKey] = doneMap;
        persist();
        renderToday();
      });
      els.categoryList.appendChild(li);
    });
  }

  function renderToday() {
    state.categories = state.categories.slice(0, 8);
    renderGrid();
    renderCategoryList();
    const doneMap = state.doneByDate[todayKey] || {};
    const doneCount = state.categories.filter((c) => doneMap[c.id]).length;
    if (els.doneCount) els.doneCount.textContent = String(doneCount);
    if (els.progressBar) els.progressBar.style.width = `${Math.round((doneCount / 8) * 100)}%`;

    const full = state.categories.length === 8 && doneCount === 8;
    els.stickerPanel?.classList.toggle("hidden", !full);
    if (els.streakText) els.streakText.textContent = `连续全满天数：${getCurrentStreak()} 天`;

    const celebrated = state.celebratedDates[todayKey];
    if (full && !celebrated && els.celebrationOverlay) {
      els.celebrationOverlay.classList.remove("hidden");
      spawnConfetti(els.confettiLayer);
      state.celebratedDates[todayKey] = true;
      persist();
    }
    if (!full && celebrated) {
      delete state.celebratedDates[todayKey];
      persist();
    }
  }

  renderToday();
}

function initMonthPage() {
  const monthGrid = document.querySelector("#monthGrid");
  if (!monthGrid) return;
  const monthLabel = document.querySelector("#monthLabel");
  document.querySelector("#prevMonthBtn")?.addEventListener("click", () => {
    monthCursor = new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1);
    render();
  });
  document.querySelector("#nextMonthBtn")?.addEventListener("click", () => {
    monthCursor = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1);
    render();
  });

  function render() {
    const y = monthCursor.getFullYear();
    const m = monthCursor.getMonth();
    monthLabel.textContent = `${y} 年 ${m + 1} 月`;
    monthGrid.innerHTML = "";
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    for (let i = 0; i < first; i += 1) monthGrid.appendChild(createMonthCell("", "#f3f4f6", true));
    for (let day = 1; day <= days; day += 1) {
      const key = getDateKey(new Date(y, m, day));
      monthGrid.appendChild(createMonthCell(String(day), getDayStatusColor(key), false));
    }
  }
  render();
}

function initYearPage() {
  const yearGrid = document.querySelector("#yearGrid");
  if (!yearGrid) return;
  const yearLabel = document.querySelector("#yearLabel");
  document.querySelector("#prevYearBtn")?.addEventListener("click", () => {
    yearCursor -= 1;
    render();
  });
  document.querySelector("#nextYearBtn")?.addEventListener("click", () => {
    yearCursor += 1;
    render();
  });

  function render() {
    yearLabel.textContent = `${yearCursor} 年`;
    yearGrid.innerHTML = "";
    const start = new Date(yearCursor, 0, 1);
    const end = new Date(yearCursor + 1, 0, 1);
    for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
      const dot = document.createElement("span");
      dot.className = "year-dot";
      dot.style.background = getDayStatusColor(getDateKey(d));
      dot.title = getDateKey(d);
      yearGrid.appendChild(dot);
    }
  }
  render();
}

function initJournalPage() {
  const moodGroup = document.querySelector("#moodGroup");
  const noteInput = document.querySelector("#noteInput");
  const saveJournalBtn = document.querySelector("#saveJournalBtn");
  const fontSelect = document.querySelector("#fontSelect");
  const saveFontBtn = document.querySelector("#saveFontBtn");
  if (!moodGroup && !fontSelect) return;

  ensureJournalState(todayKey);
  if (noteInput) noteInput.value = state.journalByDate[todayKey].note || "";

  moodGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest(".mood-btn");
    if (!btn) return;
    state.journalByDate[todayKey].mood = btn.dataset.mood;
    persist();
    renderMood(moodGroup, state.journalByDate[todayKey].mood);
  });
  renderMood(moodGroup, state.journalByDate[todayKey].mood);

  saveJournalBtn?.addEventListener("click", () => {
    state.journalByDate[todayKey].note = noteInput.value.trim();
    persist();
    alert("日志已保存");
  });

  if (fontSelect) {
    const saved = localStorage.getItem(FONT_KEY);
    if (saved) fontSelect.value = saved;
  }
  saveFontBtn?.addEventListener("click", () => {
    const font = fontSelect.value;
    localStorage.setItem(FONT_KEY, font);
    document.documentElement.style.setProperty("--ui-font", font);
    alert("字体已保存");
  });
}

function createMonthCell(dayText, dotColor, isOff) {
  const cell = document.createElement("div");
  cell.className = `month-cell${isOff ? " off" : ""}`;
  const day = document.createElement("span");
  day.className = "month-day";
  day.textContent = dayText;
  const dot = document.createElement("span");
  dot.className = "day-dot";
  dot.style.background = dotColor;
  cell.append(day, dot);
  return cell;
}

function renderMood(group, mood) {
  group?.querySelectorAll(".mood-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mood === mood);
  });
}

function getDayStatusColor(dateKey) {
  const doneMap = state.doneByDate[dateKey] || {};
  const doneCount = state.categories.filter((c) => doneMap[c.id]).length;
  if (doneCount >= 8 && state.categories.length === 8) {
    return "conic-gradient(#f2b3a8,#f3d6a4,#b9d8c4,#a9d4ea,#d6b9e9,#f2b3a8)";
  }
  if (doneCount >= 6) return "#b9d8c4";
  if (doneCount >= 3) return "#f3d6a4";
  if (doneCount >= 1) return "#a9d4ea";
  return "#e5e7eb";
}

function getCurrentStreak() {
  let streak = 0;
  const cursor = new Date();
  while (true) {
    const key = getDateKey(cursor);
    const doneMap = state.doneByDate[key] || {};
    const doneCount = state.categories.filter((c) => doneMap[c.id]).length;
    if (!(state.categories.length === 8 && doneCount === 8)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function spawnConfetti(layer) {
  if (!layer) return;
  layer.innerHTML = "";
  const colors = ["#f2b3a8", "#f3d6a4", "#b9d8c4", "#a9d4ea", "#d6b9e9", "#f4b7cb"];
  for (let i = 0; i < 120; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = `${2.2 + Math.random() * 1.8}s`;
    piece.style.animationDelay = `${Math.random() * 0.8}s`;
    layer.appendChild(piece);
  }
}

function ensureDailyDoneState(dateKey) {
  if (!state.doneByDate[dateKey]) state.doneByDate[dateKey] = {};
}

function ensureJournalState(dateKey) {
  if (!state.journalByDate[dateKey]) state.journalByDate[dateKey] = { mood: "", note: "" };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { categories: [...defaultCategories], doneByDate: {}, journalByDate: {}, celebratedDates: {} };
    const parsed = JSON.parse(raw);
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories.slice(0, 8) : [...defaultCategories],
      doneByDate: parsed.doneByDate && typeof parsed.doneByDate === "object" ? parsed.doneByDate : {},
      journalByDate: parsed.journalByDate && typeof parsed.journalByDate === "object" ? parsed.journalByDate : {},
      celebratedDates: parsed.celebratedDates && typeof parsed.celebratedDates === "object" ? parsed.celebratedDates : {},
    };
  } catch {
    return { categories: [...defaultCategories], doneByDate: {}, journalByDate: {}, celebratedDates: {} };
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function applySavedFont() {
  const saved = localStorage.getItem(FONT_KEY);
  if (saved) document.documentElement.style.setProperty("--ui-font", saved);
}

function getDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatTodayLabel() {
  const d = new Date();
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
