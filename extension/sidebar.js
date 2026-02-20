const BACKEND_WS_URL = "ws://localhost:8000/ws/interview";
const BACKEND_HTTP_URL = "http://localhost:8000/api/v1";

let ws = null;
let jwt = null;
let detectedInterviewId = null;
let questionsData = {}; // skill -> { basic: [], medium: [], hard: [] }

// --- DOM elements ---
const connectScreen = document.getElementById("connect-screen");
const analysisScreen = document.getElementById("analysis-screen");
const reviewScreen = document.getElementById("review-screen");
const authStatus = document.getElementById("auth-status");
const connectForm = document.getElementById("connect-form");
const detectStatus = document.getElementById("detect-status");
const connectBtn = document.getElementById("connect-btn");
const connectError = document.getElementById("connect-error");
const jdTitle = document.getElementById("jd-title");
const endInterviewBtn = document.getElementById("end-interview-btn");

// --- Auth ---
async function checkAuth(retries = 3) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "GET_TOKEN" }, async (response) => {
      if (response && response.token) {
        jwt = response.token;
        try {
          const meRes = await fetch(`${BACKEND_HTTP_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${jwt}` }
          });
          if (!meRes.ok) {
            authStatus.innerHTML =
              '<p class="text-red-500 text-xs">Token invalid or expired. Log in as an Employee on InterviewEasy, reload that tab, then reopen this panel.</p>';
            resolve(false);
            return;
          }
          const me = await meRes.json();
          if (me.role !== "EMPLOYEE") {
            authStatus.innerHTML =
              `<p class="text-red-500 text-xs">Logged in as ${me.role}. Please log in as an Employee on InterviewEasy, reload that tab, then reopen this panel.</p>`;
            resolve(false);
            return;
          }
          authStatus.innerHTML = `<p class="text-green-600 text-xs">Authenticated as ${me.name || me.email}</p>`;
          connectForm.classList.remove("hidden");
          resolve(true);
        } catch (e) {
          authStatus.innerHTML =
            '<p class="text-red-500 text-xs">Could not reach backend. Is it running?</p>';
          resolve(false);
        }
      } else if (retries > 0) {
        authStatus.innerHTML = '<p class="text-gray-500 text-xs">Looking for auth token... (' + retries + ')</p>';
        setTimeout(() => checkAuth(retries - 1).then(resolve), 2000);
      } else {
        authStatus.innerHTML =
          '<p class="text-red-500 text-xs">Not logged in. Open InterviewEasy first and log in as an Employee, then reopen this panel.</p>';
        resolve(false);
      }
    });
  });
}

// --- Auto-detect interview from current Meet URL ---
async function detectInterview() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const tab = tabs[0];
      const isOnMeet = tab && tab.url && (
        tab.url.includes("meet.google.com") || tab.url.includes("meet.jit.si")
      );
      if (!isOnMeet) {
        detectStatus.textContent = "Not on a supported meeting page (Google Meet or Jitsi).";
        resolve(null);
        return;
      }

      // Normalise the URL (strip trailing slashes/params for matching)
      const meetUrl = tab.url.split("?")[0].replace(/\/$/, "");

      detectStatus.textContent = "Looking up interview...";
      try {
        const res = await fetch(
          `${BACKEND_HTTP_URL}/interviews/by-meeting-link?url=${encodeURIComponent(meetUrl)}`,
          { headers: { Authorization: `Bearer ${jwt}` } }
        );
        if (res.ok) {
          const interview = await res.json();
          detectedInterviewId = interview.id;
          detectStatus.innerHTML =
            `<span style="color:#16a34a">Interview detected: <strong>${interview.id.slice(0, 8)}…</strong></span>`;
          connectBtn.disabled = false;
          resolve(interview.id);
        } else if (res.status === 401 || res.status === 403) {
          detectStatus.innerHTML =
            '<span style="color:#dc2626">Not authenticated. Open InterviewEasy, log in as Employee, reload the tab, then reopen this panel.</span>';
          resolve(null);
        } else {
          detectStatus.innerHTML =
            '<span style="color:#dc2626">No interview found for this Meet link. Ask HR to add the meeting link when scheduling.</span>';
          resolve(null);
        }
      } catch (e) {
        detectStatus.innerHTML = '<span style="color:#dc2626">Could not reach backend. Is it running?</span>';
        resolve(null);
      }
    });
  });
}

