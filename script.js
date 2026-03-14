/* /script.js */
(() => {
  "use strict";

  // -------------------- Config --------------------
  const AUDIO_DIR = "audio";
  const FADE_OUT_SEC = 0.12;
  const LIMITER_THRESHOLD_DB = -6;

  const KBD_START_OCT = 3;
  const KBD_OCTAVES = 3;

  const MINI_KBD_START_OCT = 3;
  const MINI_KBD_OCTAVES = 2;
  const MINI_KBD_INCLUDE_END_C = true;

  const Q_KBD_START_OCT = 3; 
  const Q_KBD_OCTAVES = 2;   
  const Q_KBD_INCLUDE_END_C = true;

  const TASK_KBD_START_OCT = 3; 
  const TASK_KBD_OCTAVES = 2;
  const TASK_KBD_INCLUDE_END_C = true;

  const TASK_Q_PER_PAGE_KBD = 10;
  const TASK_Q_PER_PAGE_DROPDOWN = 20;

  const PDF_MARGIN_PT = 18;

  const PC_TO_STEM = {
    0: "c", 1: "csharp", 2: "d", 3: "dsharp", 4: "e", 5: "f",
    6: "fsharp", 7: "g", 8: "gsharp", 9: "a", 10: "asharp", 11: "b",
  };

  const PC_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const PC_FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const ACC_PCS = new Set([1, 3, 6, 8, 10]);

  const QUALITY_OPTIONS = ["Major", "Minor", "Diminished"];

  const ROOT_NOTE_OPTIONS = [
    "Cb", "C", "C#",
    "Db", "D", "D#",
    "Eb", "E", "E#",
    "F", "F#",
    "Gb", "G", "G#",
    "Ab", "A", "A#",
    "Bb", "B", "B#"
  ];

  const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11];

  // Excluded: G#, A#, D# Major
  const KEYS = [
    { name: "C", roots: ["C", "D", "E", "F", "G", "A", "B"], rootPc: 0 },
    { name: "C#", roots: ["C#", "D#", "E#", "F#", "G#", "A#", "B#"], rootPc: 1 },
    { name: "Db", roots: ["Db", "Eb", "F", "Gb", "Ab", "Bb", "C"], rootPc: 1 },
    { name: "D", roots: ["D", "E", "F#", "G", "A", "B", "C#"], rootPc: 2 },
    { name: "Eb", roots: ["Eb", "F", "G", "Ab", "Bb", "C", "D"], rootPc: 3 },
    { name: "E", roots: ["E", "F#", "G#", "A", "B", "C#", "D#"], rootPc: 4 },
    { name: "F", roots: ["F", "G", "A", "Bb", "C", "D", "E"], rootPc: 5 },
    { name: "F#", roots: ["F#", "G#", "A#", "B", "C#", "D#", "E#"], rootPc: 6 },
    { name: "Gb", roots: ["Gb", "Ab", "Bb", "Cb", "Db", "Eb", "F"], rootPc: 6 },
    { name: "G", roots: ["G", "A", "B", "C", "D", "E", "F#"], rootPc: 7 },
    { name: "Ab", roots: ["Ab", "Bb", "C", "Db", "Eb", "F", "G"], rootPc: 8 },
    { name: "A", roots: ["A", "B", "C#", "D", "E", "F#", "G#"], rootPc: 9 },
    { name: "Bb", roots: ["Bb", "C", "D", "Eb", "F", "G", "A"], rootPc: 10 },
    { name: "B", roots: ["B", "C#", "D#", "E", "F#", "G#", "A#"], rootPc: 11 }
  ];

  const DEGREES = [
    { numeral: "I", offset: 0, quality: "Major", intervals: [0, 4, 7] },
    { numeral: "ii", offset: 1, quality: "Minor", intervals: [0, 3, 7] },
    { numeral: "iii", offset: 2, quality: "Minor", intervals: [0, 3, 7] },
    { numeral: "IV", offset: 3, quality: "Major", intervals: [0, 4, 7] },
    { numeral: "V", offset: 4, quality: "Major", intervals: [0, 4, 7] },
    { numeral: "vi", offset: 5, quality: "Minor", intervals: [0, 3, 7] },
    { numeral: "viiº", offset: 6, quality: "Diminished", intervals: [0, 3, 6] }
  ];

  const INPUT_MODE = {
    DROPDOWN: "dropdown",
    KEYBOARD: "keyboard",
  };

  // -------------------- DOM --------------------
  const $ = (id) => document.getElementById(id);

  const beginModal = $("beginModal");
  const beginBtn = $("beginBtn");
  const questionCountSelect = $("questionCountSelect");
  const pageAdvice = $("pageAdvice");

  const infoBtn = $("infoBtn");
  const infoModal = $("infoModal");
  const infoOk = $("infoOk");

  const inputModeBtn = $("inputModeBtn");

  const downloadTaskBtn = $("downloadTaskBtn");
  const downloadScorecardBtn = $("downloadScorecardBtn");
  const resetBtn = $("resetBtn");
  const resetBtn2 = $("resetBtn2");

  const topKeyboardMount = $("topKeyboardMount");

  const quizTitle = $("quizTitle");
  const quizMeta = $("quizMeta");
  const questionsList = $("questionsList");
  const kbdModeHint = $("kbdModeHint");
  const submitBtn = $("submitBtn");

  const resultsPanel = $("resultsPanel");
  const resultsSummary = $("resultsSummary");

  const taskSheetTemplate = $("taskSheetTemplate");
  const scorecardTemplate = $("scorecardTemplate");

  // -------------------- Audio (WebAudio) --------------------
  let audioCtx = null;
  let masterGain = null;
  let limiter = null;

  const bufferPromiseCache = new Map();
  const activeVoices = new Set();

  function playUiSound(filename) {
    const audio = new Audio(`${AUDIO_DIR}/${filename}`);
    audio.play().catch(() => {});
  }

  function postHeightToParent(height) {
    if (window.parent === window) return;
    const TARGET_ORIGIN = "*";
    window.parent.postMessage({ iframeHeight: Math.max(0, Math.round(height)), type: "intervals:height", height: Math.max(0, Math.round(height)) }, TARGET_ORIGIN);
  }

  function measureDocHeightPx() {
    const de = document.documentElement; const body = document.body;
    return Math.max(body?.scrollHeight ?? 0, body?.offsetHeight ?? 0, de?.clientHeight ?? 0, de?.scrollHeight ?? 0, de?.offsetHeight ?? 0);
  }

  function setupIframeAutoHeight() {
    const send = () => postHeightToParent(measureDocHeightPx());
    send(); window.addEventListener("load", send, { passive: true });
    const ro = new ResizeObserver(() => send());
    const appRoot = document.getElementById("appRoot") || document.body;
    if (appRoot) ro.observe(appRoot);
    window.__intervalsSendHeight = send;
  }

  function ensureAudioGraph() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { alert("Your browser doesn’t support Web Audio."); return null; }
    audioCtx = new Ctx(); masterGain = audioCtx.createGain(); masterGain.gain.value = 0.9;
    limiter = audioCtx.createDynamicsCompressor(); limiter.threshold.value = LIMITER_THRESHOLD_DB;
    masterGain.connect(limiter); limiter.connect(audioCtx.destination);
    return audioCtx;
  }

  async function resumeAudioIfNeeded() {
    const ctx = ensureAudioGraph();
    if (ctx && ctx.state === "suspended") { try { await ctx.resume(); } catch {} }
  }

  function stopAllNotes(fadeSec = 0.06) {
    const ctx = ensureAudioGraph(); if (!ctx) return;
    const now = ctx.currentTime; const fade = Math.max(0.02, fadeSec);
    for (const v of Array.from(activeVoices)) {
      try {
        v.gain.gain.cancelScheduledValues(now); v.gain.gain.setTargetAtTime(0, now, fade / 6);
        v.src.stop(Math.max(now + fade, (v.startTime || now) + 0.001) + 0.02);
      } catch {}
    }
  }

  function trackVoice(src, gain, startTime) {
    const voice = { src, gain, startTime }; activeVoices.add(voice);
    src.onended = () => activeVoices.delete(voice);
    return voice;
  }

  function loadBuffer(url) {
    if (bufferPromiseCache.has(url)) return bufferPromiseCache.get(url);
    const p = (async () => {
      const ctx = ensureAudioGraph(); if (!ctx) return null;
      try { const res = await fetch(url); if (!res.ok) return null; return await ctx.decodeAudioData(await res.arrayBuffer()); } catch { return null; }
    })();
    bufferPromiseCache.set(url, p); return p;
  }

  function playBufferWindowed(buffer, whenSec, playSec, fadeOutSec, gain = 1) {
    const ctx = ensureAudioGraph(); if (!ctx || !masterGain) return null;
    const src = ctx.createBufferSource(); src.buffer = buffer; const g = ctx.createGain();
    const endAt = whenSec + Math.max(0.05, playSec);
    g.gain.setValueAtTime(0, whenSec); g.gain.linearRampToValueAtTime(gain, whenSec + 0.01);
    g.gain.setValueAtTime(gain, Math.max(whenSec + 0.02, endAt - Math.max(0.06, fadeOutSec)));
    g.gain.linearRampToValueAtTime(0, endAt);
    src.connect(g); g.connect(masterGain); trackVoice(src, g, whenSec);
    src.start(whenSec); src.stop(endAt + 0.03); return src;
  }

  function pcFromPitch(p) { return ((p % 12) + 12) % 12; }
  function octFromPitch(p) { return Math.floor(p / 12); }
  function pitchFromPcOct(pc, oct) { return oct * 12 + pc; }
  function rangeHiPitch(startPitch, octaves, includeEndC = false) {
    let hi = startPitch + Math.max(0, Math.round(octaves)) * 12 - 1;
    if (includeEndC && pcFromPitch(startPitch) === 0) hi += 1; 
    return hi;
  }

  async function loadPitchBuffer(pitch) {
    const stem = PC_TO_STEM[(pcFromPitch(pitch) + 12) % 12];
    if (!stem) return { missingUrl: null, buffer: null };
    const url = `${AUDIO_DIR}/${stem}${octFromPitch(pitch)}.mp3`;
    const buf = await loadBuffer(url);
    return { missingUrl: buf ? null : url, buffer: buf };
  }

  async function playPitchesWindowed(pitches, playSec = 1.4) {
    await resumeAudioIfNeeded();
    const ctx = ensureAudioGraph(); if (!ctx) return false;
    const whenSec = ctx.currentTime + 0.03;
    const results = await Promise.all(pitches.map(loadPitchBuffer));
    const missing = results.find((r) => r?.missingUrl);
    if (missing) { alert(`Missing audio sample: ${missing.missingUrl}`); return false; }
    const bufs = results.map((r) => r?.buffer).filter(Boolean);
    if (!bufs.length) return false;
    const perNoteGain = 0.8 / Math.max(1, bufs.length);
    for (const b of bufs) playBufferWindowed(b, whenSec, playSec, FADE_OUT_SEC, perNoteGain);
    return true;
  }

  // -------------------- Theory helpers --------------------

  function spellPitchInKey(pitch, keyName) {
    if (pitch == null) return "—";
    const pc = pcFromPitch(pitch);
    const keyObj = KEYS.find(k => k.name === keyName);
    
    // Check if the note is strictly diatonic to dynamically apply correct spelling
    if (keyObj) {
      for (let i = 0; i < 7; i++) {
        const scalePc = (keyObj.rootPc + MAJOR_SCALE_INTERVALS[i]) % 12;
        if (scalePc === pc) {
          return keyObj.roots[i];
        }
      }
    }
    // Fallback for non-diatonic inputs
    return ACC_PCS.has(pc) ? `${PC_SHARP[pc]}/${PC_FLAT[pc]}` : PC_SHARP[pc];
  }

  function questionTitle(q) {
    return `Identify the ${q.numeral} chord in ${q.keyName} Major`;
  }

  // -------------------- Keyboard SVG --------------------
  const SVG_NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs = {}, children = []) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) { if (v !== undefined) n.setAttribute(k, String(v)); }
    for (const c of children) n.appendChild(c);
    return n;
  }

  function whiteIndexInOctave(pc) { return { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 }[pc] ?? null; }

  function buildKeyboardSvg({ startPitch, octaves, includeEndC = false, widthPx = 980, heightPx = 190, interactive = true, ariaLabel = "Keyboard", highlight = null, onKeyDown = null, theme = null }) {
    const lo = startPitch; const hi = rangeHiPitch(startPitch, octaves, includeEndC);
    const all = []; for (let p = lo; p <= hi; p++) all.push(p);

    const WHITE_W = 28, WHITE_H = 124, BLACK_W = 17, BLACK_H = 78, BORDER = 10, RADIUS = 18;
    const t = { frameFill: theme?.frameFill ?? "#fff", whiteFill: theme?.whiteFill ?? "#fff", whiteStroke: theme?.whiteStroke ?? "#222", blackFill: theme?.blackFill ?? "#111", blackStroke: theme?.blackStroke ?? "#000" };

    const whitePitches = all.filter((p) => whiteIndexInOctave(pcFromPitch(p)) != null);
    const innerW = whitePitches.length * WHITE_W;
    const outerW = innerW + BORDER * 2; const outerH = WHITE_H + BORDER * 2;

    const svg = svgEl("svg", { width: outerW, height: outerH, viewBox: `0 0 ${outerW} ${outerH}`, preserveAspectRatio: "xMidYMid meet", role: "img", "aria-label": ariaLabel });
    const style = svgEl("style");
    style.textContent = `.frame{fill:${t.frameFill};stroke:#000;stroke-width:${BORDER};rx:${RADIUS};ry:${RADIUS};} .w rect{fill:${t.whiteFill};stroke:${t.whiteStroke};stroke-width:1;} .b rect{fill:${t.blackFill};stroke:${t.blackStroke};stroke-width:1;rx:3;ry:3;} .key{cursor:${interactive?"pointer":"default"};} .hit rect{fill:var(--kbdHit)!important;} .hitOk rect{fill:var(--kbdHitOk)!important;} .hitBad rect{fill:var(--kbdHitBad)!important;} .userSel rect{fill:var(--kbdUserSel)!important;} .printHit rect{fill:#d4d4d4!important;}`;
    svg.appendChild(style);
    svg.appendChild(svgEl("rect", { x: BORDER / 2, y: BORDER / 2, width: outerW - BORDER, height: outerH - BORDER, rx: RADIUS, ry: RADIUS, class: "frame" }));

    const gW = svgEl("g"); const gB = svgEl("g"); svg.appendChild(gW); svg.appendChild(gB);
    const whiteIndexByPitch = new Map(); whitePitches.forEach((p, i) => whiteIndexByPitch.set(p, i));

    for (let i = 0; i < whitePitches.length; i++) {
      const p = whitePitches[i];
      const grp = svgEl("g", { class: `${highlight?.get(p) ? "w " + highlight.get(p) : "w"} key`, "data-pitch": String(p), tabindex: interactive ? "0" : "-1" });
      grp.appendChild(svgEl("rect", { x: BORDER + i * WHITE_W, y: BORDER, width: WHITE_W, height: WHITE_H }));
      if (interactive && onKeyDown) grp.addEventListener("pointerdown", (e) => { e.preventDefault(); onKeyDown(p, grp); });
      gW.appendChild(grp);
    }

    const leftPcByBlack = { 1: 0, 3: 2, 6: 5, 8: 7, 10: 9 };
    for (let p = lo; p <= hi; p++) {
      const pc = pcFromPitch(p); if (!ACC_PCS.has(pc)) continue;
      const leftWhitePitch = pitchFromPcOct(leftPcByBlack[pc], octFromPitch(p));
      const wi = whiteIndexByPitch.get(leftWhitePitch); if (wi == null) continue;
      const grp = svgEl("g", { class: `${highlight?.get(p) ? "b " + highlight.get(p) : "b"} key`, "data-pitch": String(p), tabindex: interactive ? "0" : "-1" });
      grp.appendChild(svgEl("rect", { x: BORDER + wi * WHITE_W + WHITE_W - BLACK_W / 2, y: BORDER, width: BLACK_W, height: BLACK_H }));
      if (interactive && onKeyDown) grp.addEventListener("pointerdown", (e) => { e.preventDefault(); onKeyDown(p, grp); });
      gB.appendChild(grp);
    }
    return svg;
  }

  function flashKeyGroup(groupEl, ms = 240) {
    if (!groupEl) return; groupEl.classList.add("hit");
    window.setTimeout(() => groupEl.classList.remove("hit"), ms);
  }

  // -------------------- Game state --------------------
  const state = { started: false, submitted: false, questions: [], questionCount: 10, createdOn: null, createdOnText: "", inputMode: INPUT_MODE.DROPDOWN };

  function clampQuestions(n) { const v = Number(n); return !Number.isFinite(v) ? 10 : Math.min(20, Math.max(1, Math.round(v))); }

  function generateQuestions(count) {
    const target = clampQuestions(count);
    const picked = [];
    const seen = new Set();
    
    while (picked.length < target) {
      const keyObj = KEYS[Math.floor(Math.random() * KEYS.length)];
      const degree = DEGREES[Math.floor(Math.random() * DEGREES.length)];
      
      // Ensure no duplicate questions
      const questionSignature = `${keyObj.name}-${degree.numeral}`;
      if (seen.has(questionSignature)) continue;
      seen.add(questionSignature);
      
      const correctRootName = keyObj.roots[degree.offset];
      const correctQuality = degree.quality;
      const correctRootPc = (keyObj.rootPc + MAJOR_SCALE_INTERVALS[degree.offset]) % 12;

      // Base octave for questions is 3 (pitch 36).
      // Max triad span is 7 semitones. Max root pitch = 60 - 7 = 53.
      let rootPitch = 36 + correctRootPc;
      if (rootPitch < 36) rootPitch += 12;
      if (rootPitch > 53) rootPitch -= 12;

      const correctPitches = degree.intervals.map(iv => rootPitch + iv);
      
      picked.push({
        id: `q${picked.length + 1}`,
        keyName: keyObj.name,
        numeral: degree.numeral,
        correctRootName,
        correctQuality,
        correctPitches,
        userRootName: null,
        userQuality: null,
        userPitches: [],
        marks: 0
      });
    }
    return picked;
  }

  function resetGameToInitial() {
    stopAllNotes(0.08); state.started = false; state.submitted = false; state.questions = [];
    state.createdOn = null; state.createdOnText = ""; state.inputMode = INPUT_MODE.DROPDOWN;
    questionsList.innerHTML = ""; resultsPanel.classList.add("hidden"); resultsSummary.textContent = "—";
    submitBtn.disabled = true; downloadTaskBtn.disabled = true; downloadScorecardBtn.disabled = true; resetBtn.disabled = false;
    quizMeta.textContent = ""; beginModal.classList.remove("hidden");
    inputModeBtn.disabled = true; syncInputModeBtnText(); updateKeyboardModeHint(); updatePageAdvice();
  }

  function startGame() {
    state.started = true; state.submitted = false; state.questions = generateQuestions(state.questionCount);
    state.createdOn = new Date(); state.createdOnText = state.createdOn.toLocaleDateString("en-GB");
    renderQuiz();
    submitBtn.disabled = false; downloadTaskBtn.disabled = false; downloadScorecardBtn.disabled = true; resetBtn.disabled = false;
    inputModeBtn.disabled = false; syncInputModeBtnText(); updateKeyboardModeHint(); beginModal.classList.add("hidden");
  }

  function updateKeyboardModeHint() {
    if (kbdModeHint) kbdModeHint.classList.toggle("hidden", state.inputMode !== INPUT_MODE.KEYBOARD);
  }
  function syncInputModeBtnText() { inputModeBtn.textContent = `Input mode: ${state.inputMode === INPUT_MODE.KEYBOARD ? "Keyboard" : "Dropdown"}`; }
  function chunkArray(arr, size) {
    const out = []; const n = Math.max(1, Math.floor(size));
    for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out;
  }

  function updatePageAdvice() {
    const qCount = clampQuestions(Number(questionCountSelect?.value ?? 10)); state.questionCount = qCount;
    const limit = state.inputMode === INPUT_MODE.KEYBOARD ? TASK_Q_PER_PAGE_KBD : TASK_Q_PER_PAGE_DROPDOWN;
    if (pageAdvice) pageAdvice.textContent = `PDF tip: ${qCount} questions → ${Math.ceil(qCount / limit)} A4 page(s), ${qCount <= limit ? `${qCount} on 1 page` : `${limit} per page`}.`;
  }

  // -------------------- Rendering --------------------
  function buildNoteSelect(selectId) {
    const sel = document.createElement("select"); sel.id = selectId;
    sel.appendChild(new Option("— select root —", ""));
    for (const opt of ROOT_NOTE_OPTIONS) sel.appendChild(new Option(opt, opt));
    return sel;
  }

  function buildQualitySelect(selectId) {
    const sel = document.createElement("select"); sel.id = selectId;
    sel.appendChild(new Option("— select quality —", ""));
    for (const opt of QUALITY_OPTIONS) sel.appendChild(new Option(opt, opt));
    return sel;
  }

  function clearQuestionAnswer(q) { q.userPitches = []; }

  function renderKeyboardInputForQuestion(q, li) {
    const wrap = document.createElement("div"); wrap.className = "qKbdWrap";
    const slots = document.createElement("div"); slots.className = "qSlots";
    const s = document.createElement("div"); s.className = "qSlot";
    const l = document.createElement("div"); l.className = "qSlotLabel"; l.textContent = "Selected Notes";
    const v = document.createElement("div"); v.className = "qSlotValue"; v.id = `${q.id}-slot`;
    v.textContent = q.userPitches.length === 0 ? "—" : q.userPitches.sort((a,b)=>a-b).map(p => spellPitchInKey(p, q.keyName)).join(" - ");
    s.appendChild(l); s.appendChild(v); slots.appendChild(s);

    const mount = document.createElement("div"); mount.className = "qKbdMount mount"; mount.id = `${q.id}-kbd-mount`;
    const btnRow = document.createElement("div"); btnRow.className = "qSlotBtnRow"; btnRow.id = `${q.id}-kbd-actions`;

    const hearBtn = document.createElement("button"); hearBtn.type = "button"; hearBtn.textContent = "Hear chord"; hearBtn.disabled = state.submitted;
    hearBtn.addEventListener("click", async () => {
      await resumeAudioIfNeeded(); stopAllNotes(0.02);
      if (q.userPitches.length > 0) await playPitchesWindowed(q.userPitches, 1.4);
    });

    const clearBtn = document.createElement("button"); clearBtn.type = "button"; clearBtn.textContent = "Clear"; clearBtn.disabled = state.submitted;
    clearBtn.addEventListener("click", () => {
      if (state.submitted) return; clearQuestionAnswer(q); renderKeyboardSlotValues(q); renderQuestionKeyboardMount(q);
    });

    btnRow.appendChild(hearBtn); btnRow.appendChild(clearBtn);
    wrap.appendChild(slots); wrap.appendChild(mount); wrap.appendChild(btnRow); li.appendChild(wrap);
    renderQuestionKeyboardMount(q, mount);
  }

  function renderKeyboardSlotValues(q) {
    const el = $(`${q.id}-slot`);
    if (el) el.textContent = q.userPitches.length === 0 ? "—" : q.userPitches.sort((a,b)=>a-b).map(p => spellPitchInKey(p, q.keyName)).join(" - ");
  }

  function renderQuestionKeyboardMount(q, mountEl = null) {
    const mount = mountEl || $(`${q.id}-kbd-mount`); if (!mount) return;
    const startPitch = pitchFromPcOct(0, Q_KBD_START_OCT);
    const hl = new Map();
    q.userPitches.forEach(p => hl.set(p, "userSel"));

    mount.innerHTML = "";
    mount.appendChild(buildKeyboardSvg({
      startPitch, octaves: Q_KBD_OCTAVES, includeEndC: Q_KBD_INCLUDE_END_C, widthPx: 880, heightPx: 165, interactive: !state.submitted, ariaLabel: "Question keyboard", highlight: hl,
      onKeyDown: async (pitch, groupEl) => {
        if (state.submitted) return; await resumeAudioIfNeeded(); stopAllNotes(0.02); await playPitchesWindowed([pitch], 0.7);
        const idx = q.userPitches.indexOf(pitch);
        if (idx > -1) q.userPitches.splice(idx, 1);
        else {
          if (q.userPitches.length < 3) q.userPitches.push(pitch);
          else { q.userPitches.shift(); q.userPitches.push(pitch); } // Keep max 3 notes
        }
        renderKeyboardSlotValues(q); renderQuestionKeyboardMount(q);
      },
    }));
  }

  function renderQuiz() {
    questionsList.innerHTML = ""; quizMeta.textContent = "";
    state.questions.forEach((q, index) => {
      const li = document.createElement("li"); li.className = "qCard"; li.dataset.qid = q.id;
      const top = document.createElement("div"); top.className = "qTop";
      const title = document.createElement("div"); title.className = "qTitle"; title.textContent = `${index + 1}. ${questionTitle(q)}`;
      const marks = document.createElement("div"); marks.className = "qMarks"; marks.id = `${q.id}-marks`; marks.textContent = "0 / 1";
      top.appendChild(title); top.appendChild(marks); li.appendChild(top);

      if (state.inputMode === INPUT_MODE.DROPDOWN) {
        const grid = document.createElement("div"); grid.className = "qGrid";
        
        const wrapRoot = document.createElement("div"); wrapRoot.className = "qField";
        const labRoot = document.createElement("label"); labRoot.setAttribute("for", `${q.id}-sel-root`); labRoot.textContent = "Root Note";
        const selRoot = buildNoteSelect(`${q.id}-sel-root`);
        selRoot.value = q.userRootName == null ? "" : String(q.userRootName); selRoot.disabled = state.submitted;
        selRoot.addEventListener("change", () => q.userRootName = selRoot.value === "" ? null : selRoot.value);
        wrapRoot.appendChild(labRoot); wrapRoot.appendChild(selRoot);

        const wrapQual = document.createElement("div"); wrapQual.className = "qField";
        const labQual = document.createElement("label"); labQual.setAttribute("for", `${q.id}-sel-qual`); labQual.textContent = "Chord Quality";
        const selQual = buildQualitySelect(`${q.id}-sel-qual`);
        selQual.value = q.userQuality == null ? "" : q.userQuality; selQual.disabled = state.submitted;
        selQual.addEventListener("change", () => q.userQuality = selQual.value === "" ? null : selQual.value);
        wrapQual.appendChild(labQual); wrapQual.appendChild(selQual);

        grid.appendChild(wrapRoot); grid.appendChild(wrapQual); li.appendChild(grid);
      } else renderKeyboardInputForQuestion(q, li);

      const feedback = document.createElement("div"); feedback.className = "qFeedback hidden"; feedback.id = `${q.id}-feedback`;
      li.appendChild(feedback); questionsList.appendChild(li);
    });
    window.__intervalsSendHeight?.();
  }

  function setSelectDisabledAll(disabled) { questionsList.querySelectorAll("select").forEach(s => s.disabled = disabled); }

  function makeMiniKeyboardBlock({ title, mountId, btnText, onPlay }) {
    const block = document.createElement("div"); block.className = "miniKbdBlock";
    const t = document.createElement("div"); t.className = "miniKbdTitle"; t.textContent = title;
    const mount = document.createElement("div"); mount.className = "mount miniMount"; mount.id = mountId;
    const btnRow = document.createElement("div"); btnRow.className = "miniBtnRow";
    const btn = document.createElement("button"); btn.type = "button"; btn.textContent = btnText; btn.addEventListener("click", onPlay);
    btnRow.appendChild(btn); block.appendChild(t); block.appendChild(mount); block.appendChild(btnRow);
    return block;
  }

  function renderMiniKeyboardsForQuestion(q) {
    const fb = $(`${q.id}-feedback`); if (!fb) return;
    fb.innerHTML = ""; fb.classList.remove("hidden");
    const row = document.createElement("div"); row.className = "qFeedbackRow";

    if (state.inputMode === INPUT_MODE.KEYBOARD) {
      const miniStartPitch = pitchFromPcOct(0, MINI_KBD_START_OCT);
      const answeredMap = new Map();
      
      // Highlight correctly regardless of the octave the user chose
      const correctPcs = new Set(q.correctPitches.map(pcFromPitch));
      q.userPitches.forEach(p => {
        answeredMap.set(p, correctPcs.has(pcFromPitch(p)) ? "hitOk" : "hitBad");
      });
      
      const correctMap = new Map();
      q.correctPitches.forEach(p => correctMap.set(p, "hitOk"));

      const answeredMountId = `${q.id}-mini-answered`; const correctMountId = `${q.id}-mini-correct`;
      row.appendChild(makeMiniKeyboardBlock({ title: "Your answer", mountId: answeredMountId, btnText: "Hear Answer", onPlay: async () => { if (q.userPitches.length) await playPitchesWindowed(q.userPitches, 1.6); } }));
      row.appendChild(makeMiniKeyboardBlock({ title: "Correct answer", mountId: correctMountId, btnText: "Hear Correct", onPlay: async () => { await playPitchesWindowed(q.correctPitches, 1.6); } }));
      fb.appendChild(row);

      const answeredMount = $(answeredMountId); const correctMount = $(correctMountId);
      if (answeredMount) answeredMount.appendChild(buildKeyboardSvg({ startPitch: miniStartPitch, octaves: MINI_KBD_OCTAVES, includeEndC: MINI_KBD_INCLUDE_END_C, widthPx: 520, heightPx: 120, interactive: false, ariaLabel: "Answered notes keyboard", highlight: answeredMap }));
      if (correctMount) correctMount.appendChild(buildKeyboardSvg({ startPitch: miniStartPitch, octaves: MINI_KBD_OCTAVES, includeEndC: MINI_KBD_INCLUDE_END_C, widthPx: 520, heightPx: 120, interactive: false, ariaLabel: "Correct notes keyboard", highlight: correctMap }));
    }

    const line = document.createElement("div"); line.className = "qAnswerLine";
    const okClass = q.marks === 1 ? "ok" : "bad";
    
    let chosenText, correctText;
    if (state.inputMode === INPUT_MODE.KEYBOARD) {
      chosenText = q.userPitches.length === 0 ? "—" : q.userPitches.sort((a,b)=>a-b).map(p => spellPitchInKey(p, q.keyName)).join(", ");
      correctText = q.correctPitches.map(p => spellPitchInKey(p, q.keyName)).join(", ");
    } else {
      chosenText = (!q.userRootName || !q.userQuality) ? "—" : `${q.userRootName} ${q.userQuality}`;
      correctText = `${q.correctRootName} ${q.correctQuality}`;
    }

    line.innerHTML = `<span class="${okClass}">Marks: <strong>${q.marks} / 1</strong></span><br>Your answer: <strong>${chosenText}</strong><br>Correct: <strong>${correctText}</strong>`;
    fb.appendChild(line);
  }

  function markAll() {
    state.submitted = true; setSelectDisabledAll(true); submitBtn.disabled = true; inputModeBtn.disabled = true;
    let total = 0; const max = state.questions.length;

    for (const q of state.questions) {
      if (state.inputMode === INPUT_MODE.KEYBOARD) {
        // Grade purely based on matching the required pitch classes (ignoring octave)
        const correctPcs = new Set(q.correctPitches.map(pcFromPitch));
        const userPcs = new Set(q.userPitches.map(pcFromPitch));
        
        // They must select exactly 3 distinct pitch classes, and all must belong to the correct chord
        const isCorrect = q.userPitches.length === 3 && 
                          userPcs.size === 3 && 
                          [...userPcs].every(pc => correctPcs.has(pc));
        q.marks = isCorrect ? 1 : 0;
      } else {
        q.marks = (q.userRootName === q.correctRootName && q.userQuality === q.correctQuality) ? 1 : 0;
      }
      total += q.marks;

      const marksEl = $(`${q.id}-marks`); if (marksEl) marksEl.textContent = `${q.marks} / 1`;
      renderMiniKeyboardsForQuestion(q);
      if (state.inputMode === INPUT_MODE.KEYBOARD) {
        const actions = $(`${q.id}-kbd-actions`); if (actions) actions.remove();
        const mount = $(`${q.id}-kbd-mount`); if (mount) mount.remove();
      }
    }
    resultsSummary.innerHTML = `Total: <strong>${total} / ${max}</strong><br>Percentage: <strong>${Math.round((total / max) * 1000) / 10}%</strong>`;
    resultsPanel.classList.remove("hidden"); downloadScorecardBtn.disabled = false; window.__intervalsSendHeight?.();
  }

  // -------------------- PDF helpers --------------------
  function addCanvasToPdfPageCentered({ canvas, pdf, marginPt }) {
    const pageW = pdf.internal.pageSize.getWidth(); const pageH = pdf.internal.pageSize.getHeight();
    const usableW = pageW - marginPt * 2; const usableH = pageH - marginPt * 2;
    const scale = Math.min(usableW / canvas.width, usableH / canvas.height);
    const drawW = canvas.width * scale; const drawH = canvas.height * scale;
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH);
  }

  async function renderHtmlPagesToPdf({ hostEl, pages, filename }) {
    const { jsPDF } = window.jspdf; const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    hostEl.innerHTML = ""; hostEl.classList.remove("hidden");
    for (let i = 0; i < pages.length; i++) {
      hostEl.innerHTML = ""; hostEl.appendChild(pages[i]);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = await window.html2canvas(hostEl, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      if (i > 0) pdf.addPage("a4", "portrait");
      addCanvasToPdfPageCentered({ canvas, pdf, marginPt: PDF_MARGIN_PT });
    }
    pdf.save(filename); hostEl.classList.add("hidden"); hostEl.innerHTML = "";
  }

  function buildTaskSheetPages() {
    const totalQ = state.questions.length;
    const limit = state.inputMode === INPUT_MODE.KEYBOARD ? TASK_Q_PER_PAGE_KBD : TASK_Q_PER_PAGE_DROPDOWN;
    const chunks = chunkArray(state.questions, limit);

    return chunks.map((chunk, pageIndex) => {
      const page = document.createElement("div"); 
      page.className = "printPage";
      page.style.position = "relative";

      const titleImg = document.createElement("img"); titleImg.className = "sheetTitleImage"; titleImg.src = "images/titledownload.png"; titleImg.alt = "Diatonic Chords";
      const title = document.createElement("div"); title.className = "sheetTitle"; title.textContent = "Name: .........................................        Date: ...................";
      const list = document.createElement("ol"); list.className = "sheetList";

      if (state.inputMode === INPUT_MODE.DROPDOWN) {
        chunk.forEach((q, localIdx) => {
          const item = document.createElement("li"); item.className = "sheetQ";
          const qname = document.createElement("div"); qname.className = "sheetQName"; qname.textContent = `${pageIndex * limit + localIdx + 1}. ${questionTitle(q)}`;
          const row = document.createElement("div"); row.className = "sheetLineRow";
          const box = document.createElement("div"); box.className = "sheetLine";
          box.innerHTML = `<span>Chord:</span> <span class="dots">..............................................................</span>`;
          row.appendChild(box);
          item.appendChild(qname); item.appendChild(row); list.appendChild(item);
        });
      } else {
        const printStartPitch = pitchFromPcOct(0, TASK_KBD_START_OCT);
        chunk.forEach((q, localIdx) => {
          const item = document.createElement("li"); item.className = "sheetQ";
          const qname = document.createElement("div"); qname.className = "sheetQName"; qname.textContent = `${pageIndex * limit + localIdx + 1}. ${questionTitle(q)}`;
          const kbdBox = document.createElement("div"); kbdBox.className = "sheetKbd";
          const mount = document.createElement("div"); mount.className = "mount";
          mount.appendChild(buildKeyboardSvg({ startPitch: printStartPitch, octaves: TASK_KBD_OCTAVES, includeEndC: TASK_KBD_INCLUDE_END_C, widthPx: 700, heightPx: 150, interactive: false, ariaLabel: "Printable keyboard", theme: { frameFill: "#fff", whiteFill: "#fff", whiteStroke: "#000", blackFill: "#fff", blackStroke: "#000" } }));
          kbdBox.appendChild(mount); item.appendChild(qname); item.appendChild(kbdBox); list.appendChild(item);
        });
      }

      page.appendChild(titleImg); page.appendChild(title); 
      
      const hint = document.createElement("div"); hint.className = "sheetHint"; 
      hint.textContent = state.inputMode === INPUT_MODE.KEYBOARD ? "Colour in / mark the 3 notes of the correct chord on the keyboards for each question." : "Write the root note and quality of the correct chord on the dotted line for each question.";
      page.appendChild(hint); 
      
      page.appendChild(list); 

      const footer = document.createElement("div");
      footer.style.cssText = "position: absolute; bottom: 0px; left: 0; right: 0; text-align: center; font-size: 12px; opacity: 0.8;";
      footer.textContent = `${totalQ} questions • Page ${pageIndex + 1} / ${chunks.length}`;
      page.appendChild(footer);

      return page;
    });
  }

  async function downloadTaskSheetPdf() {
    if (!state.started || !state.questions.length) return;
    const fileStamp = new Date().toISOString().slice(0, 10);
    await renderHtmlPagesToPdf({ hostEl: taskSheetTemplate, pages: buildTaskSheetPages(), filename: `Diatonic Chords Task Sheet (${fileStamp}).pdf` });
  }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c])); }

  function buildScorecardPages(playerName, total, max) {
    const loadedAt = state.createdOnText ? `Created On: ${state.createdOnText}` : "";
    const totalQ = state.questions.length;
    const chunks = chunkArray(state.questions, 24);

    return chunks.map((chunk, pageIndex) => {
      const page = document.createElement("div"); page.className = "printPage";
      const titleImg = document.createElement("img"); titleImg.className = "sheetTitleImage"; titleImg.src = "images/titledownload.png"; titleImg.alt = "Diatonic Chords";
      const title = document.createElement("div"); title.className = "sheetTitle"; title.textContent = "Diatonic Chords — Scorecard";
      const meta = document.createElement("div"); meta.className = "sheetMeta"; meta.textContent = `${loadedAt ? loadedAt + " • " : ""}${totalQ} questions • Page ${pageIndex + 1} / ${chunks.length}`;
      page.appendChild(titleImg); page.appendChild(title); page.appendChild(meta);

      if (pageIndex === 0) {
        const top = document.createElement("div"); top.className = "sheetQ";
        top.style.marginBottom = "10px";
        top.innerHTML = `<div class="sheetQName">Name: ${escapeHtml(playerName)}</div><div style="font-weight:900;">Score: ${total} / ${max} (${Math.round((total / max) * 1000) / 10}%)</div>`;
        page.appendChild(top);
      }

      const list = document.createElement("ol"); list.className = "sheetList";
      const startIdx = pageIndex * 24;
      chunk.forEach((q, localIdx) => {
        const idx = startIdx + localIdx;
        const item = document.createElement("li"); item.className = "sheetQ";
        let chosen, correct;
        if (state.inputMode === INPUT_MODE.KEYBOARD) {
          chosen = q.userPitches.length === 0 ? "—" : q.userPitches.sort((a,b)=>a-b).map(p => spellPitchInKey(p, q.keyName)).join(", ");
          correct = q.correctPitches.map(p => spellPitchInKey(p, q.keyName)).join(", ");
        } else {
          chosen = (!q.userRootName || !q.userQuality) ? "—" : `${q.userRootName} ${q.userQuality}`;
          correct = `${q.correctRootName} ${q.correctQuality}`;
        }
        item.innerHTML = `
          <div class="sheetQName">${idx + 1}. ${questionTitle(q)} — ${q.marks} / 1</div>
          <div style="font-weight:800; font-size:12px; opacity:.9; line-height:1.45;">
            Your answer: <strong>${escapeHtml(chosen)}</strong><br>
            Correct: <strong>${escapeHtml(correct)}</strong>
          </div>`;
        list.appendChild(item);
      });
      page.appendChild(list); return page;
    });
  }

  async function downloadScorecardPdf() {
    if (!state.submitted) { alert("Submit your answers first."); return; }
    const prev = localStorage.getItem("diatonic_player_name") || "";
    const name = (window.prompt("Enter your name for the scorecard:", prev) ?? "").trim();
    const playerName = name || "Player";
    if (name) localStorage.setItem("diatonic_player_name", name);
    const total = state.questions.reduce((a, q) => a + (q.marks || 0), 0);
    const fileStamp = new Date().toISOString().slice(0, 10);
    await renderHtmlPagesToPdf({ hostEl: scorecardTemplate, pages: buildScorecardPages(playerName, total, state.questions.length), filename: `Diatonic Chords Scorecard (${playerName}) (${fileStamp}).pdf` });
  }

  function initTopKeyboard() {
    topKeyboardMount.innerHTML = "";
    topKeyboardMount.appendChild(buildKeyboardSvg({
      startPitch: pitchFromPcOct(0, KBD_START_OCT), octaves: KBD_OCTAVES, widthPx: 1100, heightPx: 220, interactive: true, ariaLabel: "Interactive keyboard",
      onKeyDown: async (pitch, groupEl) => { await resumeAudioIfNeeded(); stopAllNotes(0.02); await playPitchesWindowed([pitch], 0.9); flashKeyGroup(groupEl, 260); },
    }));
  }

  function bindEvents() {
    questionCountSelect?.addEventListener("change", updatePageAdvice);
    beginBtn.addEventListener("click", async () => { playUiSound("select1.mp3"); await resumeAudioIfNeeded(); startGame(); });
    infoBtn.addEventListener("click", () => { playUiSound("select1.mp3"); infoModal.classList.remove("hidden"); });
    infoOk.addEventListener("click", () => { playUiSound("back1.mp3"); infoModal.classList.add("hidden"); });
    infoModal.addEventListener("click", (e) => { if (e.target === infoModal) infoModal.classList.add("hidden"); });
    inputModeBtn.addEventListener("click", () => {
      if (!state.started || state.submitted) return;
      playUiSound("select1.mp3");
      state.inputMode = state.inputMode === INPUT_MODE.DROPDOWN ? INPUT_MODE.KEYBOARD : INPUT_MODE.DROPDOWN;
      syncInputModeBtnText(); updateKeyboardModeHint(); renderQuiz();
    });
    downloadTaskBtn.addEventListener("click", () => { playUiSound("select1.mp3"); downloadTaskSheetPdf(); });
    downloadScorecardBtn.addEventListener("click", () => { playUiSound("select1.mp3"); downloadScorecardPdf(); });
    submitBtn.addEventListener("click", () => { if (!state.started || state.submitted) return; markAll(); });
    resetBtn.addEventListener("click", () => { playUiSound("select1.mp3"); resetGameToInitial(); });
    resetBtn2.addEventListener("click", () => { playUiSound("select1.mp3"); resetGameToInitial(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !infoModal.classList.contains("hidden")) infoModal.classList.add("hidden"); });
  }

  function init() { setupIframeAutoHeight(); initTopKeyboard(); bindEvents(); updatePageAdvice(); resetGameToInitial(); }
  init();
})();