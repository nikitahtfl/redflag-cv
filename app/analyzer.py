"""Dual-engine Vacancy Red-Flag & Resume ATS/Roast Analyzer.

Supports:
1. Live LLM mode via any OpenAI-compatible API (Groq, Gemini OpenAI-compat, OpenRouter, OpenAI).
2. Deterministic Smart Local Engine ($0 zero-API fallback) with deep RU/EN heuristics.
"""

from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

# ---------------------------------------------------------------------------
# Dictionaries for Smart Local Engine
# ---------------------------------------------------------------------------

VACANCY_RED_FLAGS: list[dict[str, Any]] = [
    {
        "pattern": r"24/7|на связи в любое время|ненормированн|переработ|выход\s+вчера|срочный\s+выход",
        "severity": "high",
        "title": "Скрытые переработки и выгорание",
        "roast": "Перевод с HR-ского: личной жизни у тебя не будет, а овертаймы никто не оплатит.",
        "pro": "Формулировка указывает на отсутствие границ рабочего времени и высокий риск регулярных переработок без доплат.",
        "question": "Как часто возникают переработки и как они компенсируются — отгулами или двойной ставкой?",
    },
    {
        "pattern": r"стрессоустойчив|жестк[а-я]+\s+дедлайн|горящ[а-я]+\s+глаз|без\s+подробн[а-я]+\s+тз",
        "severity": "high",
        "title": "Хаос в процессах и токсичный менеджмент",
        "roast": "Когда пишут «стрессоустойчивость» и «без ТЗ», значит на тебя будут орать за то, что сам не угадал хотелки.",
        "pro": "Сигнал о слабом планировании и отсутствии чёткой постановки задач — ответственность за срывы часто перекладывают на исполнителя.",
        "question": "Кто ставит и принимает задачи, и как устроен процесс планирования спринтов?",
    },
    {
        "pattern": r"по\s+итогам\s+собеседован|обсуждается\s+индивидуальн|конкурентн[а-я]+\s+зп|достойная\s+оплата|опцион",
        "severity": "high",
        "title": "Скрытая вилка зарплаты / «обещания в будущем»",
        "roast": "Классика: вилку не пишут, потому что она ниже рынка. А опционы в стартапе чаще всего стоят ровно 0 рублей.",
        "pro": "Отсутствие прозрачной зарплатной вилки и акцент на отложенных бонусах снижают предсказуемость дохода.",
        "question": "Какая точная вилка оклада (fix net) заложена в бюджет на эту роль до начала тестовых?",
    },
    {
        "pattern": r"молодой\s+дружный\s+коллектив|как\s+семья|печеньк|офис\s+в\s+центре",
        "severity": "medium",
        "title": "Замена нормальных условий «плюшками»",
        "roast": "Печеньки и «семья» — это главный признак того, что вместо индексации зарплаты тебе подарят худи на Новый год.",
        "pro": "Акцент на «семейной» атмосфере вместо конкретных процессов, ДМС или грейдов нередко маскирует слабый соцпакет.",
        "question": "Есть ли в компании формальная система грейдов и регулярный пересмотр зарплаты?",
    },
    {
        "pattern": r"ниндзя|рок-?звезд|гуру|умеет\s+вс[её]|подмен[яи]ть|и\s+швец",
        "severity": "high",
        "title": "Ищут «человека-оркестр» за одну зарплату",
        "roast": "Им нужен не один разработчик, а целый отдел из 4 человек по цене половины мидла.",
        "pro": "Размытые границы роли: высок риск постоянной расфокусировки и выполнения непрофильных задач.",
        "question": "Какая часть времени будет уходить на профильную разработку, а какая — на смежные роли?",
    },
    {
        "pattern": r"тестов[а-я]+\s+задани[а-я]+.{0,60}(выходн|crm|сервис|приложен|бот|проект)",
        "severity": "medium",
        "title": "Подозрительно объёмное тестовое задание",
        "roast": "Написать мини-CRM за выходные бесплатно? Похоже, кто-то просто закрывает свой бэклог руками кандидатов.",
        "pro": "Объёмное тестовое задание (>4 часов) без оплаты часто говорит о неуважении ко времени кандидатов.",
        "question": "Сколько часов рассчитано на тестовое, и кто будет давать детальное ревью кода?",
    },
    {
        "pattern": r"джун[а-я]*\s+с\s+опытом\s+мидл|от\s+3\s+лет.{0,40}джун|junior.{0,30}3\s+years",
        "severity": "high",
        "title": "Неадекватное требование: «Джун с опытом Мидла»",
        "roast": "Платить хотят как джуну, а спрашивать как с сеньора. Красивый развод.",
        "pro": "Противоречие между заявленным грейдом и требуемым коммерческим стажем.",
        "question": "Какой фактический уровень автономности ожидается от кандидата в первый месяц работы?",
    },
    {
        "pattern": r"легаси|legacy|поддерживать\s+старый|jquery",
        "severity": "medium",
        "title": "Много легаси-кода под капотом",
        "roast": "В описании красивое слово «высоконагруженный», а на деле будешь чинить jQuery 2014 года.",
        "pro": "Стоит заранее уточнить долю поддержки legacy-кода и планы по его рефакторингу.",
        "question": "Какой процент времени команда тратит на новые фичи, а какой — на поддержку legacy?",
    },
]

