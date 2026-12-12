const MAX_TEXT_CHARS = 15000;
const MIN_TEXT_CHARS = 25;

const state = {
  mode: "pro",
  presets: [],
  lastResult: null,
  isAnalyzing: false,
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
  uploadTriggerLabel: document.getElementById("uploadTriggerLabel"),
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

function pluralChars(n) {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return `${n} символов`;
  if (last === 1) return `${n} символ`;
  if (last >= 2 && last <= 4) return `${n} символа`;
  return `${n} символов`;
}

function formatCounter(el, rawValue) {
  const trimmedLen = rawValue.trim().length;
  if (trimmedLen > MAX_TEXT_CHARS) {
    el.textContent = `${trimmedLen.toLocaleString("ru-RU")} / ${MAX_TEXT_CHARS.toLocaleString("ru-RU")} — превышен лимит`;
    el.classList.add("char-over");
  } else {
    el.textContent = pluralChars(trimmedLen);
    el.classList.remove("char-over");
  }
}

function updateCounts() {
  formatCounter(els.vacancyCount, els.vacancyInput.value);
  formatCounter(els.resumeCount, els.resumeInput.value);
}

function clearPresetHighlight() {
  document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
}

function showError(msg) {
  if (!msg) {
    els.errorBanner.classList.add("hidden");
    els.errorBanner.textContent = "";
    return;
  }
  els.errorBanner.textContent = String(msg);
  els.errorBanner.classList.remove("hidden");
}

function normalizeCompare(text) {
  return String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function hasMeaningfulWords(text) {
  const matches = String(text || "").match(/[A-Za-zА-Яа-яЁё]{2,}/g);
  return Boolean(matches && matches.length >= 3);
}

async function parseResponseSafe(res, fallbackMsg) {
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (res.ok) return data;

  let msg = fallbackMsg;
  if (data && typeof data.detail === "string" && data.detail.trim()) {
    msg = data.detail.trim();
  } else if (data && Array.isArray(data.detail) && data.detail.length) {
    const first = data.detail[0];
    msg = typeof first === "string" ? first : String(first?.msg || fallbackMsg);
  }
  throw new Error(msg);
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

function setCookieBannerVisible(visible) {
  els.cookieBanner.classList.toggle("hidden", !visible);
  document.body.classList.toggle("cookie-banner-open", visible);
}

function anyModalOpen() {
  return ["cookieModal", "legalModal", "cardModal"].some((id) => {
    const m = document.getElementById(id);
    return m && !m.classList.contains("hidden");
  });
}

function closeAllModals() {
  ["cookieModal", "legalModal", "cardModal"].forEach((id) => {
    const m = document.getElementById(id);
    if (m) m.classList.add("hidden");
  });
  document.body.classList.remove("modal-open");
  if (!state.consent.decided) {
    setCookieBannerVisible(true);
  }
}

function openModal(id) {
  closeAllModals();
  const modal = document.getElementById(id);
  if (!modal) return;
  // Hide cookie banner while modal is open so they never visually stack
  setCookieBannerVisible(false);
  modal.classList.remove("hidden");
  document.body.classList.add("modal-open");
  const scroller = modal.querySelector(".modal-scroll");
  if (scroller) scroller.scrollTop = 0;
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add("hidden");
  if (!anyModalOpen()) {
    document.body.classList.remove("modal-open");
    if (!state.consent.decided) {
      setCookieBannerVisible(true);
    }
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

  closeModal("cookieModal");
  setCookieBannerVisible(false);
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

function applyPresetById(id, btn) {
  if (state.isAnalyzing) return;
  const preset = state.presets.find((p) => p.id === id);
  if (!preset) return;
  clearPresetHighlight();
  if (btn) btn.classList.add("active");
  els.vacancyInput.value = preset.vacancy;
  els.resumeInput.value = preset.resume;
  els.uploadStatus.textContent = "";
  updateCounts();
  persistDraftsIfAllowed();
  showError("");
}

function bindPresets() {
  const existingBtns = els.presetsBar.querySelectorAll(".preset-chip");
  if (existingBtns.length && state.presets.length) {
    existingBtns.forEach((btn) => {
      const preset = state.presets.find((p) => p.id === btn.dataset.presetId);
      if (preset) {
        btn.textContent = preset.badge;
        btn.title = preset.title;
      }
    });
    return;
  }

  els.presetsBar.innerHTML = `<span class="presets-label">Примеры:</span>`;
  state.presets.forEach((preset) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-chip";
    btn.dataset.presetId = preset.id;
    btn.textContent = preset.badge;
    btn.title = preset.title;
    els.presetsBar.appendChild(btn);
  });
}

// Delegated preset click handler works both immediately and after hydration
els.presetsBar.addEventListener("click", (e) => {
  const btn = e.target.closest(".preset-chip");
  if (!btn || state.isAnalyzing) return;
  applyPresetById(btn.dataset.presetId, btn);
});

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
      bindPresets();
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
      if (!state.consent.decided && !anyModalOpen()) {
        setCookieBannerVisible(true);
      } else {
        restoreDraftsIfAllowed();
      }
    }
  } catch {
    // Non-fatal startup fallback
  }

  updateCounts();
}

// Inputs & File Upload
els.vacancyInput.addEventListener("input", () => {
  clearPresetHighlight();
  updateCounts();
  persistDraftsIfAllowed();
});

els.resumeInput.addEventListener("input", () => {
  clearPresetHighlight();
  updateCounts();
  persistDraftsIfAllowed();
});

els.clearVacancyBtn.addEventListener("click", () => {
  if (state.isAnalyzing) return;
  els.vacancyInput.value = "";
  clearPresetHighlight();
  updateCounts();
  persistDraftsIfAllowed();
  showError("");
});

els.clearResumeBtn.addEventListener("click", () => {
  if (state.isAnalyzing) return;
  els.resumeInput.value = "";
  els.uploadStatus.textContent = "";
  clearPresetHighlight();
  updateCounts();
  persistDraftsIfAllowed();
  showError("");
});

async function handleResumeFile(file) {
  if (!file || state.isAnalyzing) return;
  els.uploadStatus.textContent = "Извлечение текста…";
  showError("");
  const formData = new FormData();
  formData.append("file", file);
  try {
    const res = await fetch("/api/parse-resume", { method: "POST", body: formData });
    const data = await parseResponseSafe(res, "Не удалось прочитать файл.");
    els.resumeInput.value = data.text || "";
    els.uploadStatus.textContent = `Загружен: ${data.filename}`;
    clearPresetHighlight();
    updateCounts();
    persistDraftsIfAllowed();
  } catch (err) {
    els.uploadStatus.textContent = "";
    showError(err.message);
  }
}

els.resumeFileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  await handleResumeFile(file);
  e.target.value = "";
});