// --- Tab switching ---
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove("hidden");
  });
});

// --- Rendering ---
function renderSkills(skills) {
  const section = document.getElementById("skills-section");
  const list = document.getElementById("skills-list");
  if (!skills || !skills.length) return;
  list.innerHTML = skills
    .map((s) => `<span class="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">${s}</span>`)
    .join("");
  section.classList.remove("hidden");
}

function renderCriteria(criteria) {
  const container = document.getElementById("criteria-cards");
  if (!criteria || !criteria.length) return;
  const placeholder = document.getElementById("criteria-placeholder");
  if (placeholder) placeholder.remove();
  container.innerHTML = criteria
    .map(
      (c) => `
    <div class="bg-white rounded border border-gray-200 p-2">
      <div class="flex items-center justify-between mb-1">
        <div class="flex items-center gap-1.5">
          <span class="criteria-status ${c.status}"></span>
          <span class="font-medium text-xs">${c.criteria_name}</span>
        </div>
        <span class="text-xs font-bold ${c.score > 0 ? "text-blue-600" : "text-gray-400"}">${c.score}/10</span>
      </div>
      ${c.evidence ? `<p class="text-xs text-gray-500 ml-3">${c.evidence}</p>` : ""}
    </div>`
    )
    .join("");
}

function renderProfile(strengths, weaknesses) {
  const sList = document.getElementById("strengths-list");
  const wList = document.getElementById("weaknesses-list");

  if (strengths && strengths.length) {
    sList.innerHTML = strengths
      .map(
        (s) => `
      <div class="bg-green-50 rounded p-2">
        <div class="flex items-center gap-1.5">
          <span class="source-tag ${s.source}">${s.source}</span>
          <span class="text-xs font-medium">${s.insight}</span>
        </div>
        ${s.detail ? `<p class="text-xs text-gray-500 mt-0.5 ml-1">${s.detail}</p>` : ""}
      </div>`
      )
      .join("");
  }

  if (weaknesses && weaknesses.length) {
    wList.innerHTML = weaknesses
      .map(
        (w) => `
      <div class="bg-red-50 rounded p-2">
        <div class="flex items-center gap-1.5">
          <span class="source-tag ${w.source}">${w.source}</span>
          <span class="text-xs font-medium">${w.insight}</span>
        </div>
        ${w.detail ? `<p class="text-xs text-gray-500 mt-0.5 ml-1">${w.detail}</p>` : ""}
      </div>`
      )
      .join("");
  }
}

function skillCardHtml(s) {
  const levels = [
    { key: "basic", label: "Basic", color: "green" },
    { key: "medium", label: "Medium", color: "yellow" },
    { key: "hard", label: "Hard", color: "red" },
  ];
  const levelsHtml = levels
    .filter((l) => s[l.key] && s[l.key].length)
    .map(
      (l) => `
      <div class="mb-2">
        <span class="text-xs font-semibold text-${l.color}-600 uppercase">${l.label}</span>
        <ul class="mt-1 space-y-1">
          ${s[l.key]
            .map(
              (q, i) => `
            <li class="flex items-start gap-1 text-xs text-gray-700 pl-2 border-l-2 border-${l.color}-300"
                data-skill="${s.skill}" data-difficulty="${l.key}" data-index="${i}">
              <span class="flex-1">${q}</span>
              <button class="regen-q-btn flex-shrink-0 text-gray-300 hover:text-blue-500 ml-1" title="Replace this question"
                data-skill="${s.skill}" data-difficulty="${l.key}" data-index="${i}" data-question="${q.replace(/"/g, '&quot;')}">↻</button>
            </li>`
            )
            .join("")}
        </ul>
      </div>`
    )
    .join("");

  return `
    <div class="bg-white rounded-lg border border-gray-200 overflow-hidden" id="skill-card-${s.skill.replace(/\s+/g, '-')}">
      <div class="bg-blue-50 px-3 py-1.5 border-b border-gray-200 flex items-center justify-between">
        <span class="text-xs font-bold text-blue-700">${s.skill}</span>
        <button class="regen-skill-btn text-blue-400 hover:text-blue-600 text-sm" title="Regenerate all questions for this skill"
          data-skill="${s.skill}">↻</button>
      </div>
      <div class="p-2 space-y-1" id="skill-body-${s.skill.replace(/\s+/g, '-')}">
        ${levelsHtml}
      </div>
    </div>`;
}