SKILL_PATTERNS: list[tuple[str, str]] = [
    ("Python", r"\bpython\b|питон"),
    ("FastAPI", r"\bfastapi\b"),
    ("Django", r"\bdjango\b"),
    ("Flask", r"\bflask\b"),
    ("JavaScript", r"\bjavascript\b|\bjs\b"),
    ("TypeScript", r"\btypescript\b|\bts\b"),
    ("React", r"\breact\b"),
    ("Next.js", r"\bnext\.?js\b"),
    ("Vue", r"\bvue(\.?js)?\b"),
    ("Redux / Zustand", r"\bredux\b|\bzustand\b"),
    ("Tailwind CSS", r"\btailwind\b"),
    ("HTML/CSS", r"\bhtml\b|\bcss\b|вёрстк|верстк"),
    ("Node.js", r"\bnode\.?js\b"),
    ("SQL / PostgreSQL", r"\bsql\b|\bpostgres(ql)?\b|\bmysql\b|баз[а-я]*\s+данных"),
    ("Redis", r"\bredis\b"),
    ("Docker", r"\bdocker\b"),
    ("Kubernetes", r"\bkubernetes\b|\bk8s\b"),
    ("CI/CD", r"\bci/?cd\b|github\s+actions|gitlab\s+ci"),
    ("DevOps", r"\bdevops\b|настраивать\s+сервер"),
    ("Git", r"\bgit\b"),
    ("REST API", r"\brest(\s+api)?\b|\bapi\b"),
    ("WebSockets", r"\bwebsockets?\b"),
    ("GraphQL", r"\bgraphql\b"),
    ("Testing (Jest/Playwright/Pytest)", r"\bjest\b|\bplaywright\b|\bpytest\b|тестирован"),
    ("SSR / Core Web Vitals", r"\bssr\b|core\s+web\s+vitals|seo"),
    ("Product Metrics (LTV/CAC/Retention)", r"\bltv\b|\bcac\b|\bretention\b|\barpu\b|метрик|воронк"),
    ("A/B тесты", r"a/b|а/б"),
    ("CustDev", r"\bcustdev\b|касдев|интервью\s+с\s+пользовател"),
    ("RICE / ICE", r"\brice\b|\bice\b|приоритизац"),
    ("Amplitude / Analytics", r"\bamplitude\b|google\s+analytics|метрика|аналитик"),
    ("Jira", r"\bjira\b"),
    ("Figma", r"\bfigma\b"),
    ("Agile / Scrum", r"\bagile\b|\bscrum\b"),
    ("B2B / B2C", r"\bb2b\b|\bb2c\b"),
    ("Java / Kotlin", r"\bjava\b|\bkotlin\b"),
    ("Go", r"\bgolang\b|\bgo\b"),
    ("C# / .NET", r"\bc#\b|\.net\b"),
    ("AI / LLM", r"\bllm\b|\bgpt\b|\bai\b|нейросет"),
]

