const state = {
  mode: "roast",
  presets: [],
  lastResult: null,
  paywallEnabled: false,
  proUnlocked: localStorage.getItem("rf_pro_unlocked") === "1",
};

const els = {
  engineBadge: document.getElementById("engineBadge"),
  toggleSettingsBtn: document.getElementById("toggleSettingsBtn"),
  closeSettingsBtn: document.getElementById("closeSettingsBtn"),
  settingsDrawer: document.getElementById("settingsDrawer"),
  providerSelect: document.getElementById("providerSelect"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),
  clearSettingsBtn: document.getElementById("clearSettingsBtn"),
  presetsBar: document.getElementById("presetsBar"),
  vacancyInput: document.getElementById("vacancyInput"),
  resumeInput: document.getElementById("resumeInput"),
  vacancyCount: document.getElementById("vacancyCount"),
  resumeCount: document.getElementById("resumeCount"),
  clearVacancyBtn: document.getElementById("clearVacancyBtn"),
  clearResumeBtn: document.getElementById("clearResumeBtn"),
  resumeFileInput: document.getElementById("resumeFileInput"),
  uploadStatus: document.getElementById("uploadStatus"),
  analyzeBtn: document.getElementById("analyzeBtn"),
  analyzeSpinner: document.getElementById("analyzeSpinner"),
  errorBanner: document.getElementById("errorBanner"),
  resultsSection: document.getElementById("resultsSection"),
  scoreRing: document.getElementById("scoreRing"),
  scoreNumber: document.getElementById("scoreNumber"),
  resultModePill: document.getElementById("resultModePill"),
  resultEnginePill: document.getElementById("resultEnginePill"),
  verdictText: document.getElementById("verdictText"),
  matchedSkills: document.getElementById("matchedSkills"),
  missingSkills: document.getElementById("missingSkills"),
  flagsCount: document.getElementById("flagsCount"),
  weaknessesCount: document.getElementById("weaknessesCount"),
  rewritesCount: document.getElementById("rewritesCount"),
  flagsList: document.getElementById("flagsList"),
  weaknessesList: document.getElementById("weaknessesList"),
  tailoredSummaryText: document.getElementById("tailoredSummaryText"),
  rewritesList: document.getElementById("rewritesList"),
  rewrittenResumeOutput: document.getElementById("rewrittenResumeOutput"),
  coverLetterOutput: document.getElementById("coverLetterOutput"),
  paywallGate: document.getElementById("paywallGate"),
  fixedContent: document.getElementById("fixedContent"),
  payLinkBtn: document.getElementById("payLinkBtn"),
  promoInput: document.getElementById("promoInput"),
  unlockPromoBtn: document.getElementById("unlockPromoBtn"),
  promoError: document.getElementById("promoError"),
  openCardModalBtn: document.getElementById("openCardModalBtn"),
  cardModal: document.getElementById("cardModal"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  tiktokCanvas: document.getElementById("tiktokCanvas"),
  downloadCardBtn: document.getElementById("downloadCardBtn"),
};

function updateCounts() {
  els.vacancyCount.textContent = `${els.vacancyInput.value.length} символов`;
  els.resumeCount.textContent = `${els.resumeInput.value.length} символов`;
}

function showError(msg) {
  if (!msg) {
    els.errorBanner.classList.add("hidden");
    els.errorBanner.textContent = "";
    return;
  }
  els.errorBanner.textContent = msg;
  els.errorBanner.classList.remove("hidden");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

async function init() {
  // Restore local BYOK settings
  const savedProvider = localStorage.getItem("rf_provider");
  const savedKey = localStorage.getItem("rf_api_key");
  if (savedProvider) els.providerSelect.value = savedProvider;
  if (savedKey) els.apiKeyInput.value = savedKey;

  try {
    const [healthRes, presetsRes] = await Promise.all([
      fetch("/api/health"),
      fetch("/api/presets"),
    ]);
    if (healthRes.ok) {
      const h = await healthRes.json();
      state.paywallEnabled = Boolean(h.paywall_enabled);
      if (h.pay_link) els.payLinkBtn.href = h.pay_link;
      if (h.server_llm_enabled || savedKey) {
        els.engineBadge.textContent = "Live AI Ready";
      }
    }
    if (presetsRes.ok) {
      const p = await presetsRes.json();
      state.presets = p.presets || [];
      renderPresets();
    }
  } catch {
    // Non-fatal on startup
  }
  updateCounts();
}

function renderPresets() {
  state.presets.forEach((preset) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-chip";
    btn.textContent = preset.badge;
    btn.title = preset.title;
    btn.addEventListener("click", () => {
      els.vacancyInput.value = preset.vacancy;
      els.resumeInput.value = preset.resume;
      els.uploadStatus.textContent = "";
      updateCounts();
      showError("");
    });
    els.presetsBar.appendChild(btn);
  });
}

// Settings handlers
els.toggleSettingsBtn.addEventListener("click", () => {
  els.settingsDrawer.classList.toggle("hidden");
});
els.closeSettingsBtn.addEventListener("click", () => {
  els.settingsDrawer.classList.add("hidden");
});
els.saveSettingsBtn.addEventListener("click", () => {
  localStorage.setItem("rf_provider", els.providerSelect.value);
  localStorage.setItem("rf_api_key", els.apiKeyInput.value.trim());
  els.engineBadge.textContent = els.apiKeyInput.value.trim() ? "BYOK AI Ready" : "Smart Engine";
  els.settingsDrawer.classList.add("hidden");
});
els.clearSettingsBtn.addEventListener("click", () => {
  localStorage.removeItem("rf_api_key");
  els.apiKeyInput.value = "";
  els.engineBadge.textContent = "Smart Engine";
});

// Inputs & File upload
els.vacancyInput.addEventListener("input", updateCounts);
els.resumeInput.addEventListener("input", updateCounts);
els.clearVacancyBtn.addEventListener("click", () => {
  els.vacancyInput.value = "";
  updateCounts();
});
els.clearResumeBtn.addEventListener("click", () => {
  els.resumeInput.value = "";
  els.uploadStatus.textContent = "";
  updateCounts();
});

els.resumeFileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  els.uploadStatus.textContent = "Читаю файл...";
  showError("");
  const formData = new FormData();
  formData.append("file", file);
  try {
    const res = await fetch("/api/parse-resume", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Ошибка чтения файла");
    els.resumeInput.value = data.text;
    els.uploadStatus.textContent = `Загружен: ${data.filename}`;
    updateCounts();
  } catch (err) {
    els.uploadStatus.textContent = "";
    showError(err.message);
  } finally {
    e.target.value = "";
  }
});

