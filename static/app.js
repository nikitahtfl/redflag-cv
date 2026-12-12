const state = {
  mode: "pro",
  presets: [],
  lastResult: null,
  paywallEnabled: false,
  proUnlocked: false,
  consent: {
    decided: false,
    necessary: true,
    preferences: false,
    analytics: false,
  },
};

const ANALYSIS_STEPS = [
  "Изучаем требования вакансии…",
  "Проверяем риски и скрытые условия…",
  "Оцениваем совпадение навыков и ATS…",
  "Формируем редакцию резюме и отклик…",
];

const LEGAL_DOCS = {
  privacy: {
    title: "Политика конфиденциальности",
    html: `
      <p>RedFlag.io бережно относится к персональным данным и обрабатывает предоставленные тексты исключительно в целях формирования аналитического отчёта по вашему запросу.</p>
      <h4>1. Какие данные обрабатываются</h4>
      <p>Сервис принимает текст вакансии и текст резюме (введённый вручную или извлечённый из загруженного файла PDF/TXT/MD). Сервис не требует регистрации, номера телефона или платёжных реквизитов для базового анализа.</p>
      <h4>2. Цели и хранение</h4>
      <p>Переданные тексты используются только для анализа соответствия и формирования рекомендаций. Сервис не публикует резюме и не передаёт его третьим лицам в рекламных целях. При включении функциональных файлов cookie черновики хранятся локально в вашем браузере и удаляются сразу после отзыва согласия.</p>
      <h4>3. Управление данными</h4>
      <p>Вы можете очистить поля ввода одной кнопкой, отключить функциональные файлы cookie в разделе «Настройки cookie» или удалить данные сайта через настройки браузера.</p>
    `,
  },
  cookies: {
    title: "Использование файлов cookie",
    html: `
      <p>Файлы cookie — это небольшие текстовые фрагменты, которые сохраняются в вашем браузере для корректной работы веб-приложения и запоминания выбранных параметров.</p>
      <h4>Обязательные файлы cookie</h4>
      <p><strong>rf_session_id</strong> (HttpOnly, срок 30 дней) — технический идентификатор анонимной сессии для стабильной работы сервиса и защиты от злоупотреблений.<br />
      <strong>rf_cookie_consent</strong> (срок 180 дней) — фиксирует выбранные вами настройки согласия на использование файлов cookie.</p>
      <h4>Функциональные файлы cookie (по желанию)</h4>
      <p><strong>rf_mode</strong> (срок 90 дней) — сохраняет предпочитаемый формат отчёта (корпоративный аудит или прямой разбор). При согласии также сохраняются локальные черновики полей в браузере.</p>
      <h4>Аналитика качества (по желанию)</h4>
      <p>Используется для обезличенной оценки востребованности разделов интерфейса без сбора текстов резюме и вакансий.</p>
    `,
  },
  terms: {
    title: "Условия использования",
    html: `
      <p>Используя сервис RedFlag.io, вы соглашаетесь с тем, что аналитические заключения, оценка совпадения и предложенные редакции резюме носят рекомендательный характер.</p>
      <h4>Ответственность за достоверность</h4>
      <p>Перед отправкой резюме работодателю пользователь самостоятельно проверяет все формулировки, метрики и технические навыки на соответствие своему фактическому опыту.</p>
      <h4>Допустимое использование</h4>
      <p>Не допускается автоматизированная массовая отправка запросов, обход лимитов или загрузка материалов, нарушающих законодательство и права третьих лиц.</p>
    `,
  },
};

const els = {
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
  intelligenceFrame: document.getElementById("intelligenceFrame"),
  intelligenceOverlay: document.getElementById("intelligenceOverlay"),
  intelligenceStepText: document.getElementById("intelligenceStepText"),
  errorBanner: document.getElementById("errorBanner"),
  resultsSection: document.getElementById("resultsSection"),
  scoreRing: document.getElementById("scoreRing"),
  scoreNumber: document.getElementById("scoreNumber"),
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
  summaryCanvas: document.getElementById("summaryCanvas"),
  downloadCardBtn: document.getElementById("downloadCardBtn"),
  cookieBanner: document.getElementById("cookieBanner"),
  cookieConfigureBtn: document.getElementById("cookieConfigureBtn"),
  cookieEssentialBtn: document.getElementById("cookieEssentialBtn"),
  cookieAcceptAllBtn: document.getElementById("cookieAcceptAllBtn"),
  cookieModal: document.getElementById("cookieModal"),
  openCookiePrefsFooter: document.getElementById("openCookiePrefsFooter"),
  prefCookiesToggle: document.getElementById("prefCookiesToggle"),
  analyticsCookiesToggle: document.getElementById("analyticsCookiesToggle"),
  saveCookiePrefsBtn: document.getElementById("saveCookiePrefsBtn"),
  acceptAllModalBtn: document.getElementById("acceptAllModalBtn"),
  legalModal: document.getElementById("legalModal"),
  legalModalTitle: document.getElementById("legalModalTitle"),
  legalModalBody: document.getElementById("legalModalBody"),
};

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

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