function renderQuestions(data) {
  const placeholder = document.getElementById("questions-placeholder");
  if (placeholder) placeholder.remove();

  const container = document.getElementById("questions-list");
  const skills = data.skills || [];
  if (!skills.length) {
    container.innerHTML = '<p class="text-gray-400 text-xs">No questions generated.</p>';
    return;
  }

  skills.forEach((s) => { questionsData[s.skill] = s; });
  container.innerHTML = skills.map(skillCardHtml).join("");
  attachQuestionButtons(container);
}

function attachQuestionButtons(container) {
  container.querySelectorAll(".regen-skill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const skill = btn.dataset.skill;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      btn.textContent = "…";
      btn.disabled = true;
      ws.send(JSON.stringify({ type: "regenerate_skill", skill }));
    });
  });

  container.querySelectorAll(".regen-q-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const { skill, difficulty, index, question } = btn.dataset;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      btn.textContent = "…";
      btn.disabled = true;
      ws.send(JSON.stringify({
        type: "regenerate_question",
        skill,
        difficulty,
        index: parseInt(index),
        current_question: question,
      }));
    });
  });
}

function renderAnswers(evaluations) {
  const container = document.getElementById("tab-answers");
  if (!evaluations || !evaluations.length) return;
  container.innerHTML = evaluations
    .map(
      (e) => `
    <div class="bg-white rounded border border-gray-200 p-2">
      <div class="flex items-center justify-between mb-1">
        <p class="text-xs font-medium">${e.question}</p>
        <span class="accuracy-badge ${e.accuracy}">${e.accuracy}</span>
      </div>
      <p class="text-xs text-gray-600">${e.answer_summary}</p>
      <p class="text-xs text-gray-400 mt-0.5">${e.reasoning}</p>
    </div>`
    )
    .join("");
}

function renderReview(review) {
  const summary = document.getElementById("review-summary");
  const recColor = {
    HIRE: "text-green-700 bg-green-100",
    MAYBE: "text-yellow-700 bg-yellow-100",
    REJECT: "text-red-700 bg-red-100",
  };
  summary.innerHTML = `
    <div class="flex items-center gap-2 mb-3">
      <span class="text-xs font-semibold">Recommendation:</span>
      <span class="text-xs font-bold px-2 py-0.5 rounded-full ${recColor[review.recommendation] || ""}">${review.recommendation}</span>
    </div>
    <p class="text-xs text-gray-700 mb-3">${review.summary}</p>
    <div class="space-y-1">
      ${(review.scores || [])
        .map(
          (s) => `
        <div class="flex justify-between text-xs bg-gray-50 rounded p-1.5">
          <span>${s.criteria_name}</span>
          <span class="font-bold">${s.score}</span>
        </div>`
        )
        .join("")}
    </div>
  `;
}