// Prevent accidental full-page navigation on file drop; allow dropping onto resume field
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

els.resumeInput.addEventListener("dragenter", (e) => {
  e.preventDefault();
  if (!state.isAnalyzing) els.resumeInput.classList.add("drag-over");
});
els.resumeInput.addEventListener("dragleave", () => {
  els.resumeInput.classList.remove("drag-over");
});
els.resumeInput.addEventListener("drop", async (e) => {
  e.preventDefault();
  els.resumeInput.classList.remove("drag-over");
  const file = e.dataTransfer?.files?.[0];
  if (file) await handleResumeFile(file);
});

// Mode Switcher
document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (state.isAnalyzing) return;
    setModeUI(btn.dataset.mode);
  });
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

// Apple Intelligence Animation & UI Lock Controller
let stepTimer = null;

function setWorkspaceLocked(locked) {
  state.isAnalyzing = locked;
  els.analyzeBtn.disabled = locked;
  els.clearVacancyBtn.disabled = locked;
  els.clearResumeBtn.disabled = locked;
  els.resumeFileInput.disabled = locked;
  els.uploadTriggerLabel.classList.toggle("disabled", locked);
  document.querySelectorAll(".preset-chip, .seg-btn").forEach((b) => {
    b.disabled = locked;
  });
}

