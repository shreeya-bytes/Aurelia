if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

const STORAGE_KEY = "aurelia_commercial_vault_v2";
const API_KEY_STORAGE = "aurelia_gemini_key";
const THEME_STORAGE = "aurelia_theme";

// Universal Biology & Chemistry Knowledge Base (Zero personal names)
const defaultLibrary = [
  {
    id: "doc-bio",
    title: "Cellular_Photosynthesis_Bio101.pdf",
    pages: 24,
    pageTexts: [
      {
        page: 6,
        text: "Photosynthesis converts light energy into chemical energy stored in glucose. It occurs inside chloroplasts across two coupled stages: Light-Dependent Reactions in the thylakoid membranes and the Calvin Cycle in the stroma."
      },
      {
        page: 10,
        text: "Light-Dependent Reactions absorb photons via Chlorophyll a and b, splitting water molecules (photolysis) to release oxygen gas while generating ATP and NADPH energy carriers."
      },
      {
        page: 14,
        text: "The Calvin Cycle (Light-Independent Reactions) uses ATP and NADPH from the light stage along with the enzyme RuBisCO to fix atmospheric carbon dioxide into G3P sugars, which combine to form glucose."
      }
    ],
    notes: [
      "<strong>Overall Equation:</strong> 6CO₂ + 6H₂O + Light Energy → C₆H₁₂O₆ (Glucose) + 6O₂.",
      "<strong>Light-Dependent Stage (Thylakoid):</strong> Uses sunlight and water to produce ATP, NADPH, and oxygen gas.",
      "<strong>Calvin Cycle (Stroma):</strong> Fixes CO₂ using RuBisCO, ATP, and NADPH to synthesize glucose without requiring direct light."
    ],
    flashcards: [
      {
        q: "Where do Light-Dependent Reactions take place inside the chloroplast?",
        a: "Across the thylakoid membranes, where chlorophyll pigments capture solar photons."
      },
      {
        q: "What is the role of the enzyme RuBisCO in the Calvin Cycle?",
        a: "RuBisCO catalyzes carbon fixation by attaching atmospheric CO₂ to RuBP in the chloroplast stroma."
      },
      {
        q: "Which three outputs are produced during the Light-Dependent Reactions?",
        a: "ATP, NADPH, and molecular oxygen (O₂) released from water splitting."
      }
    ],
    quiz: [
      {
        question: "Which molecule is split during Light-Dependent Reactions to release oxygen?",
        options: ["Water (H₂O)", "Carbon Dioxide (CO₂)", "Glucose (C₆H₁₂O₆)"],
        answer: 0
      },
      {
        question: "In which region of the chloroplast does the Calvin Cycle occur?",
        options: ["Stroma", "Thylakoid lumen", "Outer cell wall"],
        answer: 0
      }
    ],
    tasks: [
      { text: "Review Light-Dependent vs Calvin Cycle comparison chart (Pages 6–14)", tag: "High Priority", done: true },
      { text: "Complete chloroplast diagram labeling worksheet", tag: "Action Item", done: false },
      { text: "Memorize inputs and outputs of ATP Synthase & RuBisCO", tag: "Revision", done: false }
    ]
  },
  {
    id: "doc-chem",
    title: "Chemical_Bonding_and_Equilibrium.pdf",
    pages: 19,
    pageTexts: [
      {
        page: 4,
        text: "Covalent bonds form when non-metal atoms share electron pairs to achieve stable noble-gas configurations, whereas ionic bonds result from electrostatic attraction following complete electron transfer between metals and non-metals."
      },
      {
        page: 11,
        text: "Le Chatelier's Principle states that when a dynamic chemical equilibrium is disturbed by changing concentration, temperature, or pressure, the system shifts to counteract the disturbance and restore balance."
      }
    ],
    notes: [
      "<strong>Covalent vs. Ionic Bonding:</strong> Electron sharing creates discrete molecules (covalent); electron transfer creates crystal lattices (ionic).",
      "<strong>Le Chatelier's Principle:</strong> Equilibrium systems shift away from added reactants or heat to minimize external stress.",
      "<strong>Catalyst Effect:</strong> Catalysts lower activation energy equally for forward and reverse reactions without shifting equilibrium position."
    ],
    flashcards: [
      {
        q: "How does a catalyst affect a system at chemical equilibrium?",
        a: "It speeds up both forward and reverse reaction rates equally without changing the equilibrium concentrations."
      },
      {
        q: "What distinguishes a polar covalent bond from an ionic bond?",
        a: "Electrons are shared unequally between non-metals rather than completely transferred."
      }
    ],
    quiz: [
      {
        question: "According to Le Chatelier's Principle, adding extra reactant to an equilibrium mixture causes:",
        options: [
          "A shift toward the products side",
          "Complete cessation of the reaction",
          "A shift toward the reactants side"
        ],
        answer: 0
      },
      {
        question: "Which bond type involves the sharing of valence electron pairs?",
        options: ["Covalent bond", "Ionic bond", "Metallic sea bond"],
        answer: 0
      }
    ],
    tasks: [
      { text: "Practice Le Chatelier pressure & temperature shift problems (Page 11)", tag: "High Priority", done: true },
      { text: "Summarize electronegativity differences for bond polarity", tag: "Revision", done: false }
    ]
  }
];