WEAK_PHRASES: list[tuple[str, str, str]] = [
    (
        r"помогал[а]?\s+с|участвовал[а]?\s+в|работал[а]?\s+с|занимал[а]?сь?\s+|делал[а]?\s+",
        "Пассивные и размытые глаголы («помогал», «участвовал», «делал»)",
        "HR и техлиды ищут конкретный результат, а не «я просто рядом стоял». Замени на сильные глаголы: «разработал», «ускорил», «внедрил», «сократил».",
    ),
    (
        r"по\s+туториалу|учебн[а-я]+\s+проект|немного\s+|основы\s+|базов[а-я]+\s+",
        "Слова-самоуничижения («по туториалу», «немного», «основы»)",
        "Ты сам обесцениваешь свои навыки ещё до собеседования. Убери «по туториалу» и «немного» — опиши, какую реальную задачу решает проект.",
    ),
    (
        r"быстро\s+учусь|ответственн[а-я]+|коммуникабельн[а-я]+|ищу\s+первую",
        "Штампы в разделе «О себе» («быстро учусь», «ответственный»)",
        "Эти слова пишут в 95% резюме. Лучше докажи это фактом: «за 2 недели освоил FastAPI и выкатил бота с 300 пользователями».",
    ),
]


def _detect_vacancy_flags(vacancy: str, mode: str) -> list[dict[str, str]]:
    flags: list[dict[str, str]] = []
    lower = vacancy.lower()
    for rule in VACANCY_RED_FLAGS:
        match = re.search(rule["pattern"], lower, flags=re.IGNORECASE | re.DOTALL)
        if match:
            snippet = vacancy[match.start(): match.end()].strip().replace("\n", " ")
            flags.append(
                {
                    "severity": rule["severity"],
                    "title": rule["title"],
                    "quote": snippet[:90] + ("..." if len(snippet) > 90 else ""),
                    "explanation": rule["roast"] if mode == "roast" else rule["pro"],
                    "question": rule["question"],
                }
            )

    # Extra check: overloaded stack (8+ distinct skills in one vacancy)
    req_skills = _extract_skills(vacancy)
    if len(req_skills) >= 9:
        flags.append(
            {
                "severity": "medium",
                "title": f"Раздутый стек ({len(req_skills)} технологий сразу)",
                "quote": ", ".join(req_skills[:6]) + "...",
                "explanation": (
                    "Они вписали в требования вообще весь IT-алфавит. На деле половина из этого либо не используется, либо у них бардак."
                    if mode == "roast"
                    else "Большой список разнородных технологий может означать либо копипаст шаблона, либо объединение нескольких ролей."
                ),
                "question": "Какие 3 технологии из списка являются критичными в первые 3 месяца работы?",
            }
        )

    if not flags:
        flags.append(
            {
                "severity": "low",
                "title": "Явных токсичных триггеров не найдено",
                "quote": "Формулировки выглядят сдержанно",
                "explanation": (
                    "На бумаге компания приличная, но всё равно проверь вилку и границы задач на первом созвоне."
                    if mode == "roast"
                    else "Критичных маркеров токсичности не обнаружено; рекомендуется уточнить метрики успеха на испытательный срок."
                ),
                "question": "По каким измеримым результатам вы поймёте, что испытательный срок пройден успешно?",
            }
        )
    return flags


def _extract_skills(text: str) -> list[str]:
    found: list[str] = []
    lower = text.lower()
    for label, pattern in SKILL_PATTERNS:
        if re.search(pattern, lower, flags=re.IGNORECASE):
            found.append(label)
    return found


