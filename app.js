const state = {
  data: null,
  route: "home",
  noticeFilter: "ALL",
  selectedExamId: "aiapget",
  examSubTab: "syllabus",
  subjectFilter: "ALL",
  searchQuery: "",
  selectedCaseId: "case-1",
  caseAnswers: {},
  streak: 0,
  revealedQb: {},
  activeTest: null,
  testAnswers: {},
  timerId: null,
  secondsLeft: 0
};

async function init() {
  const res = await fetch("data/platform-data.json");
  state.data = await res.json();
  bindEvents();
  renderAll();
}

function bindEvents() {
  document.querySelectorAll("[data-route]").forEach((el) => {
    el.addEventListener("click", () => navigate(el.dataset.route));
  });

  document.getElementById("notice-filters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.noticeFilter = btn.dataset.filter;
    document.querySelectorAll("#notice-filters .chip").forEach((c) => {
      c.classList.toggle("is-active", c.dataset.filter === state.noticeFilter);
    });
    renderNotices();
  });

  document.getElementById("reading-search").addEventListener("input", (e) => {
    state.searchQuery = e.target.value.trim().toLowerCase();
    renderReadingMaterials();
  });

  document.getElementById("close-test-modal").addEventListener("click", closeTestModal);
  document.getElementById("test-modal").addEventListener("click", (e) => {
    if (e.target.id === "test-modal") closeTestModal();
  });
}

function navigate(route) {
  state.route = route;
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-active", v.id === `view-${route}`));
  document.querySelectorAll(".nav-tab").forEach((t) => t.classList.toggle("is-active", t.dataset.route === route));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderAll() {
  renderNotices();
  renderExamTabs();
  renderExamDetail();
  renderSubjectFilters();
  renderReadingMaterials();
  renderCaseList();
  renderCaseWorkspace();
  updateStreakBadge();
}

function updateStreakBadge() {
  document.getElementById("session-score").textContent = `Streak: ${state.streak}`;
}

function renderNotices() {
  const list = document.getElementById("notice-list");
  const items = state.data.notices.filter((n) => state.noticeFilter === "ALL" || n.category === state.noticeFilter);
  list.innerHTML = items.map((n) => `
    <li class="notice-item">
      <div class="notice-top">
        <span class="notice-badge">${n.category} · ${n.tag}</span>
        <span>${n.date}</span>
      </div>
      <strong>${n.title}</strong>
      <p>${n.summary}</p>
    </li>
  `).join("");
}

function renderExamTabs() {
  const wrap = document.getElementById("exam-tabs");
  wrap.innerHTML = state.data.exams.map((ex) => `
    <button class="exam-tab-card ${ex.id === state.selectedExamId ? "is-active" : ""}" data-exam-id="${ex.id}" type="button">
      <strong>${ex.code}</strong>
      <span>${ex.name}</span>
    </button>
  `).join("");

  wrap.querySelectorAll("[data-exam-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedExamId = btn.dataset.examId;
      state.examSubTab = "syllabus";
      renderExamTabs();
      renderExamDetail();
    });
  });
}

function renderExamDetail() {
  const exam = state.data.exams.find((e) => e.id === state.selectedExamId) || state.data.exams[0];
  const panel = document.getElementById("exam-detail");

  panel.innerHTML = `
    <div class="exam-head">
      <p class="eyebrow">${exam.authority}</p>
      <h2>${exam.name}</h2>
      <p class="lead-sm">${exam.overview}</p>
      <div class="exam-meta-bar">
        <span class="meta-tag">Level: ${exam.level}</span>
        <span class="meta-tag">Pattern: ${exam.pattern}</span>
        <span class="meta-tag">Duration: ${exam.duration}</span>
      </div>
    </div>

    <div class="sub-tabs" role="tablist">
      <button class="chip ${state.examSubTab === "syllabus" ? "is-active" : ""}" data-sub="syllabus" type="button">Syllabus</button>
      <button class="chip ${state.examSubTab === "mocks" ? "is-active" : ""}" data-sub="mocks" type="button">Mock Test Series (${exam.mockTests.length})</button>
      <button class="chip ${state.examSubTab === "qbank" ? "is-active" : ""}" data-sub="qbank" type="button">Question Bank (${exam.questionBank.length})</button>
    </div>

    <div id="exam-sub-content"></div>
  `;

  panel.querySelectorAll("[data-sub]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.examSubTab = btn.dataset.sub;
      renderExamDetail();
    });
  });

  renderExamSubContent(exam);
}