// Mode switch
document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.mode = btn.dataset.mode;
  });
});

// Tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// Analyze
els.analyzeBtn.addEventListener("click", async () => {
  showError("");
  const vacancy = els.vacancyInput.value.trim();
  const resume = els.resumeInput.value.trim();
  if (vacancy.length < 25 || resume.length < 25) {
    showError("Вставь полный текст вакансии и резюме (минимум 25 символов в каждом поле) или выбери готовый пресет выше.");
    return;
  }

  els.analyzeBtn.disabled = true;
  els.analyzeSpinner.classList.remove("hidden");

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vacancy,
        resume,
        mode: state.mode,
        api_key: localStorage.getItem("rf_api_key") || null,
        provider: localStorage.getItem("rf_provider") || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Ошибка анализа");
    state.lastResult = data;
    renderResult(data);
  } catch (err) {
    showError(err.message);
  } finally {
    els.analyzeBtn.disabled = false;
    els.analyzeSpinner.classList.add("hidden");
  }
});

function sevLabel(sev) {
  if (sev === "high") return "Критично";
  if (sev === "medium") return "Внимание";
  return "Ок";
}

function renderResult(data) {
  els.resultsSection.classList.remove("hidden");

  // Score Ring animation
  const score = Number(data.match_score || 0);
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (score / 100) * circumference;
  els.scoreRing.style.strokeDashoffset = String(offset);
  els.scoreRing.style.stroke = score >= 70 ? "#1fe59a" : score >= 45 ? "#ffb020" : "#ff3b5c";
  els.scoreNumber.textContent = String(score);

  els.resultModePill.textContent = data.mode === "pro" ? "💼 HR-аудит" : "🔥 Прожарка";
  els.resultEnginePill.textContent = data.engine === "local_smart" ? "Smart Engine ($0)" : data.engine;
  els.verdictText.textContent = data.verdict;

  // Skills chips
  els.matchedSkills.innerHTML = (data.matched_skills || []).length
    ? data.matched_skills.map((s) => `<span class="chip chip-match">${escapeHtml(s)}</span>`).join("")
    : `<span class="skills-label">Нет явных совпадений</span>`;

  els.missingSkills.innerHTML = (data.missing_skills || []).length
    ? data.missing_skills.map((s) => `<span class="chip chip-miss">${escapeHtml(s)}</span>`).join("")
    : `<span class="chip chip-match">Все ключевые навыки закрыты</span>`;

  // Flags
  const flags = data.vacancy_red_flags || [];
  els.flagsCount.textContent = String(flags.length);
  els.flagsList.innerHTML = flags
    .map(
      (f) => `
      <article class="issue-card sev-${escapeHtml(f.severity || "medium")}">
        <span class="sev-badge">🚩 ${sevLabel(f.severity)}</span>
        <h3>${escapeHtml(f.title)}</h3>
        ${f.quote ? `<div class="issue-quote">«${escapeHtml(f.quote)}»</div>` : ""}
        <p class="issue-body">${escapeHtml(f.explanation)}</p>
        ${f.question ? `<div class="issue-tip"><strong>Что спросить на собесе:</strong> ${escapeHtml(f.question)}</div>` : ""}
      </article>
    `
    )
    .join("");

  // Weaknesses
  const weaknesses = data.resume_weaknesses || [];
  els.weaknessesCount.textContent = String(weaknesses.length);
  els.weaknessesList.innerHTML = weaknesses
    .map(
      (w) => `
      <article class="issue-card sev-${escapeHtml(w.severity || "medium")}">
        <span class="sev-badge">💀 ${sevLabel(w.severity)}</span>
        <h3>${escapeHtml(w.title)}</h3>
        <p class="issue-body">${escapeHtml(w.detail)}</p>
        ${w.fix ? `<div class="issue-tip"><strong>Как исправить:</strong> ${escapeHtml(w.fix)}</div>` : ""}
      </article>
    `
    )
    .join("");

  // Rewrites
  const rewrites = data.bullet_rewrites || [];
  els.rewritesCount.textContent = String(rewrites.length);
  els.tailoredSummaryText.textContent = data.tailored_summary || "";
  els.rewritesList.innerHTML = rewrites
    .map(
      (r) => `
      <div class="rewrite-row">
        <div class="rewrite-col rewrite-before">
          <small>❌ Было в резюме</small>
          <div>${escapeHtml(r.before)}</div>
        </div>
        <div class="rewrite-col rewrite-after">
          <small>✅ Стало под вакансию</small>
          <div>${escapeHtml(r.after)}</div>
        </div>
      </div>
    `
    )
    .join("");

  // Fixed resume & cover letter
  els.rewrittenResumeOutput.textContent = data.rewritten_resume || "";
  els.coverLetterOutput.textContent = data.cover_letter || "";
  applyPaywallState();

  els.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function applyPaywallState() {
  const locked = state.paywallEnabled && !state.proUnlocked;
  els.paywallGate.classList.toggle("hidden", !locked);
  els.fixedContent.classList.toggle("hidden", locked);
}

els.unlockPromoBtn.addEventListener("click", async () => {
  els.promoError.textContent = "";
  try {
    const res = await fetch("/api/unlock-pro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: els.promoInput.value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Неверный код");
    localStorage.setItem("rf_pro_unlocked", "1");
    state.proUnlocked = true;
    applyPaywallState();
  } catch (err) {
    els.promoError.textContent = err.message;
  }
});

// Copy & Export helpers
function copyWithFeedback(text, btn) {
  navigator.clipboard.writeText(text || "");
  const old = btn.textContent;
  btn.textContent = "Скопировано ✓";
  setTimeout(() => (btn.textContent = old), 1400);
}

document.getElementById("copySummaryBtn").addEventListener("click", (e) => {
  copyWithFeedback(els.tailoredSummaryText.textContent, e.target);
});
document.getElementById("copyResumeBtn").addEventListener("click", (e) => {
  copyWithFeedback(els.rewrittenResumeOutput.textContent, e.target);
});
document.getElementById("copyCoverBtn").addEventListener("click", (e) => {
  copyWithFeedback(els.coverLetterOutput.textContent, e.target);
});
document.getElementById("downloadMdBtn").addEventListener("click", () => {
  const content = `# Адаптированное резюме\n\n${els.rewrittenResumeOutput.textContent}\n\n---\n\n# Сопроводительное письмо\n\n${els.coverLetterOutput.textContent}\n`;
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tailored_resume.md";
  a.click();
  URL.revokeObjectURL(url);
});
document.getElementById("printResumeBtn").addEventListener("click", () => {
  window.print();
});

// TikTok 9:16 PNG Generator
function wrapLines(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawTikTokCard(data) {
  const canvas = els.tiktokCanvas;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  // Background
  ctx.fillStyle = "#090a0f";
  ctx.fillRect(0, 0, W, H);

  const grad = ctx.createRadialGradient(220, 220, 40, 220, 220, 760);
  grad.addColorStop(0, "rgba(255,59,92,0.28)");
  grad.addColorStop(1, "rgba(9,10,15,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = "#ff3b5c";
  ctx.beginPath();
  ctx.arc(92, 110, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f3f4f8";
  ctx.font = "800 54px Inter, sans-serif";
  ctx.fillText("RedFlag", 124, 128);
  ctx.fillStyle = "#ff3b5c";
  ctx.fillText(".CV", 342, 128);

  // Score Box
  const score = Number(data.match_score || 0);
  const scoreColor = score >= 70 ? "#1fe59a" : score >= 45 ? "#ffb020" : "#ff3b5c";
  drawRoundedRect(ctx, 72, 185, W - 144, 290, 32, "#12141d", "rgba(255,255,255,0.12)");

  ctx.fillStyle = scoreColor;
  ctx.font = "800 132px Inter, sans-serif";
  ctx.fillText(`${score}%`, 112, 330);

  ctx.fillStyle = "#9aa0b4";
  ctx.font = "700 28px monospace";
  ctx.fillText("СОВПАДЕНИЕ С ВАКАНСИЕЙ", 112, 382);

  ctx.fillStyle = "#f3f4f8";
  ctx.font = "600 32px Inter, sans-serif";
  const vLines = wrapLines(ctx, data.verdict, W - 220).slice(0, 2);
  vLines.forEach((ln, idx) => ctx.fillText(ln, 112, 434 + idx * 40));

  // Section 1: Top Company Red Flags
  let y = 530;
  ctx.fillStyle = "#ff8ea1";
  ctx.font = "800 34px Inter, sans-serif";
  ctx.fillText("🚩 КРАСНЫЕ ФЛАГИ КОМПАНИИ", 72, y);
  y += 32;

  const topFlags = (data.vacancy_red_flags || []).slice(0, 2);
  topFlags.forEach((f) => {
    drawRoundedRect(ctx, 72, y, W - 144, 235, 24, "#16111a", "rgba(255,59,92,0.4)");
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 32px Inter, sans-serif";
    const tLines = wrapLines(ctx, f.title, W - 210).slice(0, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, 108, y + 58 + i * 38));

    ctx.fillStyle = "#cfd4e6";
    ctx.font = "400 27px Inter, sans-serif";
    const eLines = wrapLines(ctx, f.explanation, W - 210).slice(0, 3);
    eLines.forEach((ln, i) => ctx.fillText(ln, 108, y + 135 + i * 34));
    y += 260;
  });

  // Section 2: Top Resume Roasts
  y += 30;
  ctx.fillStyle = "#1fe59a";
  ctx.font = "800 34px Inter, sans-serif";
  ctx.fillText("💀 ПОЧЕМУ РЕЗЮМЕ РЕЖУТ", 72, y);
  y += 32;

  const topWeak = (data.resume_weaknesses || []).slice(0, 2);
  topWeak.forEach((w) => {
    drawRoundedRect(ctx, 72, y, W - 144, 235, 24, "#12141d", "rgba(255,255,255,0.12)");
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 32px Inter, sans-serif";
    const tLines = wrapLines(ctx, w.title, W - 210).slice(0, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, 108, y + 58 + i * 38));

    ctx.fillStyle = "#cfd4e6";
    ctx.font = "400 27px Inter, sans-serif";
    const dLines = wrapLines(ctx, w.detail, W - 210).slice(0, 3);
    dLines.forEach((ln, i) => ctx.fillText(ln, 108, y + 135 + i * 34));
    y += 260;
  });

  // Footer
  drawRoundedRect(ctx, 72, H - 185, W - 144, 110, 22, "rgba(31,229,154,0.14)", "rgba(31,229,154,0.45)");
  ctx.fillStyle = "#1fe59a";
  ctx.font = "700 32px Inter, sans-serif";
  ctx.fillText("Проверь вакансию и почини резюме → RedFlag.CV", 128, H - 118);
}

els.openCardModalBtn.addEventListener("click", () => {
  if (!state.lastResult) return;
  drawTikTokCard(state.lastResult);
  els.cardModal.classList.remove("hidden");
});
els.closeModalBtn.addEventListener("click", () => els.cardModal.classList.add("hidden"));
els.modalBackdrop.addEventListener("click", () => els.cardModal.classList.add("hidden"));
els.downloadCardBtn.addEventListener("click", () => {
  const url = els.tiktokCanvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = "redflag_cv_tiktok_card.png";
  a.click();
});

init();
