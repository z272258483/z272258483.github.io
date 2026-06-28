const CONFIG = window.YIQI_HUA_CONFIG || {};
const PURCHASE_URL = CONFIG.purchaseUrl || "https://apps.apple.com/app/id0000000000";
const DRAWING_RESOURCES_URL = CONFIG.drawingResourcesUrl || "./resources/drawing-resources.json";
const DRAWING_RESOURCES_CACHE_KEY = "yiqi-hua-drawing-resources";
const AUTOSAVE_CANVAS_KEY = "yiqi-hua-autosaved-canvas";
const canvas = document.querySelector("#drawingCanvas");
const ctx = canvas ? canvas.getContext("2d", { willReadFrequently: true }) : null;
const promptText = document.querySelector("#promptText");
const turnLabel = document.querySelector("#turnLabel");
const turnButton = document.querySelector("#turnButton");
const clearButton = document.querySelector("#clearButton");
const saveButton = document.querySelector("#saveButton");
const undoButton = document.querySelector("#undoButton");
const redoButton = document.querySelector("#redoButton");
const newPrompt = document.querySelector("#newPrompt");
const sizeSlider = document.querySelector("#sizeSlider");
const sizePreview = document.querySelector("#sizePreview");
const confettiLayer = document.querySelector("#confettiLayer");
const startDrawingButton = document.querySelector("#startDrawing");
const checkoutLink = document.querySelector("#checkoutLink");
const studio = document.querySelector("#studio");
const promptCard = document.querySelector("#promptCard");
const promptCardText = document.querySelector("#promptCardText");
const promptTurnText = document.querySelector("#promptTurnText");
const resourceVersionText = document.querySelector("#resourceVersionText");
const resourceStatusText = document.querySelector("#resourceStatusText");
const resourcePackText = document.querySelector("#resourcePackText");

document.querySelectorAll("[data-config]").forEach((element) => {
  const value = CONFIG[element.dataset.config];
  if (value) element.textContent = value;
});

const DEFAULT_DRAWING_RESOURCES = {
  version: "bundled",
  updatedAt: "bundled",
  premiumLabel: "完整创作包",
  prompts: [
    "画一条会唱歌的小路",
    "给月亮设计一顶帽子",
    "画一座云朵游乐园",
    "让海底开一场舞会",
    "画一辆会飞的早餐车",
    "把今天的心情变成花园",
    "画一个住在星星里的家",
    "给雨滴画上朋友"
  ],
  hotUpdate: {
    mode: "network-first",
    description: "启动时优先检查最新资源，离线时继续使用本机资源。"
  },
  turns: ["小朋友", "大朋友"],
  colors: [
    { name: "红色", value: "#fb5151" },
    { name: "橙色", value: "#ffb12f" },
    { name: "黄色", value: "#ffe156" },
    { name: "绿色", value: "#4ecb71" },
    { name: "蓝色", value: "#38a3ff" },
    { name: "紫色", value: "#8e62ff" },
    { name: "深色", value: "#2b3340" },
    { name: "白色", value: "#ffffff" }
  ],
  rainbowColors: ["#fb5151", "#ffb12f", "#ffe156", "#4ecb71", "#38a3ff", "#8e62ff"],
  stamps: [
    { id: "star", name: "星星", enabled: true },
    { id: "heart", name: "爱心", enabled: true },
    { id: "flower", name: "花朵", enabled: true }
  ]
};

let drawingResources = normalizeDrawingResources(DEFAULT_DRAWING_RESOURCES);
let prompts = drawingResources.prompts;
let turns = drawingResources.turns;
let rainbowColors = drawingResources.rainbowColors;
let resourceLoadState = "内置资源";

const state = {
  tool: "brush",
  color: "#fb5151",
  size: 16,
  stamp: "star",
  drawing: false,
  lastPoint: null,
  turnIndex: 0,
  history: [],
  redo: [],
  rainbowIndex: 0,
  canvasWidth: 0,
  canvasHeight: 0,
  autoSaveRestored: false
};