function setModeUI(mode) {
  state.mode = mode === "roast" ? "roast" : "pro";
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === state.mode);
  });
}

function persistDraftsIfAllowed() {
  if (!state.consent.preferences) return;
  try {
    localStorage.setItem("rf_draft_vacancy", els.vacancyInput.value);
    localStorage.setItem("rf_draft_resume", els.resumeInput.value);
  } catch {
    // Ignore storage errors
  }
}

function clearOptionalStorage() {
  try {
    localStorage.removeItem("rf_draft_vacancy");
    localStorage.removeItem("rf_draft_resume");
  } catch {
    // Ignore storage errors
  }
}

function restoreDraftsIfAllowed() {
  if (!state.consent.preferences) return;
  try {
    const v = localStorage.getItem("rf_draft_vacancy");
    const r = localStorage.getItem("rf_draft_resume");
    if (v && !els.vacancyInput.value) els.vacancyInput.value = v;
    if (r && !els.resumeInput.value) els.resumeInput.value = r;
  } catch {
    // Ignore storage errors
  }
}

async function saveCookieConsent(preferences, analytics) {
  try {
    const res = await fetch("/api/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        necessary: true,
        preferences: Boolean(preferences),
        analytics: Boolean(analytics),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      state.consent = {
        decided: true,
        necessary: true,
        preferences: Boolean(data.consent.preferences),
        analytics: Boolean(data.consent.analytics),
      };
    }
  } catch {
    state.consent = {
      decided: true,
      necessary: true,
      preferences: Boolean(preferences),
      analytics: Boolean(analytics),
    };
  }

  if (state.consent.preferences) {
    persistDraftsIfAllowed();
  } else {
    clearOptionalStorage();
  }

  els.cookieBanner.classList.add("hidden");
  els.cookieModal.classList.add("hidden");
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove("hidden");
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add("hidden");
}

function openCookiePreferences() {
  els.prefCookiesToggle.checked = state.consent.decided ? state.consent.preferences : true;
  els.analyticsCookiesToggle.checked = state.consent.decided ? state.consent.analytics : false;
  openModal("cookieModal");
}

function openLegalDoc(key) {
  const doc = LEGAL_DOCS[key];
  if (!doc) return;
  els.legalModalTitle.textContent = doc.title;
  els.legalModalBody.innerHTML = doc.html;
  openModal("legalModal");
}

async function init() {
  try {
    state.proUnlocked = localStorage.getItem("rf_pro_unlocked") === "1";
  } catch {
    state.proUnlocked = false;
  }

  try {
    const [healthRes, presetsRes, consentRes] = await Promise.all([
      fetch("/api/health"),
      fetch("/api/presets"),
      fetch("/api/consent"),
    ]);

    if (healthRes.ok) {
      const h = await healthRes.json();
      state.paywallEnabled = Boolean(h.paywall_enabled);
      if (h.pay_link) els.payLinkBtn.href = h.pay_link;
    }

    if (presetsRes.ok) {
      const p = await presetsRes.json();
      state.presets = p.presets || [];
      renderPresets();
    }

    if (consentRes.ok) {
      const c = await consentRes.json();
      state.consent = {
        decided: Boolean(c.decided),
        necessary: true,
        preferences: Boolean(c.consent?.preferences),
        analytics: Boolean(c.consent?.analytics),
      };
      if (c.preferred_mode) {
        setModeUI(c.preferred_mode);
      }
      if (!state.consent.decided) {
        els.cookieBanner.classList.remove("hidden");
      } else {
        restoreDraftsIfAllowed();
      }
    }
  } catch {
    // Non-fatal startup fallback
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
      document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      els.vacancyInput.value = preset.vacancy;
      els.resumeInput.value = preset.resume;
      els.uploadStatus.textContent = "";
      updateCounts();
      persistDraftsIfAllowed();
      showError("");
    });
    els.presetsBar.appendChild(btn);
  });
}