def _extract_years_required(vacancy: str) -> int | None:
    m = re.search(r"(?:от|минимум|не\s+менее)\s+(\d+)\s*(?:лет|года|год|years?)", vacancy, re.IGNORECASE)
    if m:
        return int(m.group(1))
    m2 = re.search(r"(\d+)\+\s*(?:лет|года|years?)", vacancy, re.IGNORECASE)
    if m2:
        return int(m2.group(1))
    return None


def _extract_years_candidate(resume: str) -> float:
    years = 0.0
    for m in re.finditer(r"(\d+)\s*(?:лет|года|год|years?)", resume, re.IGNORECASE):
        val = int(m.group(1))
        if val <= 20:
            years = max(years, float(val))
    for m in re.finditer(r"(\d+)\s*(?:месяц|мес|months?)", resume, re.IGNORECASE):
        val = int(m.group(1))
        if val <= 24:
            years = max(years, round(val / 12.0, 1))
    # Range like 2024–2026
    for m in re.finditer(r"(20\d{2})\s*[–—-]\s*(20\d{2}|н\.в\.|настоящее)", resume, re.IGNORECASE):
        start = int(m.group(1))
        end = 2026 if not m.group(2).isdigit() else int(m.group(2))
        if 0 <= end - start <= 15:
            years = max(years, float(end - start))
    return years


def _has_metrics(resume: str) -> bool:
    return bool(
        re.search(
            r"\d+\s*%|x\d+|\d+x|\$\s*\d+|\d+\s*(?:тыс|млн|к\b|руб|₽|users|пользовател|запрос|ms|мс|сек)",
            resume,
            re.IGNORECASE,
        )
    )


def _has_links(resume: str) -> bool:
    return bool(re.search(r"github\.com|gitlab|linkedin|t\.me/|https?://|behance|dribbble|portfolio", resume, re.IGNORECASE))