function startIntelligenceAnimation() {
  let idx = 0;
  setWorkspaceLocked(true);
  els.intelligenceStepText.textContent = ANALYSIS_STEPS[0];
  els.intelligenceStepText.style.opacity = "1";
  els.intelligenceStepText.style.filter = "blur(0)";
  els.intelligenceFrame.classList.add("is-analyzing");
  els.intelligenceOverlay.classList.remove("hidden");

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
  setWorkspaceLocked(false);
}

// Analyze Action
els.analyzeBtn.addEventListener("click", async () => {
  if (state.isAnalyzing) return;
  showError("");

  const vacancy = els.vacancyInput.value.trim();
  const resume = els.resumeInput.value.trim();

  if (vacancy.length < MIN_TEXT_CHARS || resume.length < MIN_TEXT_CHARS) {
    showError(`Заполните оба поля (минимум ${MIN_TEXT_CHARS} символов в каждом) или выберите готовый пример выше.`);
    return;
  }

  if (vacancy.length > MAX_TEXT_CHARS || resume.length > MAX_TEXT_CHARS) {
    showError(`Слишком длинный текст: сократите каждое поле до ${MAX_TEXT_CHARS.toLocaleString("ru-RU")} символов.`);
    return;
  }

  if (!hasMeaningfulWords(vacancy) || !hasMeaningfulWords(resume)) {
    showError("Введите осмысленный текст вакансии и резюме (минимум несколько слов в каждом поле).");
    return;
  }

  if (normalizeCompare(vacancy) === normalizeCompare(resume)) {
    showError("В оба поля вставлен одинаковый текст. Укажите требования вакансии слева, а резюме кандидата — справа.");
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
    const data = await parseResponseSafe(res, "Не удалось выполнить анализ. Повторите попытку.");

    const elapsed = Date.now() - startedAt;
    if (elapsed < 1100) {
      await new Promise((r) => setTimeout(r, 1100 - elapsed));
    }

    state.lastResult = data;
    renderResult(data);
  } catch (err) {
    showError(err.message || "Не удалось выполнить анализ.");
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
    await parseResponseSafe(res, "Неверный промокод.");
    localStorage.setItem("rf_pro_unlocked", "1");
    state.proUnlocked = true;
    applyPaywallState();
  } catch (err) {
    els.promoError.textContent = err.message;
  }
});

// Safe Copy & Export Helpers
async function copyWithFeedback(text, btn) {
  const content = text || "";
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(content);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied) {
    try {
      const ta = document.createElement("textarea");
      ta.value = content;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand("copy");
      document.body.removeChild(ta);
    } catch {
      copied = false;
    }
  }

  const old = btn.textContent;
  btn.textContent = copied ? "Скопировано" : "Ошибка";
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
  if (e.key === "Escape" && anyModalOpen()) {
    closeAllModals();
  }
});