// Inputs & File Upload
els.vacancyInput.addEventListener("input", () => {
  updateCounts();
  persistDraftsIfAllowed();
});
els.resumeInput.addEventListener("input", () => {
  updateCounts();
  persistDraftsIfAllowed();
});

els.clearVacancyBtn.addEventListener("click", () => {
  els.vacancyInput.value = "";
  document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
  updateCounts();
  persistDraftsIfAllowed();
});

els.clearResumeBtn.addEventListener("click", () => {
  els.resumeInput.value = "";
  els.uploadStatus.textContent = "";
  document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
  updateCounts();
  persistDraftsIfAllowed();
});

els.resumeFileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  els.uploadStatus.textContent = "Извлечение текста…";
  showError("");
  const formData = new FormData();
  formData.append("file", file);
  try {
    const res = await fetch("/api/parse-resume", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Не удалось прочитать файл.");
    els.resumeInput.value = data.text;
    els.uploadStatus.textContent = `Загружен: ${data.filename}`;
    updateCounts();
    persistDraftsIfAllowed();
  } catch (err) {
    els.uploadStatus.textContent = "";
    showError(err.message);
  } finally {
    e.target.value = "";
  }
});

// Mode Switcher
document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => setModeUI(btn.dataset.mode));
});

// Tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-selected", "false");
    });
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// Apple Intelligence Animation Controller
let stepTimer = null;

function startIntelligenceAnimation() {
  let idx = 0;
  els.intelligenceStepText.textContent = ANALYSIS_STEPS[0];
  els.intelligenceFrame.classList.add("is-analyzing");
  els.intelligenceOverlay.classList.remove("hidden");
  els.analyzeBtn.disabled = true;

  stepTimer = window.setInterval(() => {
    idx = (idx + 1) % ANALYSIS_STEPS.length;
    els.intelligenceStepText.style.opacity = "0";
    els.intelligenceStepText.style.filter = "blur(6px)";
    window.setTimeout(() => {
      els.intelligenceStepText.textContent = ANALYSIS_STEPS[idx];
      els.intelligenceStepText.style.opacity = "1";
      els.intelligenceStepText.style.filter = "blur(0)";
    }, 260);
  }, 2100);
}

function stopIntelligenceAnimation() {
  if (stepTimer) {
    clearInterval(stepTimer);
    stepTimer = null;
  }
  els.intelligenceFrame.classList.remove("is-analyzing");
  els.intelligenceOverlay.classList.add("hidden");
  els.analyzeBtn.disabled = false;
}

// Analyze Action
els.analyzeBtn.addEventListener("click", async () => {
  showError("");
  const vacancy = els.vacancyInput.value.trim();
  const resume = els.resumeInput.value.trim();

  if (vacancy.length < 25 || resume.length < 25) {
    showError("Заполните оба поля (минимум 25 символов в каждом) или выберите готовый пример выше.");
    return;
  }

  startIntelligenceAnimation();
  const startedAt = Date.now();

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vacancy,
        resume,
        mode: state.mode,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Не удалось выполнить анализ.");

    // Ensure smooth Apple Intelligence transition even on instant fallback
    const elapsed = Date.now() - startedAt;
    if (elapsed < 1100) {
      await new Promise((r) => setTimeout(r, 1100 - elapsed));
    }

    state.lastResult = data;
    renderResult(data);
  } catch (err) {
    showError(err.message);
  } finally {
    stopIntelligenceAnimation();
  }
});

function severityText(sev) {
  if (sev === "high") return "Высокий риск";
  if (sev === "medium") return "Требует внимания";
  return "Норма";
}