function normalizeHexColor(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : null;
}

function normalizeDrawingResources(resource) {
  const fallback = DEFAULT_DRAWING_RESOURCES;
  const promptsValue = Array.isArray(resource?.prompts)
    ? resource.prompts.map((item) => String(item).trim()).filter(Boolean).slice(0, 80)
    : fallback.prompts;
  const turnsValue = Array.isArray(resource?.turns)
    ? resource.turns.map((item) => String(item).trim()).filter(Boolean).slice(0, 4)
    : fallback.turns;
  const colorsValue = Array.isArray(resource?.colors)
    ? resource.colors
        .map((item) => ({
          name: String(item?.name || item?.value || "").trim(),
          value: normalizeHexColor(item?.value)
        }))
        .filter((item) => item.name && item.value)
        .slice(0, 12)
    : fallback.colors;
  const rainbowValue = Array.isArray(resource?.rainbowColors)
    ? resource.rainbowColors.map(normalizeHexColor).filter(Boolean).slice(0, 12)
    : fallback.rainbowColors;
  const stampIds = new Set(["star", "heart", "flower"]);
  const stampsValue = Array.isArray(resource?.stamps)
    ? resource.stamps
        .map((item) => ({
          id: String(item?.id || "").trim(),
          name: String(item?.name || item?.id || "").trim(),
          enabled: item?.enabled !== false
        }))
        .filter((item) => stampIds.has(item.id) && item.name && item.enabled)
    : fallback.stamps;

  return {
    version: String(resource?.version || fallback.version),
    updatedAt: String(resource?.updatedAt || fallback.updatedAt || ""),
    premiumLabel: String(resource?.premiumLabel || fallback.premiumLabel || "完整创作包"),
    hotUpdate: {
      mode: String(resource?.hotUpdate?.mode || fallback.hotUpdate?.mode || "network-first"),
      description: String(resource?.hotUpdate?.description || fallback.hotUpdate?.description || "")
    },
    prompts: promptsValue.length ? promptsValue : fallback.prompts,
    turns: turnsValue.length ? turnsValue : fallback.turns,
    colors: colorsValue.length ? colorsValue : fallback.colors,
    rainbowColors: rainbowValue.length ? rainbowValue : fallback.rainbowColors,
    stamps: stampsValue.length ? stampsValue : fallback.stamps
  };
}

function renderColorButtons() {
  const container = document.querySelector(".tool-group.colors");
  if (!container) return;
  container.innerHTML = "";
  drawingResources.colors.forEach((color, index) => {
    const button = document.createElement("button");
    button.className = `swatch${index === 0 ? " active" : ""}`;
    button.dataset.color = color.value;
    button.style.setProperty("--swatch", color.value);
    button.type = "button";
    button.setAttribute("aria-label", color.name);
    button.title = color.name;
    button.addEventListener("click", () => setColor(button.dataset.color));
    container.appendChild(button);
  });
  if (!drawingResources.colors.some((color) => color.value === state.color)) {
    state.color = drawingResources.colors[0].value;
  }
  setColor(state.color);
}

function renderStampButtons() {
  const container = document.querySelector(".tool-group.stamps");
  if (!container) return;
  const existing = new Map([...container.querySelectorAll("[data-stamp]")].map((button) => [button.dataset.stamp, button]));
  container.innerHTML = "";
  drawingResources.stamps.forEach((stamp, index) => {
    const button = existing.get(stamp.id) || document.createElement("button");
    button.classList.toggle("active", index === 0);
    button.dataset.stamp = stamp.id;
    button.type = "button";
    button.setAttribute("aria-label", stamp.name);
    button.title = stamp.name;
    button.addEventListener("click", () => setStamp(button.dataset.stamp));
    container.appendChild(button);
  });
  if (!drawingResources.stamps.some((stamp) => stamp.id === state.stamp)) {
    state.stamp = drawingResources.stamps[0].id;
  }
  setStamp(state.stamp);
  setTool("brush");
}