def _build_local_analysis(vacancy: str, resume: str, mode: str) -> dict[str, Any]:
    """Run deterministic RU/EN ATS + RedFlag analysis."""
    vacancy_skills = _extract_skills(vacancy)
    resume_skills = _extract_skills(resume)
    matched_skills = [s for s in vacancy_skills if s in resume_skills]
    missing_skills = [s for s in vacancy_skills if s not in resume_skills]

    # Compute realistic score
    if vacancy_skills:
        skill_ratio = len(matched_skills) / len(vacancy_skills)
    else:
        # Fallback word-overlap ratio
        v_words = {w for w in re.findall(r"[a-zа-яё]{4,}", vacancy.lower())}
        r_words = {w for w in re.findall(r"[a-zа-яё]{4,}", resume.lower())}
        skill_ratio = len(v_words & r_words) / max(len(v_words), 1)

    has_nums = _has_metrics(resume)
    has_link = _has_links(resume)
    req_years = _extract_years_required(vacancy)
    cand_years = _extract_years_candidate(resume)

    score = int(28 + skill_ratio * 52)
    if has_nums:
        score += 10
    if has_link:
        score += 5
    if req_years and cand_years < req_years:
        score -= min(15, int((req_years - cand_years) * 5))
    if len(resume.strip()) < 260:
        score -= 8
    score = max(12, min(94, score))

    # Verdict
    if score >= 75:
        verdict = (
            "Шансы огонь — пара точных правок, и тебя позовут на оффер."
            if mode == "roast"
            else "Сильное совпадение с требованиями; точечная адаптация усилит отклик."
        )
    elif score >= 50:
        verdict = (
            "На грани: HR посмотрит 6 секунд и уйдёт пить кофе, если не переписать буллеты."
            if mode == "roast"
            else "Среднее совпадение: критично закрыть пробелы по ключевым словам и добавить метрики."
        )
    else:
        verdict = (
            "Больно смотреть: сейчас резюме выглядит как отклик наудачу. Срочно пересобираем!"
            if mode == "roast"
            else "Низкое совпадение с вакансией: требуется глубокая адаптация под стек и формулировки компании."
        )

    # Vacancy red flags
    vacancy_flags = _detect_vacancy_flags(vacancy, mode)

    # Resume weaknesses
    resume_issues: list[dict[str, str]] = []
    if not has_nums:
        resume_issues.append(
            {
                "severity": "high",
                "title": "Ноль цифр и измеримых результатов",
                "detail": (
                    "Твоё резюме звучит как пересказ должностной инструкции. Где скорость, деньги, проценты, количество юзеров или багов?"
                    if mode == "roast"
                    else "Отсутствуют количественные метрики достижений (%, время, объём данных, влияние на продукт)."
                ),
                "fix": "К каждому месту работы добавь хотя бы 1 цифру: «ускорил загрузку на 35%», «обслуживал 2 000+ пользователей».",
            }
        )

    for pattern, title, fix in WEAK_PHRASES:
        m = re.search(pattern, resume, re.IGNORECASE)
        if m:
            snippet = resume[m.start(): min(len(resume), m.start() + 55)].replace("\n", " ").strip()
            resume_issues.append(
                {
                    "severity": "high" if "туториалу" in pattern or "помогал" in pattern else "medium",
                    "title": title,
                    "detail": f"Найдено в тексте: «{snippet}...» — {fix}",
                    "fix": "Перепиши от первого лица через глагол действия + конкретный инструмент + результат.",
                }
            )

    if missing_skills:
        top_missing = ", ".join(missing_skills[:6])
        resume_issues.append(
            {
                "severity": "high",
                "title": f"ATS-фильтр зарежет: не хватает {len(missing_skills)} ключевых навыков",
                "detail": f"Вакансия требует: {top_missing} — в твоём резюме эти слова не встречаются.",
                "fix": "Добавь релевантные технологии в блок «Навыки» и в описание проектов (только те, с которыми реально работал или готов быстро разобрать к собесу).",
            }
        )

    if not has_link:
        resume_issues.append(
            {
                "severity": "medium",
                "title": "Нет ссылок на GitHub / портфолио / кейсы",
                "detail": (
                    "Верить на слово в 2026 году никто не будет. Без ссылки на код или кейсы ты просто текст."
                    if mode == "roast"
                    else "Отсутствуют ссылки на портфолио, GitHub или реализованные проекты для быстрой верификации."
                ),
                "fix": "Добавь в шапку резюме кликабельные ссылки на GitHub, Telegram и 1–2 живых проекта.",
            }
        )

    if req_years and cand_years < req_years:
        resume_issues.append(
            {
                "severity": "medium",
                "title": f"Разрыв по стажу: просят от {req_years} лет, видно ~{cand_years:g} г.",
                "detail": "Формальный фильтр по годам может отсеять отклик до чтения сути.",
                "fix": "Усиль блок с реальными проектами и пет-продуктами, чтобы компенсировать стаж глубиной задач.",
            }
        )

    if len(resume.strip()) < 300:
        resume_issues.append(
            {
                "severity": "medium",
                "title": "Резюме слишком короткое",
                "detail": "Меньше 300 символов — рекрутеру не за что зацепиться взглядом.",
                "fix": "Раскрой каждый проект в 3–4 конкретных буллета: задача -> стек -> результат.",
            }
        )

    # Rewrite bullets cleanly (skip section headers and avoid duplicates)
    raw_lines = [
        ln.strip("•-—* \t")
        for ln in resume.splitlines()
        if len(ln.strip()) > 22
        and not ln.strip().endswith(":")
        and any(k in ln.lower() for k in ("делал", "помог", "участ", "работ", "заним", "управ", "след", "обща", "писал", "проект", "разраб", "вёрст", "верст"))
    ]
    rewritten_bullets: list[dict[str, str]] = []
    seen_after: set[str] = set()
    top_stack = ", ".join(missing_skills[:2] or matched_skills[:2] or ["целевой стек"])
    for ln in raw_lines:
        improved = _rewrite_bullet_line(ln, top_stack)
        if improved in seen_after:
            continue
        seen_after.add(improved)
        rewritten_bullets.append({"before": ln, "after": improved})
        if len(rewritten_bullets) >= 3:
            break

    if not rewritten_bullets:
        rewritten_bullets.append(
            {
                "before": "Общее описание опыта без акцента на требования компании",
                "after": f"Спроектировал и внедрил функциональность на базе {top_stack}, что сократило время выполнения ключевых операций на [укажи %] и повысило стабильность релизов.",
            }
        )

    # Extract vacancy role heuristic
    first_vac_line = next((l.strip() for l in vacancy.splitlines() if len(l.strip()) > 4), "целевую позицию")
    role_hint = first_vac_line[:65]
    focus_skills = ", ".join((matched_skills + missing_skills)[:5]) or "ключевой стек из вакансии"

    tailored_summary = (
        f"Специалист с фокусом на {focus_skills}. "
        f"Адаптировал опыт под задачи позиции «{role_hint}»: делаю упор на измеримый результат, чистую архитектуру/процессы и быстрое погружение в продукт. "
        f"Готов подтвердить ключевые навыки ({', '.join(matched_skills[:3]) or 'базовый стек'}) на техническом интервью и разобрать кейсы с метриками."
    )

    bullet_block = "\n".join(f"• {b['after']}" for b in rewritten_bullets)
    rewritten_resume = (
        f"ЦЕЛЕВАЯ ПОЗИЦИЯ: {role_hint}\n\n"
        f"О СЕБЕ (Summary):\n{tailored_summary}\n\n"
        f"КЛЮЧЕВЫЕ НАВЫКИ (под ATS вакансии):\n"
        f"{', '.join(matched_skills + [f'{s} (изучаю/база)' if s in missing_skills[:3] else s for s in missing_skills[:5]]) or focus_skills}\n\n"
        f"УСИЛЕННЫЙ ОПЫТ И ДОСТИЖЕНИЯ:\n{bullet_block}\n\n"
        f"ССЫЛКИ:\n• GitHub / Портфолио: [вставь ссылку]\n• Telegram: [@ник]"
    )

    cover_letter = (
        f"Привет! Откликаюсь на позицию «{role_hint}».\n\n"
        f"Уже работал с {(', '.join(matched_skills[:3]) or 'основным стеком')} и разбирал задачи, близкие к вашим. "
        f"В приложенном резюме выделил релевантные кейсы, а по {', '.join(missing_skills[:2]) or 'смежным инструментам'} готов быстро закрыть пробелы на практике.\n\n"
        f"Буду рад короткому созвону на 15 минут — заодно уточню пару вопросов по процессам и ожиданиям на испытательный срок."
    )

    return {
        "engine": "local_smart",
        "mode": mode,
        "match_score": score,
        "verdict": verdict,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "vacancy_red_flags": vacancy_flags,
        "resume_weaknesses": resume_issues,
        "bullet_rewrites": rewritten_bullets,
        "tailored_summary": tailored_summary,
        "rewritten_resume": rewritten_resume,
        "cover_letter": cover_letter,
    }