function renderResult(data) {
  els.resultsSection.classList.remove("hidden");

  const score = Number(data.match_score || 0);
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (score / 100) * circumference;
  els.scoreRing.style.strokeDashoffset = String(offset);
  els.scoreRing.style.stroke = score >= 50 ? "#0071e3" : "#000000";
  els.scoreNumber.textContent = String(score);
  els.verdictText.textContent = data.verdict || "";

  els.matchedSkills.innerHTML = (data.matched_skills || []).length
    ? data.matched_skills.map((s) => `<span class="tag tag-match">${escapeHtml(s)}</span>`).join("")
    : `<span class="tag tag-neutral">Явных совпадений не найдено</span>`;

  els.missingSkills.innerHTML = (data.missing_skills || []).length
    ? data.missing_skills.map((s) => `<span class="tag tag-miss">${escapeHtml(s)}</span>`).join("")
    : `<span class="tag tag-match">Ключевые требования закрыты</span>`;

  const flags = data.vacancy_red_flags || [];
  els.flagsCount.textContent = String(flags.length);
  els.flagsList.innerHTML = flags
    .map(
      (f) => `
      <article class="issue-card sev-${escapeHtml(f.severity || "medium")}">
        <span class="sev-pill">${severityText(f.severity)}</span>
        <h3>${escapeHtml(f.title)}</h3>
        ${f.quote ? `<div class="issue-quote">«${escapeHtml(f.quote)}»</div>` : ""}
        <p class="issue-body">${escapeHtml(f.explanation)}</p>
        ${f.question ? `<div class="issue-advice"><strong>Вопрос на собеседовании:</strong> ${escapeHtml(f.question)}</div>` : ""}
      </article>
    `
    )
    .join("");

  const weaknesses = data.resume_weaknesses || [];
  els.weaknessesCount.textContent = String(weaknesses.length);
  els.weaknessesList.innerHTML = weaknesses
    .map(
      (w) => `
      <article class="issue-card sev-${escapeHtml(w.severity || "medium")}">
        <span class="sev-pill">${severityText(w.severity)}</span>
        <h3>${escapeHtml(w.title)}</h3>
        <p class="issue-body">${escapeHtml(w.detail)}</p>
        ${w.fix ? `<div class="issue-advice"><strong>Рекомендация:</strong> ${escapeHtml(w.fix)}</div>` : ""}
      </article>
    `
    )
    .join("");

  const rewrites = data.bullet_rewrites || [];
  els.rewritesCount.textContent = String(rewrites.length);
  els.tailoredSummaryText.textContent = data.tailored_summary || "";
  els.rewritesList.innerHTML = rewrites
    .map(
      (r) => `
      <div class="rewrite-card">
        <div class="rewrite-pane rewrite-before">
          <small>Исходная формулировка</small>
          <div>${escapeHtml(r.before)}</div>
        </div>
        <div class="rewrite-pane rewrite-after">
          <small>Рекомендуемая редакция</small>
          <div>${escapeHtml(r.after)}</div>
        </div>
      </div>
    `
    )
    .join("");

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
    if (!res.ok) throw new Error(data.detail || "Неверный промокод.");
    localStorage.setItem("rf_pro_unlocked", "1");
    state.proUnlocked = true;
    applyPaywallState();
  } catch (err) {
    els.promoError.textContent = err.message;
  }
});

// Copy & Export Helpers
function copyWithFeedback(text, btn) {
  navigator.clipboard.writeText(text || "");
  const old = btn.textContent;
  btn.textContent = "Скопировано";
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
  a.download = "redflag_io_resume.md";
  a.click();
  URL.revokeObjectURL(url);
});
document.getElementById("printResumeBtn").addEventListener("click", () => window.print());

// Cookie & Legal Modal Events
els.cookieAcceptAllBtn.addEventListener("click", () => saveCookieConsent(true, true));
els.cookieEssentialBtn.addEventListener("click", () => saveCookieConsent(false, false));
els.cookieConfigureBtn.addEventListener("click", openCookiePreferences);
els.openCookiePrefsFooter.addEventListener("click", openCookiePreferences);
els.saveCookiePrefsBtn.addEventListener("click", () => {
  saveCookieConsent(els.prefCookiesToggle.checked, els.analyticsCookiesToggle.checked);
});
els.acceptAllModalBtn.addEventListener("click", () => saveCookieConsent(true, true));

document.querySelectorAll("[data-legal]").forEach((btn) => {
  btn.addEventListener("click", () => openLegalDoc(btn.dataset.legal));
});

document.querySelectorAll("[data-close-modal]").forEach((el) => {
  el.addEventListener("click", () => closeModal(el.dataset.closeModal));
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal("cookieModal");
    closeModal("legalModal");
    closeModal("cardModal");
  }
});