function applyDrawingResources(resource, sourceLabel = "内置资源") {
  resourceLoadState = sourceLabel;
  drawingResources = normalizeDrawingResources(resource);
  prompts = drawingResources.prompts;
  turns = drawingResources.turns;
  rainbowColors = drawingResources.rainbowColors;
  if (promptText && !prompts.includes(promptText.textContent || "")) {
    promptText.textContent = prompts[0];
  }
  if (turnLabel && !turns.includes(turnLabel.textContent)) {
    state.turnIndex = 0;
    turnLabel.textContent = turns[0];
  }
  renderColorButtons();
  renderStampButtons();
  syncInspirationCard();
}

function syncInspirationCard() {
  if (promptCardText && promptText) promptCardText.textContent = promptText.textContent;
  if (promptTurnText && turnLabel) promptTurnText.textContent = turnLabel.textContent;
  if (resourceVersionText) resourceVersionText.textContent = drawingResources.version;
  if (resourceStatusText) resourceStatusText.textContent = resourceLoadState;
  if (resourcePackText) resourcePackText.textContent = resourcePackSummary();
}

function resourcePackSummary() {
  return `${drawingResources.prompts.length} 灵感 · ${drawingResources.colors.length} 色 · ${drawingResources.stamps.length} 印章`;
}

function readCachedDrawingResources() {
  try {
    const cached = window.localStorage.getItem(DRAWING_RESOURCES_CACHE_KEY);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
}

function cacheDrawingResources(resource) {
  try {
    window.localStorage.setItem(DRAWING_RESOURCES_CACHE_KEY, JSON.stringify(resource));
  } catch {
    // Storage can be unavailable in private browsing; built-in resources still work.
  }
}

async function loadDrawingResources() {
  const cached = readCachedDrawingResources();
  if (cached) applyDrawingResources(cached, "缓存资源");

  try {
    const separator = DRAWING_RESOURCES_URL.includes("?") ? "&" : "?";
    const response = await fetch(`${DRAWING_RESOURCES_URL}${separator}t=${Date.now()}`, {
      cache: "no-store"
    });
    if (!response.ok) throw new Error(`Resource update failed: ${response.status}`);
    const remote = await response.json();
    const normalized = normalizeDrawingResources(remote);
    cacheDrawingResources(normalized);
    applyDrawingResources(normalized, "已热更新");
  } catch {
    if (!cached) applyDrawingResources(DEFAULT_DRAWING_RESOURCES, "内置资源");
    else {
      resourceLoadState = "缓存资源";
      syncInspirationCard();
    }
  }
}

function setupCanvas() {
  if (!canvas || !ctx) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  const image = state.canvasWidth ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null;

  state.canvasWidth = Math.floor(rect.width * ratio);
  state.canvasHeight = Math.floor(rect.height * ratio);
  canvas.width = state.canvasWidth;
  canvas.height = state.canvasHeight;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (image) {
    const temp = document.createElement("canvas");
    temp.width = image.width;
    temp.height = image.height;
    temp.getContext("2d").putImageData(image, 0, 0);
    ctx.drawImage(temp, 0, 0, rect.width, rect.height);
  } else {
    paintPaper();
    pushHistory({ persist: false });
    restoreAutoSavedCanvas();
  }
}

function readAutoSavedCanvas() {
  try {
    const snapshot = window.localStorage.getItem(AUTOSAVE_CANVAS_KEY);
    return snapshot && snapshot.startsWith("data:image/png;base64,") ? snapshot : "";
  } catch {
    return "";
  }
}

function cacheCanvasSnapshot(snapshot) {
  try {
    window.localStorage.setItem(AUTOSAVE_CANVAS_KEY, snapshot);
  } catch {
    // Canvas autosave is a convenience; drawing and manual PNG export still work.
  }
}

function restoreAutoSavedCanvas() {
  if (state.autoSaveRestored || !canvas || !ctx) return;
  state.autoSaveRestored = true;
  const snapshot = readAutoSavedCanvas();
  if (!snapshot) return;

  const image = new Image();
  image.onload = () => {
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.drawImage(image, 0, 0, rect.width, rect.height);
    pushHistory({ persist: false });
  };
  image.src = snapshot;
}

function paintPaper() {
  const rect = canvas.getBoundingClientRect();
  ctx.save();
  ctx.fillStyle = "#fffdf3";
  ctx.fillRect(0, 0, rect.width, rect.height);
  ctx.strokeStyle = "rgba(56, 163, 255, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 24; x < rect.width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, rect.height);
    ctx.stroke();
  }
  for (let y = 24; y < rect.height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(rect.width, y);
    ctx.stroke();
  }
  ctx.restore();
}

function pointerPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

function startDrawing(event) {
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  const point = pointerPoint(event);

  if (state.tool === "stamp") {
    drawStamp(point.x, point.y);
    pushHistory();
    sparkle(point.x, point.y);
    return;
  }

  state.drawing = true;
  state.lastPoint = point;
  drawDot(point);
}

function draw(event) {
  if (!state.drawing) return;
  event.preventDefault();
  const point = pointerPoint(event);
  drawStroke(state.lastPoint, point);
  state.lastPoint = point;
}

function stopDrawing(event) {
  if (!state.drawing) return;
  state.drawing = false;
  state.lastPoint = null;
  pushHistory();
  if (event) {
    const point = pointerPoint(event);
    sparkle(point.x, point.y);
  }
}

function drawDot(point) {
  ctx.save();
  ctx.globalCompositeOperation = state.tool === "eraser" ? "destination-out" : "source-over";
  ctx.fillStyle = activeColor();
  ctx.beginPath();
  ctx.arc(point.x, point.y, state.size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStroke(from, to) {
  ctx.save();
  ctx.globalCompositeOperation = state.tool === "eraser" ? "destination-out" : "source-over";
  ctx.strokeStyle = activeColor();
  ctx.lineWidth = state.tool === "eraser" ? state.size * 1.2 : state.size;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  ctx.quadraticCurveTo(from.x, from.y, midX, midY);
  ctx.stroke();
  ctx.restore();
}

function activeColor() {
  if (state.tool !== "rainbow") return state.color;
  state.rainbowIndex += 1;
  return rainbowColors[Math.floor(state.rainbowIndex / 5) % rainbowColors.length];
}

function drawStamp(x, y) {
  const size = Math.max(24, state.size * 2.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = state.color;
  ctx.strokeStyle = "#263344";
  ctx.lineWidth = Math.max(2, size * 0.05);

  if (state.stamp === "heart") {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.32);
    ctx.bezierCurveTo(-size * 0.65, -size * 0.08, -size * 0.36, -size * 0.62, 0, -size * 0.28);
    ctx.bezierCurveTo(size * 0.36, -size * 0.62, size * 0.65, -size * 0.08, 0, size * 0.32);
    ctx.fill();
    ctx.stroke();
  }

  if (state.stamp === "flower") {
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.25, size * 0.16, size * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#ffe156";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (state.stamp === "star") {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 === 0 ? size * 0.45 : size * 0.2;
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function pushHistory({ persist = true } = {}) {
  if (!canvas) return;
  const snapshot = canvas.toDataURL("image/png");
  if (state.history[state.history.length - 1] === snapshot) return;
  state.history.push(snapshot);
  if (state.history.length > 28) state.history.shift();
  state.redo = [];
  if (persist) cacheCanvasSnapshot(snapshot);
  updateHistoryButtons();
}

function restoreSnapshot(snapshot) {
  const image = new Image();
  image.onload = () => {
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.drawImage(image, 0, 0, rect.width, rect.height);
  };
  image.src = snapshot;
}

function undo() {
  if (state.history.length <= 1) return;
  const current = state.history.pop();
  state.redo.push(current);
  const snapshot = state.history[state.history.length - 1];
  cacheCanvasSnapshot(snapshot);
  restoreSnapshot(snapshot);
  updateHistoryButtons();
}

function redo() {
  if (!state.redo.length) return;
  const snapshot = state.redo.pop();
  state.history.push(snapshot);
  cacheCanvasSnapshot(snapshot);
  restoreSnapshot(snapshot);
  updateHistoryButtons();
}

function updateHistoryButtons() {
  if (!undoButton || !redoButton) return;
  undoButton.disabled = state.history.length <= 1;
  redoButton.disabled = state.redo.length === 0;
}

function clearCanvas() {
  paintPaper();
  pushHistory();
}

function saveImage() {
  const link = document.createElement("a");
  link.download = `一起画-${new Date().toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function setTool(tool) {
  state.tool = tool;
  document.querySelectorAll("[data-tool]").forEach((button) => {
    button.classList.toggle("active", button.dataset.tool === tool);
  });
}

function setColor(color) {
  state.color = color;
  document.querySelectorAll("[data-color]").forEach((button) => {
    button.classList.toggle("active", button.dataset.color === color);
  });
}

function setStamp(stamp) {
  state.stamp = stamp;
  document.querySelectorAll("[data-stamp]").forEach((button) => {
    button.classList.toggle("active", button.dataset.stamp === stamp);
  });
  setTool("stamp");
}

function updateSize(size) {
  state.size = Number(size);
  if (sizePreview) {
    sizePreview.style.setProperty("--preview-size", `${Math.max(8, state.size)}px`);
  }
}

function changeTurn() {
  state.turnIndex = (state.turnIndex + 1) % turns.length;
  turnLabel.textContent = turns[state.turnIndex];
  syncInspirationCard();
  sparkle(turnButton.getBoundingClientRect().left, 24);
}

function changePrompt() {
  const current = promptText.textContent;
  const options = prompts.filter((prompt) => prompt !== current);
  const nextPrompt = options.length ? options[Math.floor(Math.random() * options.length)] : prompts[0];
  promptText.textContent = nextPrompt;
  syncInspirationCard();
  if (promptCard) {
    promptCard.classList.remove("prompt-pop");
    void promptCard.offsetWidth;
    promptCard.classList.add("prompt-pop");
  }
  const rect = canvas?.getBoundingClientRect();
  if (rect) sparkle(rect.width - 42, 42);
}

function sparkle(x, y) {
  if (!confettiLayer) return;
  const rect = confettiLayer.getBoundingClientRect();
  const originX = Math.max(16, Math.min(rect.width - 16, x));
  const originY = Math.max(16, Math.min(rect.height - 16, y));

  for (let i = 0; i < 10; i += 1) {
    const spark = document.createElement("span");
    const angle = (Math.PI * 2 * i) / 10;
    const distance = 24 + Math.random() * 34;
    spark.className = "spark";
    spark.style.left = `${originX}px`;
    spark.style.top = `${originY}px`;
    spark.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    spark.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    spark.style.setProperty("--spark", rainbowColors[i % rainbowColors.length]);
    confettiLayer.appendChild(spark);
    spark.addEventListener("animationend", () => spark.remove(), { once: true });
  }
}

function ensureParentGate() {
  let gate = document.querySelector("#parentGate");
  if (gate) return gate;

  gate = document.createElement("section");
  gate.id = "parentGate";
  gate.className = "parent-gate";
  gate.hidden = true;
  gate.setAttribute("role", "dialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-labelledby", "parentGateTitle");
  gate.innerHTML = `
    <div class="parent-gate-card">
      <button class="parent-gate-close" type="button" aria-label="关闭">×</button>
      <p class="eyebrow">家长验证</p>
      <h2 id="parentGateTitle">请家长确认后继续</h2>
      <p>即将前往 App Store 购买与订阅页面。请家长输入答案继续。</p>
      <label for="parentGateAnswer" class="parent-gate-question">7 + 5 = ?</label>
      <input id="parentGateAnswer" class="parent-gate-input" inputmode="numeric" autocomplete="off" />
      <p class="parent-gate-error" aria-live="polite"></p>
      <button class="primary-cta wide parent-gate-continue" type="button">继续前往 App Store</button>
    </div>
  `;
  document.body.appendChild(gate);

  const close = () => {
    gate.hidden = true;
    document.body.classList.remove("modal-open");
  };

  gate.querySelector(".parent-gate-close").addEventListener("click", close);
  gate.addEventListener("click", (event) => {
    if (event.target === gate) close();
  });

  return gate;
}

function showParentGate(nextUrl) {
  const gate = ensureParentGate();
  const answerInput = gate.querySelector("#parentGateAnswer");
  const error = gate.querySelector(".parent-gate-error");
  const question = gate.querySelector(".parent-gate-question");
  const continueButton = gate.querySelector(".parent-gate-continue");
  const left = 4 + Math.floor(Math.random() * 6);
  const right = 3 + Math.floor(Math.random() * 7);
  const expectedAnswer = String(left + right);

  const continueToStore = () => {
    if (answerInput.value.trim() !== expectedAnswer) {
      error.textContent = "答案不正确，请家长再试一次。";
      return;
    }
    window.location.href = nextUrl;
  };

  answerInput.value = "";
  error.textContent = "";
  gate.dataset.answer = expectedAnswer;
  question.textContent = `${left} + ${right} = ?`;
  continueButton.onclick = continueToStore;
  answerInput.onkeydown = (event) => {
    if (event.key === "Enter") continueToStore();
  };
  gate.hidden = false;
  document.body.classList.add("modal-open");
  window.setTimeout(() => answerInput.focus(), 0);
}

document.querySelectorAll("[data-tool]").forEach((button) => {
  button.addEventListener("click", () => setTool(button.dataset.tool));
});

document.querySelectorAll("[data-color]").forEach((button) => {
  button.addEventListener("click", () => setColor(button.dataset.color));
});

document.querySelectorAll("[data-stamp]").forEach((button) => {
  button.addEventListener("click", () => setStamp(button.dataset.stamp));
});

if (canvas) {
  canvas.addEventListener("pointerdown", startDrawing);
  canvas.addEventListener("pointermove", draw);
  canvas.addEventListener("pointerup", stopDrawing);
  canvas.addEventListener("pointercancel", stopDrawing);
  canvas.addEventListener("pointerleave", stopDrawing);
}

turnButton?.addEventListener("click", changeTurn);
newPrompt?.addEventListener("click", changePrompt);
clearButton?.addEventListener("click", clearCanvas);
saveButton?.addEventListener("click", saveImage);
undoButton?.addEventListener("click", undo);
redoButton?.addEventListener("click", redo);
sizeSlider?.addEventListener("input", (event) => updateSize(event.target.value));
startDrawingButton?.addEventListener("click", () => {
  studio.scrollIntoView({ behavior: "smooth", block: "start" });
  window.setTimeout(setupCanvas, 380);
});
checkoutLink?.setAttribute("href", PURCHASE_URL);
checkoutLink?.addEventListener("click", (event) => {
  event.preventDefault();
  showParentGate(PURCHASE_URL);
});

window.addEventListener("resize", () => {
  window.clearTimeout(window.resizeTimer);
  window.resizeTimer = window.setTimeout(setupCanvas, 120);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").then((registration) => registration.update()).catch(() => {});
  });
}

if (sizeSlider) updateSize(sizeSlider.value);
loadDrawingResources();
setupCanvas();
updateHistoryButtons();