def _rewrite_bullet_line(line: str, stack_hint: str) -> str:
    lower = line.lower()
    if re.search(r"(?:^|\W)(?:телеграм-?|тг-?)?бот[а-я]*(?:\W|$)", lower):
        return f"Разработал и развернул Telegram-бота ({stack_hint}), автоматизировав обработку запросов и сократив ручную рутину на [укажи % или часы/нед]."
    if "баг" in lower or "чинил" in lower or "рефактор" in lower:
        return f"Провёл рефакторинг и устранил критические дефекты в продакшене ({stack_hint}), повысив стабильность сервиса и ускорив отклик на [укажи %]."
    if "вёрст" in lower or "верст" in lower or "интерфейс" in lower:
        return f"Сверстал адаптивные интерфейсы и интегрировал REST API ({stack_hint}), обеспечив корректную работу на мобильных устройствах и рост конверсии на [укажи %]."
    if "команд" in lower or "управ" in lower or "jira" in lower or "заказчик" in lower:
        return f"Координировал кросс-функциональную команду из [N] человек в Jira/Scrum: выстроил прозрачный бэклог и вывел [N] релизов в срок без срыва дедлайнов."
    clean = re.sub(r"^(помогал[а]?\s+с|участвовал[а]?\s+в|занимал[а]?сь?|делал[а]?)\s+", "", line, flags=re.IGNORECASE)
    return f"Реализовал и довёл до продакшена задачу «{clean.rstrip('.')}» с использованием {stack_hint}, добившись измеримого улучшения показателей на [укажи цифру]."