// Pure White & Black Corporate Card Generator (1080x1920 PNG) with clean ellipsis fitting
function wrapLinesWithEllipsis(ctx, text, maxWidth, maxLines) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = "";

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) {
        let trimmed = current || word;
        while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1).trimEnd();
        }
        lines.push(`${trimmed}…`);
        return lines;
      }
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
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

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#000000";
  ctx.font = "600 44px -apple-system, Inter, sans-serif";
  ctx.fillText("RedFlag.io", 72, 114);

  ctx.fillStyle = "#525252";
  ctx.font = "400 26px -apple-system, Inter, sans-serif";
  ctx.fillText("Отчёт по вакансии и резюме", 72, 154);

  // Score Card (tall enough for 3 clean wrapped lines of verdict)
  const score = Number(data.match_score || 0);
  const scoreColor = score >= 50 ? "#0071e3" : "#000000";
  drawRoundedRect(ctx, 72, 194, W - 144, 326, 32, "#ffffff", "#e5e5e5");

  ctx.fillStyle = scoreColor;
  ctx.font = "600 120px -apple-system, Inter, sans-serif";
  ctx.fillText(`${score}%`, 112, 324);

  ctx.fillStyle = "#525252";
  ctx.font = "500 24px -apple-system, Inter, sans-serif";
  ctx.fillText("СОВПАДЕНИЕ С ТРЕБОВАНИЯМИ", 112, 368);

  ctx.fillStyle = "#000000";
  ctx.font = "500 28px -apple-system, Inter, sans-serif";
  const vLines = wrapLinesWithEllipsis(ctx, data.verdict, W - 224, 3);
  vLines.forEach((ln, idx) => ctx.fillText(ln, 112, 414 + idx * 36));

  // Section 1: Vacancy Risks
  let y = 574;
  ctx.fillStyle = "#525252";
  ctx.font = "600 24px -apple-system, Inter, sans-serif";
  ctx.fillText("КЛЮЧЕВЫЕ РИСКИ ВАКАНСИИ", 72, y);
  y += 24;

  const topFlags = (data.vacancy_red_flags || []).slice(0, 2);
  topFlags.forEach((f) => {
    drawRoundedRect(ctx, 72, y, W - 144, 226, 24, "#ffffff", "#e5e5e5");
    ctx.fillStyle = "#000000";
    ctx.fillRect(72, y + 26, 6, 174);

    ctx.fillStyle = "#000000";
    ctx.font = "600 28px -apple-system, Inter, sans-serif";
    const tLines = wrapLinesWithEllipsis(ctx, f.title, W - 216, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, 112, y + 54 + i * 34));

    ctx.fillStyle = "#525252";
    ctx.font = "400 24px -apple-system, Inter, sans-serif";
    const bodyStart = y + (tLines.length > 1 ? 124 : 98);
    const eLines = wrapLinesWithEllipsis(ctx, f.explanation, W - 216, 3);
    eLines.forEach((ln, i) => ctx.fillText(ln, 112, bodyStart + i * 31));
    y += 248;
  });

  // Section 2: Resume Weaknesses
  y += 24;
  ctx.fillStyle = "#525252";
  ctx.font = "600 24px -apple-system, Inter, sans-serif";
  ctx.fillText("ЗОНЫ РОСТА РЕЗЮМЕ", 72, y);
  y += 24;

  const topWeak = (data.resume_weaknesses || []).slice(0, 2);
  topWeak.forEach((w) => {
    drawRoundedRect(ctx, 72, y, W - 144, 226, 24, "#ffffff", "#e5e5e5");
    ctx.fillStyle = "#0071e3";
    ctx.fillRect(72, y + 26, 6, 174);

    ctx.fillStyle = "#000000";
    ctx.font = "600 28px -apple-system, Inter, sans-serif";
    const tLines = wrapLinesWithEllipsis(ctx, w.title, W - 216, 2);
    tLines.forEach((ln, i) => ctx.fillText(ln, 112, y + 54 + i * 34));

    ctx.fillStyle = "#525252";
    ctx.font = "400 24px -apple-system, Inter, sans-serif";
    const bodyStart = y + (tLines.length > 1 ? 124 : 98);
    const dLines = wrapLinesWithEllipsis(ctx, w.detail, W - 216, 3);
    dLines.forEach((ln, i) => ctx.fillText(ln, 112, bodyStart + i * 31));
    y += 248;
  });

  ctx.fillStyle = "#767676";
  ctx.font = "500 25px -apple-system, Inter, sans-serif";
  ctx.fillText("Сформировано в RedFlag.io", 72, H - 72);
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
