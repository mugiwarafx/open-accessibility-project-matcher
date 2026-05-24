// Open Accessibility Project Matcher - browser demo.
// Mirrors matcher.py: keyword rules + TF-IDF cosine similarity.
// Runs fully client-side. No data leaves the browser.

const TEMPLATES = [
  {
    id: "T1",
    name: "Accessible Cognitive Activity PWA",
    description: "Progressive web app with large buttons, low cognitive load, offline support for tablet use in therapy or association settings.",
    skills: ["frontend", "a11y", "UX", "offline"],
    risk: "medium",
  },
  {
    id: "T2",
    name: "Plain Language Document Checker",
    description: "Tool that checks public documents for plain language and easy read rules.",
    skills: ["NLP", "plain language", "a11y"],
    risk: "medium",
  },
  {
    id: "T3",
    name: "Accessible Form Template",
    description: "Reusable accessible form components following WCAG, with screen reader and keyboard testing.",
    skills: ["frontend", "WCAG", "testing"],
    risk: "low",
  },
  {
    id: "T4",
    name: "Communication Board for AAC",
    description: "Simple symbol-based communication board with caregiver and educator validation.",
    skills: ["UX", "a11y", "caregiver validation"],
    risk: "high",
  },
  {
    id: "T5",
    name: "Offline-First Caregiver Dashboard",
    description: "Dashboard for caregivers that works offline and syncs when online.",
    skills: ["frontend", "offline", "UX"],
    risk: "medium",
  },
  {
    id: "T6",
    name: "Live Captioning Helper",
    description: "Open tool that adds live captions to small community meetings.",
    skills: ["speech-to-text", "UX"],
    risk: "medium",
  },
  {
    id: "T7",
    name: "Mobile Accessibility Audit Kit",
    description: "Checklist and scripts to audit mobile apps for VoiceOver and TalkBack support.",
    skills: ["iOS", "Android", "WCAG"],
    risk: "low",
  },
  {
    id: "T8",
    name: "Readability and Contrast Audit",
    description: "Audit tool that reports readability and contrast issues on a given website.",
    skills: ["WCAG", "UX", "content design"],
    risk: "low",
  },
];

const KEYWORD_RULES = [
  { keys: ["screen reader", "voiceover", "talkback", "keyboard", "contrast", "wcag", "form"], category: "web accessibility" },
  { keys: ["tablet", "ipad", "large button", "cognitive", "memory", "multiple sclerosis", "dementia"], category: "cognitive accessibility" },
  { keys: ["caregiver", "offline", "rural"], category: "assistive technology" },
  { keys: ["caption", "subtitle", "deaf", "hard of hearing"], category: "sensory accessibility" },
  { keys: ["aac", "non-verbal", "non verbal", "communication board", "symbol"], category: "AAC" },
  { keys: ["easy read", "plain language", "readability"], category: "plain language" },
];

const HIGH_RISK_KEYWORDS = [
  "health", "therapy", "therapeutic", "clinical", "medical",
  "child", "school", "non-verbal", "non verbal", "multiple sclerosis",
  "dementia", "autism",
];

function classifyCategory(text) {
  const t = text.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.keys.some(k => t.includes(k))) return rule.category;
  }
  return "uncategorised";
}

function needsHumanReview(text, category) {
  const t = text.toLowerCase();
  for (const k of HIGH_RISK_KEYWORDS) {
    if (t.includes(k)) {
      return { review: true, reason: `Request mentions "${k}", which may affect health or vulnerable users.` };
    }
  }
  if (category === "uncategorised") {
    return { review: true, reason: "Could not confidently classify the request." };
  }
  return { review: false, reason: "" };
}

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z]+/g) || []);
}

function tfidfVectors(docs) {
  const tokenized = docs.map(tokenize);
  const df = new Map();
  for (const tokens of tokenized) {
    for (const term of new Set(tokens)) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }
  const n = docs.length;
  const idf = new Map();
  for (const [t, c] of df) {
    idf.set(t, Math.log((1 + n) / (1 + c)) + 1);
  }
  return tokenized.map(tokens => {
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    const vec = new Map();
    for (const [t, c] of tf) {
      vec.set(t, (c / tokens.length) * (idf.get(t) || 0));
    }
    return vec;
  });
}

function cosine(a, b) {
  let num = 0, da = 0, db = 0;
  for (const v of a.values()) da += v * v;
  for (const v of b.values()) db += v * v;
  for (const [t, v] of a) {
    if (b.has(t)) num += v * b.get(t);
  }
  if (da === 0 || db === 0) return 0;
  return num / (Math.sqrt(da) * Math.sqrt(db));
}

function match(request, topK = 3) {
  const templateTexts = TEMPLATES.map(t => `${t.name}. ${t.description}`);
  const vectors = tfidfVectors([...templateTexts, request]);
  const requestVec = vectors[vectors.length - 1];

  const scored = TEMPLATES.map((tpl, i) => ({
    score: cosine(requestVec, vectors[i]),
    template: tpl,
  })).sort((a, b) => b.score - a.score);

  const top = scored.slice(0, topK);
  const best = top[0];
  const category = classifyCategory(request);
  const { review, reason } = needsHumanReview(request, category);

  return {
    need: request,
    category,
    matched_project_type: best.template.name,
    similar_existing_projects: top.map(x => x.template.name),
    required_skills: best.template.skills,
    confidence: Math.round(best.score * 100) / 100,
    human_review_needed: review,
    reason: reason || "Confidence is based on text similarity with project templates.",
  };
}

// UI wiring
const form = document.getElementById("match-form");
const requestEl = document.getElementById("request");
const exampleBtn = document.getElementById("example-btn");
const resultSection = document.getElementById("result-section");

const EXAMPLE = "A local disability association needs a simple tablet activity app for people with multiple sclerosis. Large buttons, low cognitive load, used by staff during sessions.";

exampleBtn.addEventListener("click", () => {
  requestEl.value = EXAMPLE;
  requestEl.focus();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = requestEl.value.trim();
  if (!text) {
    requestEl.focus();
    return;
  }
  const result = match(text);
  render(result);
});

function render(r) {
  document.getElementById("r-type").textContent = r.matched_project_type;
  document.getElementById("r-category").textContent = r.category;
  document.getElementById("r-confidence").textContent = `${r.confidence} (${labelConfidence(r.confidence)})`;

  const skillsEl = document.getElementById("r-skills");
  skillsEl.innerHTML = "";
  const skillList = document.createElement("ul");
  skillList.className = "tags";
  for (const s of r.required_skills) {
    const li = document.createElement("li");
    li.textContent = s.trim();
    skillList.appendChild(li);
  }
  skillsEl.appendChild(skillList);

  const simEl = document.getElementById("r-similar");
  simEl.innerHTML = "";
  const simList = document.createElement("ul");
  simList.className = "tags";
  for (const s of r.similar_existing_projects) {
    const li = document.createElement("li");
    li.textContent = s;
    simList.appendChild(li);
  }
  simEl.appendChild(simList);

  const reviewEl = document.getElementById("r-review");
  if (r.human_review_needed) {
    reviewEl.innerHTML = `<span class="review-yes">Required.</span> ${escapeHtml(r.reason)}`;
  } else {
    reviewEl.textContent = `Not required. ${r.reason}`;
  }

  document.getElementById("r-json").textContent = JSON.stringify(r, null, 2);

  resultSection.hidden = false;
  resultSection.setAttribute("aria-busy", "false");
  resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function labelConfidence(c) {
  if (c >= 0.5) return "high";
  if (c >= 0.25) return "medium";
  return "low";
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