# ---------------------------------------------------------------------------
# Live LLM Mode (OpenAI-compatible / Groq / Gemini / OpenRouter)
# ---------------------------------------------------------------------------

def _resolve_llm_config(override_key: str | None = None, override_provider: str | None = None) -> tuple[str, str, str] | None:
    api_key = (override_key or os.getenv("AI_API_KEY", "")).strip()
    if not api_key:
        return None

    provider = (override_provider or os.getenv("AI_PROVIDER", "groq")).strip().lower()
    custom_url = os.getenv("AI_BASE_URL", "").strip()
    model = os.getenv("AI_MODEL", "").strip()

    defaults = {
        "groq": ("https://api.groq.com/openai/v1/chat/completions", "llama-3.3-70b-versatile"),
        "gemini": ("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-3.5-flash-lite"),
        "openrouter": ("https://openrouter.ai/api/v1/chat/completions", "meta-llama/llama-3.3-70b-instruct:free"),
        "openai": ("https://api.openai.com/v1/chat/completions", "gpt-4o-mini"),
    }
    base_url, default_model = defaults.get(provider, defaults["groq"])
    if custom_url:
        base_url = custom_url
    if not model:
        model = default_model
    return api_key, base_url, model


def _extract_json_object(raw: str) -> dict[str, Any]:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        text = text[start : end + 1]
    return json.loads(text)