// --- WebSocket ---
function connectWS(interviewId) {
  ws = new WebSocket(`${BACKEND_WS_URL}/${interviewId}?token=${jwt}`);

  ws.onopen = () => {
    connectScreen.classList.add("hidden");
    analysisScreen.classList.remove("hidden");
    // Tell content script to start capturing
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: "START_CAPTURE" });
      }
    });
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);

    if (msg.type === "connected") {
      jdTitle.textContent = msg.data.jd_title;
      renderSkills(msg.data.skills_required || []);
      renderCriteria(
        msg.data.criteria.map((name) => ({
          criteria_name: name,
          status: "uncovered",
          evidence: "",
          score: 0,
        }))
      );
    }

    if (msg.type === "questions") {
      renderQuestions(msg.data);
    }

    if (msg.type === "skill_questions_updated") {
      const skill = msg.skill;
      questionsData[skill] = { skill, ...msg.data };
      const cardId = `skill-card-${skill.replace(/\s+/g, '-')}`;
      const card = document.getElementById(cardId);
      if (card) {
        const newCard = document.createElement("div");
        newCard.innerHTML = skillCardHtml(questionsData[skill]);
        const newCardEl = newCard.firstElementChild;
        card.replaceWith(newCardEl);
        attachQuestionButtons(newCardEl);
      }
    }

    if (msg.type === "question_updated") {
      const { skill, difficulty, index, question } = msg;
      if (questionsData[skill]) {
        questionsData[skill][difficulty][index] = question;
      }
      const bodyId = `skill-body-${skill.replace(/\s+/g, '-')}`;
      const body = document.getElementById(bodyId);
      if (body) {
        const li = body.querySelector(
          `li[data-skill="${skill}"][data-difficulty="${difficulty}"][data-index="${index}"]`
        );
        if (li) {
          li.querySelector("span.flex-1").textContent = question;
          const btn = li.querySelector(".regen-q-btn");
          if (btn) {
            btn.dataset.question = question;
            btn.textContent = "↻";
            btn.disabled = false;
          }
        }
      }
    }

    if (msg.type === "analysis_update") {
      renderCriteria(msg.data.criteria_tracker);
      renderProfile(msg.data.strengths, msg.data.weaknesses);
      renderAnswers(msg.data.answer_evaluations);
    }

    if (msg.type === "final_review") {
      analysisScreen.classList.add("hidden");
      reviewScreen.classList.remove("hidden");
      renderReview(msg.data);
    }
  };

  ws.onerror = () => {
    connectError.textContent = "WebSocket connection failed. Check backend is running.";
    connectError.classList.remove("hidden");
  };

  ws.onclose = (event) => {
    document.getElementById("connection-badge").textContent = "Disconnected";
    document.getElementById("connection-badge").className =
      "text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700";
    if (event.code === 4003) {
      connectError.textContent = "Access denied: log in as Employee on InterviewEasy, reload that tab, then reopen this panel.";
      connectError.classList.remove("hidden");
    } else if (event.code === 4004) {
      connectError.textContent = "This interview is not assigned to you.";
      connectError.classList.remove("hidden");
    }
  };
}

// --- Caption relay ---
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CAPTION_CHUNK" && ws && ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        type: "transcript_chunk",
        speaker: message.speaker,
        text: message.text,
        timestamp: message.timestamp,
      })
    );
  }
});

// --- Event listeners ---
connectBtn.addEventListener("click", () => {
  if (!detectedInterviewId) {
    connectError.textContent = "No interview detected for this Meet URL.";
    connectError.classList.remove("hidden");
    return;
  }
  connectError.classList.add("hidden");
  connectBtn.disabled = true;
  connectBtn.textContent = "Connecting...";
  connectWS(detectedInterviewId);
});

endInterviewBtn.addEventListener("click", () => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "end_interview" }));
    endInterviewBtn.disabled = true;
    endInterviewBtn.textContent = "Generating review...";
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: "STOP_CAPTURE" });
      }
    });
  }
});

// --- Init ---
checkAuth().then((authed) => {
  if (authed) detectInterview();
});