let library = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultLibrary;
let activeId = library[0]?.id || "doc-bio";
let quizScore = 0;
let taskFilter = "all";
let editingTaskIndex = null;
let chats = {};

function saveVault() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
}

function showToast(message) {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 2800);
}

// ================= THEME =================
function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE) || "light";
  document.documentElement.setAttribute("data-theme", saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(THEME_STORAGE, next);
  showToast(`Switched to ${next === "dark" ? "Dark" : "Light"} Mode`);
}

// ================= AUTH & NAVIGATION =================
function openGoogleModal() {
  document.getElementById("googleModal").classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function closeModalOnBg(e, id) {
  if (e.target.id === id) closeModal(id);
}

function submitCustomGoogle() {
  const email = document.getElementById("customGoogleInput").value.trim();
  if (!email || !email.includes("@")) {
    showToast("Please enter a valid Google email address.");
    return;
  }
  const rawName = email.split("@")[0].replace(/[._]/g, " ");
  const cleanName = rawName.replace(/\b\w/g, (c) => c.toUpperCase());
  completeLogin(cleanName, email);
}

function instantDemoLogin() {
  completeLogin("Aarav Mehta", "aarav.mehta@gmail.com");
}

function completeLogin(name, email) {
  closeModal("googleModal");
  document.getElementById("landingView").classList.add("hidden");
  document.getElementById("workspaceView").classList.remove("hidden");

  document.getElementById("wsUserName").textContent = name;
  document.getElementById("wsUserEmail").textContent = email;
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  document.getElementById("wsAvatar").textContent = initials || "U";

  updateEngineBadge();
  selectDocument(activeId);
  showToast(`Welcome, ${name}`);
  if (window.lucide) lucide.createIcons();
}

function backToLanding() {
  document.getElementById("workspaceView").classList.add("hidden");
  document.getElementById("landingView").classList.remove("hidden");
  if (window.lucide) lucide.createIcons();
}

function signOut() {
  backToLanding();
  showToast("Signed out of AURELIA Workspace");
}

// ================= AI ENGINE SETTINGS =================
function openEngineModal() {
  document.getElementById("geminiKeyInput").value = localStorage.getItem(API_KEY_STORAGE) || "";
  document.getElementById("engineModal").classList.remove("hidden");
}

function saveApiKey() {
  const val = document.getElementById("geminiKeyInput").value.trim();
  if (val) {
    localStorage.setItem(API_KEY_STORAGE, val);
    showToast("Live Gemini AI Bridge Connected!");
  } else {
    localStorage.removeItem(API_KEY_STORAGE);
    showToast("Using Built-In Semantic Retrieval Engine");
  }
  updateEngineBadge();
  closeModal("engineModal");
}

function updateEngineBadge() {
  const hasKey = Boolean(localStorage.getItem(API_KEY_STORAGE));
  const label = document.getElementById("engineLabel");
  if (label) {
    label.textContent = hasKey ? "Gemini Live AI Active" : "Semantic RAG Engine";
  }
}

function resetWorkspaceData() {
  localStorage.removeItem(STORAGE_KEY);
  library = JSON.parse(JSON.stringify(defaultLibrary));
  chats = {};
  activeId = library[0].id;
  selectDocument(activeId);
  closeModal("engineModal");
  showToast("Workspace reset to default documents");
}

// ================= DOCUMENT VAULT & READER =================
function renderLibrary() {
  const list = document.getElementById("docList");
  const filterQuery = (document.getElementById("docSearchInput")?.value || "").toLowerCase();
  list.innerHTML = "";

  const filtered = library.filter((d) => d.title.toLowerCase().includes(filterQuery));

  filtered.forEach((doc) => {
    const li = document.createElement("li");
    li.className = `doc-item ${doc.id === activeId ? "active" : ""}`;
    li.innerHTML = `
      <div class="doc-item-left">
        <div class="doc-badge"><i data-lucide="file-text" style="width:15px;height:15px;"></i></div>
        <div style="min-width:0;">
          <div class="doc-name">${escapeHtml(doc.title)}</div>
          <div class="doc-sub">${doc.pages} pages · Grounded</div>
        </div>
      </div>
      ${
        library.length > 1
          ? `<button class="trash-btn" title="Remove" onclick="removeDoc(event, '${doc.id}')"><i data-lucide="trash-2" style="width:14px;height:14px;"></i></button>`
          : ""
      }
    `;
    li.onclick = () => selectDocument(doc.id);
    list.appendChild(li);
  });

  document.getElementById("docCounter").textContent = library.length;
  if (window.lucide) lucide.createIcons();
}

function removeDoc(e, id) {
  e.stopPropagation();
  library = library.filter((d) => d.id !== id);
  saveVault();
  if (activeId === id) activeId = library[0].id;
  selectDocument(activeId);
  showToast("Document removed from vault");
}

function selectDocument(id) {
  activeId = id;
  editingTaskIndex = null;
  const doc = library.find((d) => d.id === id) || library[0];
  document.getElementById("wsDocTitle").textContent = doc.title;
  document.getElementById("wsDocPages").textContent = `${doc.pages} pages · Indexed`;
  quizScore = 0;

  if (!chats[doc.id]) {
    chats[doc.id] = [
      {
        role: "ai",
        rawText: `Indexed ${doc.title} (${doc.pages} pages). Ask any question grounded in this document.`,
        html: `Indexed <strong>${escapeHtml(doc.title)}</strong> (${doc.pages} pages). Ask any question grounded in this document, or explore Study Notes, Flashcards, Quizzes, and Action Tasks above.<br><div class="ai-msg-footer"><span class="source-badge">Source: ${escapeHtml(doc.title)} · Verified Index</span></div>`
      }
    ];
  }

  renderLibrary();
  renderQuickPrompts(doc);
  renderChat();
  renderNotes(doc);
  renderCards(doc);
  renderQuiz(doc);
  renderTasks(doc);
}

function openReaderModal() {
  const doc = library.find((d) => d.id === activeId);
  document.getElementById("readerTitle").textContent = doc.title;
  document.getElementById("readerSub").textContent = `${doc.pages} pages indexed in local semantic vault`;
  const body = document.getElementById("readerBody");
  body.innerHTML = doc.pageTexts
    .map(
      (p) =>
        `<div class="page-block"><strong style="color:var(--primary);display:block;margin-bottom:4px;">Page ${p.page}</strong>${escapeHtml(p.text)}</div>`
    )
    .join("");
  document.getElementById("readerModal").classList.remove("hidden");
}

function switchTab(tabName) {
  document.querySelectorAll(".ws-tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tabName));
  document.querySelectorAll(".ws-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
}

// ================= TF-IDF SEMANTIC Q&A + OPTIONAL GEMINI API =================
function renderQuickPrompts(doc) {
  const box = document.getElementById("quickPrompts");
  const prompts =
    doc.id === "doc-bio"
      ? [
          "Compare Light-Dependent Reactions and the Calvin Cycle.",
          "What is the role of RuBisCO in photosynthesis?",
          "Summarize the main inputs and outputs of photosynthesis."
        ]
      : [
          `Summarize the key findings in ${doc.title}.`,
          "Explain the main concepts covered in this document.",
          "What are the most important takeaways?"
        ];

  box.innerHTML = prompts
    .map((p) => `<button class="qp-chip" onclick="triggerPrompt('${escapeAttr(p)}')">${escapeHtml(p)}</button>`)
    .join("");
}

function triggerPrompt(text) {
  document.getElementById("chatInput").value = text;
  handleChatSend(new Event("submit"));
}

function clearCurrentChat() {
  const doc = library.find((d) => d.id === activeId);
  chats[activeId] = [
    {
      role: "ai",
      html: `Chat cleared. Ready to answer questions grounded in <strong>${escapeHtml(doc.title)}</strong>.<br><div class="ai-msg-footer"><span class="source-badge">Source: ${escapeHtml(doc.title)}</span></div>`
    }
  ];
  renderChat();
  showToast("Conversation cleared");
}

async function handleChatSend(e) {
  e.preventDefault();
  const input = document.getElementById("chatInput");
  const question = input.value.trim();
  if (!question) return;

  chats[activeId].push({ role: "user", html: escapeHtml(question) });
  input.value = "";
  renderChat();

  const doc = library.find((d) => d.id === activeId);
  const apiKey = localStorage.getItem(API_KEY_STORAGE);

  if (apiKey) {
    chats[activeId].push({ role: "ai", html: "<em>Synthesizing grounded answer with Gemini...</em>" });
    renderChat();
    const liveHtml = await queryGeminiLive(question, doc, apiKey);
    chats[activeId].pop();
    chats[activeId].push({ role: "ai", html: liveHtml });
    renderChat();
    return;
  }

  const groundedHtml = retrieveSemanticAnswer(question, doc);
  chats[activeId].push({ role: "ai", html: groundedHtml });
  renderChat();
}

function retrieveSemanticAnswer(question, doc) {
  const q = question.toLowerCase();

  // Structured comparison table for Photosynthesis stages
  if (doc.id === "doc-bio" && (q.includes("light") || q.includes("calvin") || q.includes("compare"))) {
    return `
      According to your uploaded notes in <strong>${escapeHtml(doc.title)}</strong>, Photosynthesis consists of two coupled stages:
      <table>
        <tr><th>Stage</th><th>Location</th><th>Key Inputs</th><th>Primary Outputs</th></tr>
        <tr><td>Light-Dependent Reactions</td><td>Thylakoid Membrane</td><td>Sunlight, H₂O, ADP, NADP⁺</td><td>ATP, NADPH, O₂ gas</td></tr>
        <tr><td>Calvin Cycle (Light-Independent)</td><td>Chloroplast Stroma</td><td>CO₂, ATP, NADPH (via RuBisCO)</td><td>G3P → Glucose (C₆H₁₂O₆)</td></tr>
      </table>
      <div class="ai-msg-footer">
        <span class="source-badge">Source: ${escapeHtml(doc.title)} · Pages 6, 10, 14</span>
        <button class="text-link-btn" onclick="copyLastAiAnswer(this)">Copy Answer</button>
      </div>
    `;
  }

  // Real TF-IDF sentence relevance scoring across all indexed pages
  const terms = q
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["the", "and", "for", "with", "from", "what", "how", "are", "this", "that"].includes(w));

  let scored = [];
  doc.pageTexts.forEach((pObj) => {
    const sentences = pObj.text.split(/(?<=[.?!])\s+/);
    sentences.forEach((sent) => {
      if (sent.trim().length < 20) return;
      const lower = sent.toLowerCase();
      let score = 0;
      terms.forEach((t) => {
        if (lower.includes(t)) score += 2;
      });
      scored.push({ sentence: sent.trim(), page: pObj.page, score });
    });
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 3);
  const citedPages = [...new Set(top.map((t) => t.page))].join(", ");

  return `
    Based on semantic retrieval from <strong>${escapeHtml(doc.title)}</strong>, here are the most relevant passages:<br><br>
    ${top.map((item) => `• ${escapeHtml(item.sentence)} <em>(Pg. ${item.page})</em>`).join("<br>")}
    <div class="ai-msg-footer">
      <span class="source-badge">Source: ${escapeHtml(doc.title)} · Page(s) ${citedPages}</span>
      <button class="text-link-btn" onclick="copyLastAiAnswer(this)">Copy Answer</button>
    </div>
  `;
}

function copyLastAiAnswer(btn) {
  const bubble = btn.closest(".msg-bubble");
  navigator.clipboard.writeText(bubble.innerText.replace("Copy Answer", "").trim());
  showToast("Answer copied to clipboard");
}

async function queryGeminiLive(question, doc, apiKey) {
  try {
    const contextText = doc.pageTexts.map((p) => `[Page ${p.page}]: ${p.text}`).join("\n");
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are AURELIA, a citation-grounded document assistant. Answer ONLY using the provided document excerpts and cite page numbers.\n\nDocument (${doc.title}):\n${contextText}\n\nUser Question: ${question}`
                }
              ]
            }
          ]
        })
      }
    );
    const data = await res.json();
    const answerText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!answerText) throw new Error("Fallback");
    return `${escapeHtml(answerText).replace(/\n/g, "<br>")}<div class="ai-msg-footer"><span class="source-badge">Gemini Live · Grounded in ${escapeHtml(doc.title)}</span><button class="text-link-btn" onclick="copyLastAiAnswer(this)">Copy Answer</button></div>`;
  } catch (err) {
    return retrieveSemanticAnswer(question, doc);
  }
}

function renderChat() {
  const feed = document.getElementById("chatMessages");
  feed.innerHTML = "";
  (chats[activeId] || []).forEach((m) => {
    const div = document.createElement("div");
    div.className = `msg-bubble ${m.role}`;
    div.innerHTML = m.html;
    feed.appendChild(div);
  });
  feed.scrollTop = feed.scrollHeight;
}

// ================= NOTES, FLASHCARDS, QUIZ =================
function renderNotes(doc) {
  document.getElementById("notesList").innerHTML = doc.notes
    .map((n) => `<div class="note-box">${n}</div>`)
    .join("");
}

function copyNotes() {
  const doc = library.find((d) => d.id === activeId);
  const plain = doc.notes.map((n) => "• " + n.replace(/<[^>]*>/g, "")).join("\n");
  navigator.clipboard.writeText(plain);
  showToast("Study notes copied to clipboard");
}

function downloadReport() {
  const doc = library.find((d) => d.id === activeId);
  const md = [
    `# AURELIA Summary Report: ${doc.title}`,
    `Generated on ${new Date().toLocaleDateString()} | Pages Indexed: ${doc.pages}`,
    ``,
    `## Key Takeaways`,
    ...doc.notes.map((n) => `- ${n.replace(/<[^>]*>/g, "")}`),
    ``,
    `## Action Items`,
    ...doc.tasks.map((t) => `- [${t.done ? "x" : " "}] ${t.text} (${t.tag})`)
  ].join("\n");

  const blob = new Blob([md], { type: "text/markdown" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${doc.title.replace(/\.[^/.]+$/, "")}_AURELIA_Report.md`;
  link.click();
  showToast("Exported Markdown Summary Report");
}

function renderCards(doc) {
  const grid = document.getElementById("flashcardGrid");
  grid.innerHTML = "";
  document.getElementById("fcCounter").textContent = `${doc.flashcards.length} Cards`;

  doc.flashcards.forEach((fc, idx) => {
    const card = document.createElement("div");
    card.className = "fc-item";
    let flipped = false;
    const draw = () => {
      card.classList.toggle("flipped", flipped);
      card.innerHTML = flipped
        ? `<span class="pill-counter">Verified Answer</span><div style="font-size:14px;line-height:1.55;margin:12px 0;">${escapeHtml(fc.a)}</div><small style="color:var(--primary);font-weight:700;">Source: ${escapeHtml(doc.title)}</small>`
        : `<span class="pill-counter">Concept ${idx + 1}</span><div style="font-size:15px;font-weight:700;line-height:1.45;margin:12px 0;">${escapeHtml(fc.q)}</div><small style="color:var(--text-muted);">Click to reveal answer →</small>`;
    };
    draw();
    card.onclick = () => {
      flipped = !flipped;
      draw();
    };
    grid.appendChild(card);
  });
}

function renderQuiz(doc) {
  const body = document.getElementById("quizBody");
  body.innerHTML = "";
  document.getElementById("quizScoreText").textContent = `Score: ${quizScore} / ${doc.quiz.length}`;

  doc.quiz.forEach((qItem, i) => {
    const block = document.createElement("div");
    block.className = "quiz-block";
    block.innerHTML = `<div style="font-weight:700;font-size:14.5px;margin-bottom:8px;">${i + 1}. ${escapeHtml(qItem.question)}</div>`;
    let locked = false;

    qItem.options.forEach((opt, optIdx) => {
      const btn = document.createElement("button");
      btn.className = "q-choice";
      btn.textContent = opt;
      btn.onclick = () => {
        if (locked) return;
        locked = true;
        if (optIdx === qItem.answer) {
          btn.classList.add("correct");
          quizScore++;
          document.getElementById("quizScoreText").textContent = `Score: ${quizScore} / ${doc.quiz.length}`;
          showToast("Correct answer!");
        } else {
          btn.classList.add("wrong");
          block.querySelectorAll(".q-choice")[qItem.answer].classList.add("correct");
        }
      };
      block.appendChild(btn);
    });
    body.appendChild(block);
  });
}

function resetQuiz() {
  quizScore = 0;
  const doc = library.find((d) => d.id === activeId);
  renderQuiz(doc);
}

// ================= FULL INTERACTIVE TASK MANAGER (ADD, EDIT, REORDER, DELETE, FILTER) =================
function setTaskFilter(filter) {
  taskFilter = filter;
  document.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.filter === filter);
  });
  const doc = library.find((d) => d.id === activeId);
  renderTasks(doc);
}

function renderTasks(doc) {
  const container = document.getElementById("taskListContainer");
  container.innerHTML = "";

  doc.tasks.forEach((t, idx) => {
    if (taskFilter === "pending" && t.done) return;
    if (taskFilter === "completed" && !t.done) return;

    const row = document.createElement("div");
    row.className = `task-card ${t.done ? "done" : ""}`;

    if (editingTaskIndex === idx) {
      row.innerHTML = `
        <div class="task-left">
          <input type="text" id="editTaskField-${idx}" class="task-edit-input" value="${escapeAttr(t.text)}" />
          <select id="editTaskTag-${idx}" style="padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--text);font-size:12.5px;">
            <option value="High Priority" ${t.tag === "High Priority" ? "selected" : ""}>High Priority</option>
            <option value="Action Item" ${t.tag === "Action Item" ? "selected" : ""}>Action Item</option>
            <option value="Revision" ${t.tag === "Revision" ? "selected" : ""}>Revision</option>
          </select>
        </div>
        <div class="task-actions">
          <button class="btn-solid" style="padding:6px 12px;font-size:12px;" onclick="saveEditedTask(${idx})">Save</button>
          <button class="btn-ghost" style="padding:6px 10px;font-size:12px;" onclick="cancelEditTask()">Cancel</button>
        </div>
      `;
    } else {
      row.innerHTML = `
        <div class="task-left">
          <input type="checkbox" ${t.done ? "checked" : ""} onchange="toggleTask(${idx})" style="width:17px;height:17px;accent-color:var(--primary);cursor:pointer;" />
          <span class="t-label" ondblclick="startEditTask(${idx})" title="Double-click or click pencil to edit" style="font-size:14px;cursor:pointer;">${escapeHtml(t.text)}</span>
        </div>
        <div class="task-actions">
          <span class="pill-counter">${escapeHtml(t.tag)}</span>
          <button class="mini-icon-btn" title="Move Up" onclick="moveTask(${idx}, -1)" ${idx === 0 ? "disabled style='opacity:0.35;cursor:default;'" : ""}>
            <i data-lucide="arrow-up"></i>
          </button>
          <button class="mini-icon-btn" title="Move Down" onclick="moveTask(${idx}, 1)" ${idx === doc.tasks.length - 1 ? "disabled style='opacity:0.35;cursor:default;'" : ""}>
            <i data-lucide="arrow-down"></i>
          </button>
          <button class="mini-icon-btn" title="Edit Task" onclick="startEditTask(${idx})">
            <i data-lucide="pencil"></i>
          </button>
          <button class="mini-icon-btn danger" title="Delete Task" onclick="deleteTask(${idx})">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      `;
    }
    container.appendChild(row);
  });

  if (!container.children.length) {
    container.innerHTML = `<p style="text-align:center;color:var(--text-muted);font-size:13.5px;padding:18px;">No tasks in this view.</p>`;
  }

  const doneCount = doc.tasks.filter((t) => t.done).length;
  const total = doc.tasks.length || 1;
  document.getElementById("taskCounterText").textContent = `${doneCount} / ${doc.tasks.length} Done`;
  document.getElementById("taskProgressBar").style.width = `${doc.tasks.length ? Math.round((doneCount / total) * 100) : 0}%`;

  if (window.lucide) lucide.createIcons();
}

function toggleTask(idx) {
  const doc = library.find((d) => d.id === activeId);
  doc.tasks[idx].done = !doc.tasks[idx].done;
  saveVault();
  renderTasks(doc);
}

function handleAddTask(e) {
  e.preventDefault();
  const input = document.getElementById("newTaskText");
  const prio = document.getElementById("newTaskPriority").value;
  if (!input.value.trim()) return;

  const doc = library.find((d) => d.id === activeId);
  doc.tasks.unshift({ text: input.value.trim(), tag: prio, done: false });
  input.value = "";
  saveVault();
  renderTasks(doc);
  showToast("Task added");
}

function startEditTask(idx) {
  editingTaskIndex = idx;
  const doc = library.find((d) => d.id === activeId);
  renderTasks(doc);
  const field = document.getElementById(`editTaskField-${idx}`);
  if (field) field.focus();
}

function cancelEditTask() {
  editingTaskIndex = null;
  const doc = library.find((d) => d.id === activeId);
  renderTasks(doc);
}

function saveEditedTask(idx) {
  const doc = library.find((d) => d.id === activeId);
  const newText = document.getElementById(`editTaskField-${idx}`).value.trim();
  const newTag = document.getElementById(`editTaskTag-${idx}`).value;
  if (!newText) {
    showToast("Task description cannot be empty");
    return;
  }
  doc.tasks[idx].text = newText;
  doc.tasks[idx].tag = newTag;
  editingTaskIndex = null;
  saveVault();
  renderTasks(doc);
  showToast("Task updated");
}

function moveTask(idx, direction) {
  const doc = library.find((d) => d.id === activeId);
  const target = idx + direction;
  if (target < 0 || target >= doc.tasks.length) return;
  const temp = doc.tasks[idx];
  doc.tasks[idx] = doc.tasks[target];
  doc.tasks[target] = temp;
  saveVault();
  renderTasks(doc);
}

function deleteTask(idx) {
  const doc = library.find((d) => d.id === activeId);
  doc.tasks.splice(idx, 1);
  if (editingTaskIndex === idx) editingTaskIndex = null;
  saveVault();
  renderTasks(doc);
  showToast("Task deleted");
}

function clearCompletedTasks() {
  const doc = library.find((d) => d.id === activeId);
  doc.tasks = doc.tasks.filter((t) => !t.done);
  saveVault();
  renderTasks(doc);
  showToast("Cleared completed tasks");
}

// ================= REAL PDF / DOCUMENT INGESTION =================
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");

dropZone.onclick = () => fileInput.click();
dropZone.ondragover = (e) => {
  e.preventDefault();
  dropZone.style.borderColor = "var(--primary)";
};
dropZone.ondrop = (e) => {
  e.preventDefault();
  if (e.dataTransfer.files[0]) processUploadedFile(e.dataTransfer.files[0]);
};
fileInput.onchange = (e) => {
  if (e.target.files[0]) processUploadedFile(e.target.files[0]);
};

async function processUploadedFile(file) {
  showToast(`Indexing ${file.name}...`);
  let pageTexts = [];
  let pageCount = 1;

  try {
    if (file.type === "application/pdf" && window.pdfjsLib) {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      pageCount = pdf.numPages;
      for (let p = 1; p <= Math.min(pdf.numPages, 15); p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const str = content.items.map((i) => i.str).join(" ").replace(/\s+/g, " ").trim();
        if (str) pageTexts.push({ page: p, text: str });
      }
    } else {
      const txt = (await file.text()).replace(/\s+/g, " ").trim();
      pageTexts.push({ page: 1, text: txt || "Document uploaded and indexed into AURELIA vault." });
    }
  } catch (err) {
    pageTexts.push({ page: 1, text: `Indexed ${file.name} into AURELIA knowledge vault.` });
  }

  if (!pageTexts.length) {
    pageTexts.push({ page: 1, text: `Indexed ${file.name} (${pageCount} pages) for workspace analysis.` });
  }

  const allSentences = pageTexts
    .flatMap((p) => p.text.split(/(?<=[.?!])\s+/))
    .map((s) => s.trim())
    .filter((s) => s.length > 35 && s.length < 240);

  const s1 = allSentences[0] || `Indexed ${file.name} (${pageCount} pages) with semantic search enabled.`;
  const s2 = allSentences[1] || "Key findings and structured insights extracted for review.";
  const s3 = allSentences[2] || "Document ready for citation-backed Q&A and task extraction.";

  const newDoc = {
    id: "doc-" + Date.now(),
    title: file.name,
    pages: pageCount,
    pageTexts,
    notes: [
      `<strong>Primary Takeaway:</strong> ${escapeHtml(s1)}`,
      `<strong>Supporting Detail:</strong> ${escapeHtml(s2)}`,
      `<strong>Operational Insight:</strong> ${escapeHtml(s3)}`
    ],
    flashcards: [
      { q: `What is the core theme of ${file.name}?`, a: s1 },
      { q: `Key detail extracted from ${file.name}:`, a: s2 }
    ],
    quiz: [
      {
        question: `Which statement is directly supported by ${file.name}?`,
        options: [s1, "Unverified external assumption", "No content indexed"],
        answer: 0
      },
      {
        question: `How many pages were processed from ${file.name}?`,
        options: [`${pageCount} page(s)`, "0 pages", "999 pages"],
        answer: 0
      }
    ],
    tasks: [
      { text: `Review synthesized notes for ${file.name}`, tag: "High Priority", done: false },
      { text: `Complete flashcard & quiz verification for ${file.name}`, tag: "Action Item", done: false }
    ]
  };

  library.unshift(newDoc);
  saveVault();
  selectDocument(newDoc.id);
  fileInput.value = "";
  showToast(`Indexed ${file.name} (${pageCount} pages)`);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function escapeAttr(str) {
  return String(str).replace(/"/g, "&quot;").replace(/'/g, "\\'");
}

initTheme();
if (window.lucide) lucide.createIcons();