async def analyze_pair(
    vacancy: str,
    resume: str,
    mode: str = "roast",
    api_key: str | None = None,
    provider: str | None = None,
) -> dict[str, Any]:
    """Analyze a vacancy & resume pair using LLM if configured, else smart local fallback."""
    mode = "pro" if mode == "pro" else "roast"
    llm_cfg = _resolve_llm_config(override_key=api_key, override_provider=provider)
    if not llm_cfg:
        return _build_local_analysis(vacancy, resume, mode)

    key, url, model = llm_cfg
    tone_instruction = (
        "Тон: острая, честная, смешная «прожарка» в духе TikTok-разборов, без мата и оскорблений личности, но метко по фактам."
        if mode == "roast"
        else "Тон: строгий, профессиональный, конструктивный аудит от сильного HR-директора и тимлида."
    )

    system_prompt = (
        "Ты — карьерный аналитик RedFlag.io. Твоя задача — одновременно вскрыть красные флаги вакансии компании "
        "и найти слабые места резюме кандидата, а затем переписать резюме под эту вакансию (не выдумывая ложный опыт; "
        "там, где нужны цифры кандидата, ставь плейсхолдер [укажи цифру]). "
        "Пиши строго на грамотном русском языке с корректными пробелами, без иероглифов и посторонних алфавитов "
        "(латиница допускается только для названий технологий, метрик и терминов). "
        "Поле verdict пиши кратко и ёмко (до 130 символов). "
        f"{tone_instruction}\n"
        "Верни СТРОГО валидный JSON без пояснений вне JSON со следующей структурой:\n"
        "{\n"
        '  "match_score": integer (0..100),\n'
        '  "verdict": "короткий яркий вердикт в 1 предложение (до 130 символов)",\n'
        '  "matched_skills": ["навык1", ...],\n'
        '  "missing_skills": ["навык1", ...],\n'
        '  "vacancy_red_flags": [\n'
        '    {"severity": "high|medium|low", "title": "...", "quote": "цитата из вакансии", "explanation": "...", "question": "каверзный вопрос на собес"}\n'
        "  ],\n"
        '  "resume_weaknesses": [\n'
        '    {"severity": "high|medium|low", "title": "...", "detail": "...", "fix": "..."}\n'
        "  ],\n"
        '  "bullet_rewrites": [\n'
        '    {"before": "строка из резюме", "after": "усиленный вариант под вакансию"}\n'
        "  ],\n"
        '  "tailored_summary": "сильное summary под эту вакансию",\n'
        '  "rewritten_resume": "полный готовый шаблон улучшенного резюме с переносами строк",\n'
        '  "cover_letter": "короткое живое сопроводительное сообщение для HR/Telegram"\n'
        "}"
    )

    user_prompt = f"=== ВАКАНСИЯ ===\n{vacancy[:6000]}\n\n=== РЕЗЮМЕ ===\n{resume[:6000]}"

    # Candidate models: on Gemini, automatically try backup Flash models if primary hits transient 503/429
    models_to_try = [model]
    if "generativelanguage.googleapis.com" in url:
        for backup in ("gemini-3-flash-preview", "gemini-3.1-flash-lite"):
            if backup not in models_to_try:
                models_to_try.append(backup)

    used_model = model
    try:
        content = ""
        async with httpx.AsyncClient(timeout=35.0) as client:
            last_error: Exception | None = None
            for candidate_model in models_to_try:
                try:
                    resp = await client.post(
                        url,
                        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                        json={
                            "model": candidate_model,
                            "temperature": 0.4,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                        },
                    )
                    resp.raise_for_status()
                    payload = resp.json()
                    content = payload["choices"][0]["message"]["content"]
                    used_model = candidate_model
                    break
                except (httpx.ConnectError, httpx.TimeoutException, httpx.HTTPStatusError) as exc:
                    last_error = exc
                    if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code not in (429, 500, 502, 503, 504):
                        raise
                    continue
            if not content:
                raise last_error or RuntimeError("Empty LLM response")
            parsed = _extract_json_object(content)

        # Normalize required keys with safe defaults & type guards
        fallback = _build_local_analysis(vacancy, resume, mode)

        raw_score = parsed.get("match_score", fallback["match_score"])
        score_match = re.search(r"\d+", str(raw_score))
        norm_score = int(score_match.group(0)) if score_match else int(fallback["match_score"])

        def _str_list(val: Any, default: list[str]) -> list[str]:
            if isinstance(val, list):
                cleaned = [str(x).strip() for x in val if str(x).strip()]
                return cleaned if cleaned else default
            return default

        def _dict_list(val: Any, required_key: str, default: list[dict[str, str]]) -> list[dict[str, str]]:
            if isinstance(val, list):
                items = [x for x in val if isinstance(x, dict) and str(x.get(required_key, "")).strip()]
                return items if items else default
            return default

        result = {
            "engine": f"llm:{used_model}",
            "mode": mode,
            "match_score": max(0, min(100, norm_score)),
            "verdict": str(parsed.get("verdict") or fallback["verdict"]).strip(),
            "matched_skills": _str_list(parsed.get("matched_skills"), fallback["matched_skills"]),
            "missing_skills": _str_list(parsed.get("missing_skills"), fallback["missing_skills"]),
            "vacancy_red_flags": _dict_list(parsed.get("vacancy_red_flags"), "title", fallback["vacancy_red_flags"]),
            "resume_weaknesses": _dict_list(parsed.get("resume_weaknesses"), "title", fallback["resume_weaknesses"]),
            "bullet_rewrites": _dict_list(parsed.get("bullet_rewrites"), "after", fallback["bullet_rewrites"]),
            "tailored_summary": str(parsed.get("tailored_summary") or fallback["tailored_summary"]).strip(),
            "rewritten_resume": str(parsed.get("rewritten_resume") or fallback["rewritten_resume"]).strip(),
            "cover_letter": str(parsed.get("cover_letter") or fallback["cover_letter"]).strip(),
        }
        return result
    except Exception as exc:
        local = _build_local_analysis(vacancy, resume, mode)
        local["llm_fallback_reason"] = str(exc)[:180]
        return local