function renderExamSubContent(exam) {
  const container = document.getElementById("exam-sub-content");

  if (state.examSubTab === "syllabus") {
    container.innerHTML = `
      <div class="syllabus-grid">
        ${exam.syllabus.map((s) => `
          <div class="syllabus-box">
            <div class="qb-meta"><span>Weightage: ${s.weight}</span></div>
            <h3>${s.subject}</h3>
            <ul>${s.topics.map((t) => `<li>${t}</li>`).join("")}</ul>
          </div>
        `).join("")}
      </div>
    `;
    return;
  }

  if (state.examSubTab === "mocks") {
    container.innerHTML = exam.mockTests.map((m) => `
      <div class="mock-row">
        <div>
          <h3>${m.title}</h3>
          <p class="lead-sm">${m.questions.length} Questions · ${m.durationMinutes} min · +${m.marksPerQuestion} / -${m.negativeMark}</p>
        </div>
        <button class="btn btn-primary" data-start-mock="${m.id}" type="button">Start Mock Test</button>
      </div>
    `).join("");

    container.querySelectorAll("[data-start-mock]").forEach((btn) => {
      btn.addEventListener("click", () => openMockTest(exam, btn.dataset.startMock));
    });
    return;
  }

  container.innerHTML = exam.questionBank.map((q) => {
    const isOpen = Boolean(state.revealedQb[q.id]);
    return `
      <div class="qb-item">
        <div class="qb-meta">
          <span>${q.topic}</span>
          <span>·</span>
          <span>${q.difficulty}</span>
        </div>
        <strong>${q.question}</strong>
        <div class="option-list">
          ${q.options.map((opt, idx) => `
            <div class="meta-tag">${String.fromCharCode(65 + idx)}. ${opt}</div>
          `).join("")}
        </div>
        <div style="margin-top:12px;">
          <button class="btn btn-secondary" data-qb-toggle="${q.id}" type="button">
            ${isOpen ? "Hide Explanation" : "Show Answer & Explanation"}
          </button>
        </div>
        ${isOpen ? `
          <div class="qb-answer">
            <strong>Answer: ${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}</strong> — ${q.explanation}
          </div>
        ` : ""}
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-qb-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.qbToggle;
      state.revealedQb[id] = !state.revealedQb[id];
      renderExamSubContent(exam);
    });
  });
}

function openMockTest(exam, mockId) {
  const mock = exam.mockTests.find((m) => m.id === mockId);
  if (!mock) return;

  state.activeTest = { exam, mock };
  state.testAnswers = {};
  state.secondsLeft = mock.durationMinutes * 60;

  document.getElementById("test-modal-meta").textContent = `${exam.code} · Mock Assessment`;
  document.getElementById("test-modal-title").textContent = mock.title;
  document.getElementById("test-modal").hidden = false;

  clearInterval(state.timerId);
  updateTimerDisplay();
  state.timerId = setInterval(() => {
    state.secondsLeft -= 1;
    updateTimerDisplay();
    if (state.secondsLeft <= 0) {
      clearInterval(state.timerId);
      submitMockTest();
    }
  }, 1000);

  renderMockQuestions();
}

function updateTimerDisplay() {
  const mins = String(Math.floor(state.secondsLeft / 60)).padStart(2, "0");
  const secs = String(state.secondsLeft % 60).padStart(2, "0");
  document.getElementById("test-timer").textContent = `${mins}:${secs}`;
}

function renderMockQuestions() {
  const { mock } = state.activeTest;
  const body = document.getElementById("test-body");

  body.innerHTML = `
    ${mock.questions.map((q, qi) => `
      <div class="step-card">
        <strong>Q${qi + 1}. ${q.q}</strong>
        <div class="option-list">
          ${q.options.map((opt, oi) => `
            <button
              class="option-btn ${state.testAnswers[qi] === oi ? "is-selected" : ""}"
              data-qi="${qi}"
              data-oi="${oi}"
              type="button"
            >${String.fromCharCode(65 + oi)}. ${opt}</button>
          `).join("")}
        </div>
      </div>
    `).join("")}
    <div style="display:flex; gap:10px; justify-content:flex-end;">
      <button class="btn btn-primary" id="submit-mock-btn" type="button">Submit Test</button>
    </div>
  `;

  body.querySelectorAll("[data-qi]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.testAnswers[Number(btn.dataset.qi)] = Number(btn.dataset.oi);
      renderMockQuestions();
    });
  });

  document.getElementById("submit-mock-btn").addEventListener("click", submitMockTest);
}

function submitMockTest() {
  clearInterval(state.timerId);
  const { mock } = state.activeTest;
  let score = 0;
  let correct = 0;
  let wrong = 0;

  const breakdown = mock.questions.map((q, i) => {
    const picked = state.testAnswers[i];
    const isCorrect = picked === q.answer;
    if (picked === undefined) {
      // unanswered
    } else if (isCorrect) {
      correct += 1;
      score += mock.marksPerQuestion;
    } else {
      wrong += 1;
      score -= mock.negativeMark;
    }
    return { q, picked, isCorrect };
  });

  const maxMarks = mock.questions.length * mock.marksPerQuestion;
  document.getElementById("test-body").innerHTML = `
    <div class="result-box">
      <h3>Score: ${score} / ${maxMarks}</h3>
      <p class="lead-sm">Correct: ${correct} · Incorrect: ${wrong} · Unanswered: ${mock.questions.length - correct - wrong}</p>
    </div>
    ${breakdown.map((b, i) => `
      <div class="step-card">
        <strong>Q${i + 1}. ${b.q.q}</strong>
        <p class="lead-sm">Your answer: ${b.picked === undefined ? "Unanswered" : b.q.options[b.picked]} · Correct: ${b.q.options[b.q.answer]}</p>
        <div class="feedback-ok">${b.q.explanation}</div>
      </div>
    `).join("")}
  `;
}

function closeTestModal() {
  clearInterval(state.timerId);
  document.getElementById("test-modal").hidden = true;
}

function renderSubjectFilters() {
  const subjects = ["ALL", ...new Set(state.data.readingMaterials.map((r) => r.subject))];
  const wrap = document.getElementById("subject-filters");
  wrap.innerHTML = subjects.map((s) => `
    <button class="chip ${s === state.subjectFilter ? "is-active" : ""}" data-subj="${s}" type="button">
      ${s === "ALL" ? "All Subjects" : s}
    </button>
  `).join("");

  wrap.querySelectorAll("[data-subj]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.subjectFilter = btn.dataset.subj;
      renderSubjectFilters();
      renderReadingMaterials();
    });
  });
}

function renderReadingMaterials() {
  const grid = document.getElementById("reading-grid");
  const filtered = state.data.readingMaterials.filter((r) => {
    const matchSub = state.subjectFilter === "ALL" || r.subject === state.subjectFilter;
    const hay = `${r.subject} ${r.title} ${r.summary} ${r.keyPoints.join(" ")}`.toLowerCase();
    const matchQ = !state.searchQuery || hay.includes(state.searchQuery);
    return matchSub && matchQ;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="card"><p>No matching reading notes found. Try clearing the search filter.</p></div>`;
    return;
  }

  grid.innerHTML = filtered.map((r) => `
    <article class="reading-card">
      <div class="meta-line">${r.subject} · ${r.readTime}</div>
      <h3>${r.title}</h3>
      <p>${r.summary}</p>
      <ul>${r.keyPoints.map((kp) => `<li>${kp}</li>`).join("")}</ul>
    </article>
  `).join("");
}

function renderCaseList() {
  const wrap = document.getElementById("case-list");
  wrap.innerHTML = state.data.cases.map((c) => `
    <button class="case-btn ${c.id === state.selectedCaseId ? "is-active" : ""}" data-case-id="${c.id}" type="button">
      <small>${c.code} · ${c.difficulty}</small>
      <strong>${c.title}</strong>
    </button>
  `).join("");

  wrap.querySelectorAll("[data-case-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedCaseId = btn.dataset.caseId;
      renderCaseList();
      renderCaseWorkspace();
    });
  });
}