// Minimalist Corporate Light Card Generator (1080x1920 PNG)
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
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawSummaryCard(data) {
  const canvas = els.summaryCanvas;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  // Pure White background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Subtle top header
  ctx.fillStyle = "#000000";
  ctx.font = "600 44px -apple-system, Inter, sans-serif";
  ctx.fillText("RedFlag.io", 72, 118);

  ctx.fillStyle = "#525252";
  ctx.font = "400 26px -apple-system, Inter, sans-serif";
  ctx.fillText("Отчёт по вакансии и резюме", 72, 158);

  // Score Card
  const score = Number(data.match_score || 0);
  const scoreColor = score >= 50 ? "#0071e3" : "#000000";
  drawRoundedRect(ctx, 72, 200, W - 144, 290, 32, "#ffffff", "#e5e5e5");

  ctx.fillStyle = scoreColor;
  ctx.font = "600 124px -apple-system, Inter, sans-serif";
  ctx.fillText(`${score}%`, 112, 338);

  ctx.fillStyle = "#525252";
  ctx.font = "500 26px -apple-system, Inter, sans-serif";
  ctx.fillText("СОВПАДЕНИЕ С ТРЕБОВАНИЯМИ", 112, 386);

  ctx.fillStyle = "#000000";
  ctx.font = "500 30px -apple-system, Inter, sans-serif";
  const vLines = wrapLines(ctx, data.verdict, W - 224).slice(0, 2);
  vLines.forEach((ln, idx) => ctx.fillText(ln, 112, 434 + idx * 38));

  // Section 1: Vacancy Risks
  let y = 550;
  ctx.fillStyle = "#525252";
  ctx.font = "600 26px -apple-system, Inter, sans-serif";
  ctx.fillText("КЛЮЧЕВЫЕ РИСКИ ВАКАНСИИ", 72, y);
  y += 28;

  const topFlags = (data.vacancy_red_flags || []).slice(0, 2);
  topFlags.forEach((f) => {
    drawRoundedRect(ctx, 72, y, W - 144, 232, 24, "#ffffff", "#e5e5e5");
    ctx.fillStyle = "#000000";
    ctx.fillRect(72, y + 26, 6, 180);

    ctx.fillStyle = "#000000";
    ctx.font = "600 30px -apple-system, Inter, sans-serif";
    const tLines = wrapLines(ctx, f.title, W - 216).slice(0, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, 112, y + 58 + i * 36));

    ctx.fillStyle = "#525252";
    ctx.font = "400 26px -apple-system, Inter, sans-serif";
    const eLines = wrapLines(ctx, f.explanation, W - 216).slice(0, 3);
    eLines.forEach((ln, i) => ctx.fillText(ln, 112, y + 132 + i * 34));
    y += 256;
  });

  // Section 2: Resume Weaknesses
  y += 28;
  ctx.fillStyle = "#525252";
  ctx.font = "600 26px -apple-system, Inter, sans-serif";
  ctx.fillText("ЗОНЫ РОСТА РЕЗЮМЕ", 72, y);
  y += 28;

  const topWeak = (data.resume_weaknesses || []).slice(0, 2);
  topWeak.forEach((w) => {
    drawRoundedRect(ctx, 72, y, W - 144, 232, 24, "#ffffff", "#e5e5e5");
    ctx.fillStyle = "#0071e3";
    ctx.fillRect(72, y + 26, 6, 180);

    ctx.fillStyle = "#000000";
    ctx.font = "600 30px -apple-system, Inter, sans-serif";
    const tLines = wrapLines(ctx, w.title, W - 216).slice(0, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, 112, y + 58 + i * 36));

    ctx.fillStyle = "#525252";
    ctx.font = "400 26px -apple-system, Inter, sans-serif";
    const dLines = wrapLines(ctx, w.detail, W - 216).slice(0, 3);
    dLines.forEach((ln, i) => ctx.fillText(ln, 112, y + 132 + i * 34));
    y += 256;
  });

  // Clean Footer
  ctx.fillStyle = "#767676";
  ctx.font = "500 26px -apple-system, Inter, sans-serif";
  ctx.fillText("Сформировано в RedFlag.io", 72, H - 88);
}

els.openCardModalBtn.addEventListener("click", () => {
  if (!state.lastResult) return;
  drawSummaryCard(state.lastResult);
  openModal("cardModal");
});

els.downloadCardBtn.addEventListener("click", () => {
  const url = els.summaryCanvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = "redflag_io_summary.png";
  a.click();
});

init();
