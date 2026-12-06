(() => {
  const STORAGE_KEY = "lsd700_quiz_state_v1";

  let allQuestions = [];
  let chapters = [];
  let filteredList = [];
  let currentIndex = 0;

  let state = {
    answers: {},      // { [questionId]: selectedOptionIndex }
    flagged: {},      // { [questionId]: true }
    chapter: "all",
    filter: "all",    // all | unanswered | wrong | correct | flagged
    shuffle: false,
    studyMode: false,
    search: "",
    view: "practice", // practice | review
    theme: "light"
  };

  // DOM refs
  const els = {
    searchInput: document.getElementById("searchInput"),
    chapterSelect: document.getElementById("chapterSelect"),
    segBtns: Array.from(document.querySelectorAll(".seg-btn")),
    shuffleToggle: document.getElementById("shuffleToggle"),
    studyModeToggle: document.getElementById("studyModeToggle"),
    viewModeBtn: document.getElementById("viewModeBtn"),
    themeBtn: document.getElementById("themeBtn"),

    practiceView: document.getElementById("practiceView"),
    emptyState: document.getElementById("emptyState"),
    clearFiltersBtn: document.getElementById("clearFiltersBtn"),
    questionCard: document.getElementById("questionCard"),
    chapterBadge: document.getElementById("chapterBadge"),
    qCounter: document.getElementById("qCounter"),
    retryOneBtn: document.getElementById("retryOneBtn"),
    flagBtn: document.getElementById("flagBtn"),
    questionText: document.getElementById("questionText"),
    optionsList: document.getElementById("optionsList"),
    feedbackBanner: document.getElementById("feedbackBanner"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),

    reviewView: document.getElementById("reviewView"),
    reviewTitle: document.getElementById("reviewTitle"),
    reviewSubtitle: document.getElementById("reviewSubtitle"),
    reviewList: document.getElementById("reviewList"),
    backToPracticeBtn: document.getElementById("backToPracticeBtn"),

    statCorrect: document.getElementById("statCorrect"),
    statWrong: document.getElementById("statWrong"),
    statRemaining: document.getElementById("statRemaining"),
    statAccuracy: document.getElementById("statAccuracy"),
    progressCorrect: document.getElementById("progressCorrect"),
    progressWrong: document.getElementById("progressWrong"),
    retryWrongBtn: document.getElementById("retryWrongBtn"),
    resetAllBtn: document.getElementById("resetAllBtn"),

    navCount: document.getElementById("navCount"),
    jumpInput: document.getElementById("jumpInput"),
    questionGrid: document.getElementById("questionGrid")
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (saved && typeof saved === "object") {
        state.answers = saved.answers || {};
        state.flagged = saved.flagged || {};
        state.theme = saved.theme || "light";
      }
    } catch {
      // ignore corrupted storage
    }
    applyTheme();
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          answers: state.answers,
          flagged: state.flagged,
          theme: state.theme
        })
      );
    } catch {
      // ignore quota errors
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    els.themeBtn.textContent = state.theme === "dark" ? "☀️" : "🌙";
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function normalizeText(str) {
    return str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function rebuildFilter(preserveQuestionId = null) {
    const qNorm = normalizeText(state.search.trim());

    let list = allQuestions.filter((q) => {
      if (state.chapter !== "all" && String(q.chapterId) !== state.chapter) {
        return false;
      }

      const userAns = state.answers[q.id];
      const isAnswered = userAns !== undefined;
      const isCorrect = isAnswered && userAns === q.answerIndex;
      const isWrong = isAnswered && userAns !== q.answerIndex;
      const isFlagged = Boolean(state.flagged[q.id]);

      if (state.filter === "unanswered" && isAnswered) return false;
      if (state.filter === "wrong" && !isWrong) return false;
      if (state.filter === "correct" && !isCorrect) return false;
      if (state.filter === "flagged" && !isFlagged) return false;

      if (qNorm) {
        const hay = normalizeText(
          `câu ${q.qNum} #${q.id} ${q.question} ${q.options.map((o) => o.text).join(" ")}`
        );
        if (!hay.includes(qNorm)) return false;
      }

      return true;
    });

    if (state.shuffle) {
      list = shuffleArray(list);
    }

    filteredList = list;

    if (preserveQuestionId !== null) {
      const idx = filteredList.findIndex((q) => q.id === preserveQuestionId);
      currentIndex = idx >= 0 ? idx : 0;
    } else if (currentIndex >= filteredList.length) {
      currentIndex = 0;
    }

    renderAll();
  }

  function updateStats() {
    let correct = 0;
    let wrong = 0;
    const total = allQuestions.length;

    for (const q of allQuestions) {
      const ans = state.answers[q.id];
      if (ans !== undefined) {
        if (ans === q.answerIndex) correct++;
        else wrong++;
      }
    }

    const answered = correct + wrong;
    const remaining = total - answered;
    const acc = answered > 0 ? Math.round((correct / answered) * 100) : 0;

    els.statCorrect.textContent = correct;
    els.statWrong.textContent = wrong;
    els.statRemaining.textContent = remaining;
    els.statAccuracy.textContent = `${acc}%`;

    els.progressCorrect.style.width = `${(correct / total) * 100}%`;
    els.progressWrong.style.width = `${(wrong / total) * 100}%`;
    els.retryWrongBtn.disabled = wrong === 0;
  }

  function renderGrid() {
    els.navCount.textContent = filteredList.length;
    const frag = document.createDocumentFragment();

    filteredList.forEach((q, idx) => {
      const btn = document.createElement("button");
      btn.className = "q-pill";
      btn.textContent = q.id;
      btn.title = `Câu ${q.qNum} (Chương ${q.chapterId} • #${q.id})`;

      if (idx === currentIndex && state.view === "practice") {
        btn.classList.add("current");
      }

      const ans = state.answers[q.id];
      if (ans !== undefined) {
        btn.classList.add(ans === q.answerIndex ? "correct" : "wrong");
      }

      if (state.flagged[q.id]) {
        btn.classList.add("flagged");
      }

      btn.addEventListener("click", () => {
        currentIndex = idx;
        if (state.view !== "practice") {
          setView("practice");
        } else {
          renderQuestion();
          renderGrid();
        }
      });

      frag.appendChild(btn);
    });

    els.questionGrid.innerHTML = "";
    els.questionGrid.appendChild(frag);
  }

  function renderQuestion() {
    if (filteredList.length === 0) {
      els.questionCard.classList.add("hidden");
      els.emptyState.classList.remove("hidden");
      return;
    }

    els.emptyState.classList.add("hidden");
    els.questionCard.classList.remove("hidden");

    const q = filteredList[currentIndex];
    const userAns = state.answers[q.id];
    const isAnswered = userAns !== undefined;
    const revealAnswer = isAnswered || state.studyMode;
    const isFlagged = Boolean(state.flagged[q.id]);

    els.chapterBadge.textContent = `Chương ${q.chapterId}`;
    els.qCounter.textContent = `Câu ${q.qNum} • #${q.id} (${currentIndex + 1}/${filteredList.length})`;
    els.questionText.textContent = `Câu ${q.qNum}: ${q.question}`;

    els.flagBtn.textContent = isFlagged ? "★ Đã đánh dấu" : "☆ Đánh dấu";
    els.flagBtn.classList.toggle("btn-flagged", isFlagged);
    els.retryOneBtn.classList.toggle("hidden", !isAnswered);

    els.optionsList.innerHTML = "";
    const letters = ["A", "B", "C", "D"];

    q.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.type = "button";
      btn.disabled = isAnswered;

      const letterSpan = document.createElement("span");
      letterSpan.className = "option-letter";
      letterSpan.textContent = letters[idx] || opt.label;

      const textSpan = document.createElement("span");
      textSpan.textContent = opt.text;

      btn.appendChild(letterSpan);
      btn.appendChild(textSpan);

      if (revealAnswer) {
        if (idx === q.answerIndex) {
          btn.classList.add("is-correct");
          const status = document.createElement("span");
          status.className = "option-status";
          status.textContent = "✓ Đáp án đúng";
          btn.appendChild(status);
        } else if (isAnswered && idx === userAns) {
          btn.classList.add("is-wrong");
          const status = document.createElement("span");
          status.className = "option-status";
          status.textContent = "✕ Bạn chọn";
          btn.appendChild(status);
        }
      }

      if (!isAnswered) {
        btn.addEventListener("click", () => selectAnswer(q, idx));
      }

      els.optionsList.appendChild(btn);
    });

    // Feedback banner
    if (isAnswered) {
      const correctOpt = q.options[q.answerIndex];
      const correctLetter = letters[q.answerIndex] || correctOpt.label;
      els.feedbackBanner.classList.remove("hidden", "ok", "err");

      if (userAns === q.answerIndex) {
        els.feedbackBanner.classList.add("ok");
        els.feedbackBanner.innerHTML = `<strong>Chính xác!</strong> Đáp án đúng là <strong>${correctLetter}</strong>.`;
      } else {
        els.feedbackBanner.classList.add("err");
        els.feedbackBanner.innerHTML =
          `<div><strong>Chưa đúng!</strong> Bạn đã chọn <strong>${letters[userAns]}</strong>.</div>` +
          `<div class="correct-reveal">Đáp án đúng là: <strong>${correctLetter}. ${escapeHtml(correctOpt.text)}</strong></div>`;
      }
    } else if (state.studyMode) {
      const correctOpt = q.options[q.answerIndex];
      const correctLetter = letters[q.answerIndex] || correctOpt.label;
      els.feedbackBanner.classList.remove("hidden", "err");
      els.feedbackBanner.classList.add("ok");
      els.feedbackBanner.innerHTML =
        `<div class="correct-reveal">Chế độ ôn tập — Đáp án đúng: <strong>${correctLetter}. ${escapeHtml(correctOpt.text)}</strong></div>`;
    } else {
      els.feedbackBanner.classList.add("hidden");
    }

    els.prevBtn.disabled = currentIndex === 0;
    els.nextBtn.disabled = currentIndex >= filteredList.length - 1;
  }

  function renderReviewList() {
    els.reviewTitle.textContent = `Danh sách ôn tập (${filteredList.length} câu)`;
    els.reviewList.innerHTML = "";

    if (filteredList.length === 0) {
      els.reviewList.innerHTML = `<div class="card empty-state"><p>Không có câu hỏi nào trong bộ lọc hiện tại.</p></div>`;
      return;
    }

    const letters = ["A", "B", "C", "D"];
    const frag = document.createDocumentFragment();

    // Render up to all filtered items efficiently
    filteredList.forEach((q, idx) => {
      const userAns = state.answers[q.id];
      const isAnswered = userAns !== undefined;
      const isFlagged = Boolean(state.flagged[q.id]);

      const card = document.createElement("article");
      card.className = "card review-item";

      const head = document.createElement("div");
      head.className = "review-item-head";

      const left = document.createElement("div");
      left.style.display = "flex";
      left.style.gap = "8px";
      left.style.alignItems = "center";

      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = `Chương ${q.chapterId} • #${q.id}`;
      left.appendChild(badge);

      if (isAnswered) {
        const st = document.createElement("span");
        st.style.fontSize = "0.8rem";
        st.style.fontWeight = "600";
        if (userAns === q.answerIndex) {
          st.className = "text-green";
          st.textContent = "✓ Làm đúng";
        } else {
          st.className = "text-red";
          st.textContent = "✕ Làm sai";
        }
        left.appendChild(st);
      }

      const jumpBtn = document.createElement("button");
      jumpBtn.className = "btn btn-ghost btn-sm";
      jumpBtn.textContent = isFlagged ? "★ Mở câu này" : "Mở câu này";
      jumpBtn.addEventListener("click", () => {
        currentIndex = idx;
        setView("practice");
      });

      head.appendChild(left);
      head.appendChild(jumpBtn);

      const qTitle = document.createElement("p");
      qTitle.className = "review-q";
      qTitle.textContent = `Câu ${q.qNum}: ${q.question}`;

      const ul = document.createElement("ul");
      ul.className = "review-opts";

      q.options.forEach((opt, oIdx) => {
        const li = document.createElement("li");
        li.textContent = `${letters[oIdx] || opt.label}. ${opt.text}`;
        if (oIdx === q.answerIndex) {
          li.classList.add("rev-correct");
        } else if (isAnswered && oIdx === userAns) {
          li.classList.add("rev-wrong");
        }
        ul.appendChild(li);
      });

      card.appendChild(head);
      card.appendChild(qTitle);
      card.appendChild(ul);
      frag.appendChild(card);
    });

    els.reviewList.appendChild(frag);
  }

  function renderAll() {
    updateStats();
    renderGrid();
    if (state.view === "practice") {
      els.practiceView.classList.remove("hidden");
      els.reviewView.classList.add("hidden");
      els.viewModeBtn.textContent = "Danh sách ôn tập";
      renderQuestion();
    } else {
      els.practiceView.classList.add("hidden");
      els.reviewView.classList.remove("hidden");
      els.viewModeBtn.textContent = "Chế độ làm bài";
      renderReviewList();
    }
  }

  function setView(view) {
    state.view = view;
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function selectAnswer(q, idx) {
    state.answers[q.id] = idx;
    saveState();
    updateStats();
    renderQuestion();
    renderGrid();
  }

  function toggleFlagCurrent() {
    if (filteredList.length === 0) return;
    const q = filteredList[currentIndex];
    if (state.flagged[q.id]) {
      delete state.flagged[q.id];
    } else {
      state.flagged[q.id] = true;
    }
    saveState();
    renderQuestion();
    renderGrid();
  }

  function escapeHtml(s) {
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Event wiring
  els.chapterSelect.addEventListener("change", () => {
    state.chapter = els.chapterSelect.value;
    currentIndex = 0;
    rebuildFilter();
  });

  els.segBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      els.segBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.filter = btn.dataset.filter;
      currentIndex = 0;
      rebuildFilter();
    });
  });

  els.shuffleToggle.addEventListener("change", () => {
    state.shuffle = els.shuffleToggle.checked;
    currentIndex = 0;
    rebuildFilter();
  });

  els.studyModeToggle.addEventListener("change", () => {
    state.studyMode = els.studyModeToggle.checked;
    renderQuestion();
  });

  let searchTimer = null;
  els.searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = els.searchInput.value;
      currentIndex = 0;
      rebuildFilter();
    }, 180);
  });

  els.viewModeBtn.addEventListener("click", () => {
    setView(state.view === "practice" ? "review" : "practice");
  });

  els.backToPracticeBtn.addEventListener("click", () => setView("practice"));

  els.themeBtn.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    saveState();
  });

  els.prevBtn.addEventListener("click", () => {
    if (currentIndex > 0) {
      currentIndex--;
      renderQuestion();
      renderGrid();
    }
  });

  els.nextBtn.addEventListener("click", () => {
    if (currentIndex < filteredList.length - 1) {
      currentIndex++;
      renderQuestion();
      renderGrid();
    }
  });

  els.flagBtn.addEventListener("click", toggleFlagCurrent);

  els.retryOneBtn.addEventListener("click", () => {
    if (filteredList.length === 0) return;
    const q = filteredList[currentIndex];
    delete state.answers[q.id];
    saveState();
    updateStats();
    renderQuestion();
    renderGrid();
  });

  els.retryWrongBtn.addEventListener("click", () => {
    const wrongIds = allQuestions
      .filter((q) => state.answers[q.id] !== undefined && state.answers[q.id] !== q.answerIndex)
      .map((q) => q.id);

    if (wrongIds.length === 0) return;

    // Flag all wrong ones so the user can retry them cleanly even after clearing their wrong attempt
    wrongIds.forEach((id) => {
      state.flagged[id] = true;
      delete state.answers[id];
    });
    saveState();

    // Switch filter to "flagged" so they immediately practice the previously-wrong questions
    state.filter = "flagged";
    els.segBtns.forEach((b) => b.classList.toggle("active", b.dataset.filter === "flagged"));
    currentIndex = 0;
    state.view = "practice";
    rebuildFilter();
  });

  els.resetAllBtn.addEventListener("click", () => {
    if (!confirm("Xóa toàn bộ tiến độ làm bài và câu đã đánh dấu?")) return;
    state.answers = {};
    state.flagged = {};
    saveState();
    currentIndex = 0;
    rebuildFilter();
  });

  els.clearFiltersBtn.addEventListener("click", () => {
    state.chapter = "all";
    state.filter = "all";
    state.search = "";
    els.chapterSelect.value = "all";
    els.searchInput.value = "";
    els.segBtns.forEach((b) => b.classList.toggle("active", b.dataset.filter === "all"));
    currentIndex = 0;
    rebuildFilter();
  });

  els.jumpInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const val = parseInt(els.jumpInput.value, 10);
    if (isNaN(val)) return;
    const idx = filteredList.findIndex((q) => q.id === val || q.qNum === val);
    if (idx >= 0) {
      currentIndex = idx;
      if (state.view !== "practice") setView("practice");
      else {
        renderQuestion();
        renderGrid();
      }
      els.jumpInput.value = "";
    }
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (
      document.activeElement &&
      ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)
    ) {
      return;
    }
    if (state.view !== "practice" || filteredList.length === 0) return;

    const key = e.key.toLowerCase();
    const q = filteredList[currentIndex];
    const isAnswered = state.answers[q.id] !== undefined;

    if (!isAnswered) {
      const map = { a: 0, b: 1, c: 2, d: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
      if (key in map && map[key] < q.options.length) {
        selectAnswer(q, map[key]);
        return;
      }
    }

    if (e.key === "ArrowRight" || (e.key === "Enter" && isAnswered)) {
      if (currentIndex < filteredList.length - 1) {
        currentIndex++;
        renderQuestion();
        renderGrid();
      }
    } else if (e.key === "ArrowLeft") {
      if (currentIndex > 0) {
        currentIndex--;
        renderQuestion();
        renderGrid();
      }
    } else if (key === "f") {
      toggleFlagCurrent();
    }
  });

  // Init
  loadState();
  fetch("./questions.json")
    .then((r) => r.json())
    .then((data) => {
      chapters = data.chapters || [];
      allQuestions = data.questions || [];
      rebuildFilter();
    })
    .catch((err) => {
      els.questionText.textContent = "Không tải được dữ liệu câu hỏi: " + err.message;
    });
})();