function renderCaseWorkspace() {
  const c = state.data.cases.find((x) => x.id === state.selectedCaseId) || state.data.cases[0];
  const wrap = document.getElementById("case-workspace");
  const caseAns = state.caseAnswers[c.id] || {};

  wrap.innerHTML = `
    <p class="eyebrow">${c.code} · ${c.setting}</p>
    <h2>${c.title}</h2>
    <p class="lead-sm">${c.vignette}</p>
    <div class="vitals-bar">${c.vitals}</div>

    ${c.steps.map((st, idx) => {
      const chosen = caseAns[idx];
      const isAnswered = chosen !== undefined;
      const isRight = chosen === st.correct;
      return `
        <div class="step-card">
          <strong>${st.prompt}</strong>
          <div class="option-list">
            ${st.options.map((opt, oi) => `
              <button
                class="option-btn ${chosen === oi ? "is-selected" : ""}"
                data-step="${idx}"
                data-opt="${oi}"
                type="button"
              >${opt}</button>
            `).join("")}
          </div>
          ${isAnswered ? `
            <div class="${isRight ? "feedback-ok" : "feedback-err"}">
              ${isRight ? "Accurate reasoning: " : "Re-evaluate: "}${st.feedback}
            </div>
          ` : ""}
        </div>
      `;
    }).join("")}
  `;

  wrap.querySelectorAll("[data-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const stepIdx = Number(btn.dataset.step);
      const optIdx = Number(btn.dataset.opt);
      const prev = state.caseAnswers[c.id]?.[stepIdx];
      state.caseAnswers[c.id] = { ...(state.caseAnswers[c.id] || {}), [stepIdx]: optIdx };

      if (optIdx === c.steps[stepIdx].correct && prev !== optIdx) {
        state.streak += 1;
        updateStreakBadge();
      }
      renderCaseWorkspace();
    });
  });
}

init();
