/* ==========================================================================
   TAJEMSTVÍ STARÉHO VODNÍHO MLÝNA – Herní logika (4. třída + 3. třída)
   ========================================================================== */

const SHEETS_API_URL =
  "https://script.google.com/macros/s/AKfycbzY0j5uu8l4lt_9fe27_0h5uXV-FxHE_HVaiBjB13b5CFvBn99YKmDzfSET6CEPd-Qcrw/exec";

// Platné přístupové kódy jako záložní varianta bez internetu (prázdné pole [] = nepoužívat)
const VALID_ACCESS_CODES = [];

/* === KÓDY STANOVIŠŤ === */
const stationCodes = { 1: "6", 2: "2", 3: "8", 4: "5", 5: "1" };
const FINAL_CODE = "62851";

/* === STAV HRY === */
const state = {
  playerName: "Mlynářský učeň",
  classCode: "",
  sessionId: "",
  mode: "standard",
  startTime: 0,
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na kterékoliv ze 5 stanovišť na mapě mlýna a získej všechny číslice kódu k truhle!",
  soundOn: true,
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  hintsUsed: 0,
  hintsByStation: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  hintDetails: [],
  resultsSent: false,
};

function updatePlayCounterUI(count) {
  const text = `🎮 Odehráno celkem: ${count}×`;
  const loginCounter = document.getElementById("global-play-counter");
  const hubCounter = document.getElementById("hub-play-counter");
  if (loginCounter) loginCounter.textContent = text;
  if (hubCounter) hubCounter.textContent = text;
}

async function loadGlobalPlayCounter() {
  const localFallback = Number(localStorage.getItem("mlyn_play_count") || "0");
  updatePlayCounterUI(localFallback);

  if (!SHEETS_API_URL) return;

  try {
    const res = await fetch(`${SHEETS_API_URL}?action=stats`);
    const data = await res.json();
    if (data && typeof data.totalPlays === "number") {
      localStorage.setItem("mlyn_play_count", String(data.totalPlays));
      updatePlayCounterUI(data.totalPlays);
    }
  } catch (_) {}
}

function trackGamePlay(modeName) {
  const storageKey = "mlyn_play_count";
  const currentCount = Number(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, String(currentCount));
  updatePlayCounterUI(currentCount);

  if (!SHEETS_API_URL) return;
  const modeLabel =
    modeName === "easy"
      ? "Po L – 3. třída (základní)"
      : "Po L – 4. třída (rozšířená)";

  fetch(SHEETS_API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      event: "start_game",
      sessionId: state.sessionId,
      code: state.classCode || "Volná hra",
      name: state.playerName,
      modeLabel: modeLabel,
    }),
  }).catch(() => {});
}

/* === ZVUKOVÉ EFEKTY (Web Audio API) === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration,
  );
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playSuccess() {
  playTone(523.25, "triangle", 0.14);
  setTimeout(() => playTone(659.25, "triangle", 0.14), 120);
  setTimeout(() => playTone(783.99, "triangle", 0.25), 240);
}

function playError() {
  playTone(210, "sawtooth", 0.25);
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = state.soundOn ? "🔊" : "🔇";
}

function recordMistake(detail) {
  state.mistakes++;
  if (state.currentStation >= 1 && state.currentStation <= 5) {
    state.mistakesByStation[state.currentStation] =
      (state.mistakesByStation[state.currentStation] || 0) + 1;
  }
  if (detail) {
    state.mistakeDetails.push(
      `[${state.currentStation || "Truhla"}] ${detail}`,
    );
  }
  sendResultsToSheets(false); // <-- opravený název funkce pro hru po L
}

/* === PŘIHLÁŠENÍ KÓDEM A VÝBĚR HRY === */
async function verifyCodeAndOpenHub() {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document
    .getElementById("class-code")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("login-error");
  const loginBtn = document.querySelector("#screen-login .btn-primary");

  if (!codeInput) {
    if (errEl) {
      errEl.textContent = "Zadej prosím přístupový kód od paní učitelky.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) errEl.classList.add("hidden");

  if (SHEETS_API_URL) {
    if (loginBtn) {
      loginBtn.disabled = true;
      loginBtn.textContent = "Ověřuji kód... ⏳";
    }

    try {
      const url = `${SHEETS_API_URL}?action=check&code=${encodeURIComponent(codeInput)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!data.valid) {
        if (errEl) {
          errEl.textContent =
            data.message || "Neplatný přístupový kód. Zkontroluj překlepy.";
          errEl.classList.remove("hidden");
        }
        return;
      }

      if (!nameInput && data.name) {
        document.getElementById("player-name").value = data.name;
      }
    } catch (e) {
      if (errEl) {
        errEl.textContent =
          "Nepodařilo se spojit se serverem pro ověření kódu. Zkontroluj připojení k internetu.";
        errEl.classList.remove("hidden");
      }
      return;
    } finally {
      if (loginBtn) {
        loginBtn.disabled = false;
        loginBtn.textContent = "Pokračovat k výběru hry 🔑";
      }
    }
  } else if (
    VALID_ACCESS_CODES.length > 0 &&
    !VALID_ACCESS_CODES.includes(codeInput)
  ) {
    if (errEl) {
      errEl.textContent =
        "Tento přístupový kód není platný. Zkontroluj překlepy.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  const finalName = document.getElementById("player-name").value.trim();
  state.playerName = finalName || "Mlynářský učeň";
  state.classCode = codeInput;

  sessionStorage.setItem(
    "mlyn_auth",
    JSON.stringify({
      playerName: state.playerName,
      classCode: state.classCode,
    }),
  );

  openHubScreen();
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");

  const vodnikWidget = document.getElementById("vodnik-widget");
  if (vodnikWidget) vodnikWidget.classList.add("hidden");

  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge) {
    hubBadge.textContent = `👤 ${state.playerName} • Kód: ${state.classCode}`;
  }

  document.getElementById("screen-hub").classList.remove("hidden");
}

function logoutToLogin() {
  sessionStorage.removeItem("mlyn_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.mistakes = 0;
  state.mistakeDetails = [];
  state.mistakesByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.hintsUsed = 0;
  state.hintsByStation = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.hintDetails = [];
  state.resultsSent = false;

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      const chk = pin.querySelector(".pin-check");
      if (chk) chk.classList.add("hidden");
    }
    const digitEl = document.getElementById(`digit-${i}`);
    if (digitEl) {
      digitEl.textContent = "?";
      digitEl.classList.remove("unlocked");
    }
  }

  const chestPin = document.getElementById("pin-chest");
  if (chestPin) {
    chestPin.classList.add("locked");
    chestPin.classList.remove("ready");
  }
}

function launchEscapeGame(mode = "standard") {
  state.mode = mode;
  resetGameProgress();
  state.sessionId = `esc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`; // <-- přidat tento řádek
  trackGamePlay(mode);
  state.startTime = Date.now();

  const titleEl = document.querySelector(".game-title");
  if (titleEl) {
    const gradeLabel = mode === "easy" ? "3. třída" : "4. třída";
    titleEl.innerHTML = `
      <img src="ikona_vodnik.png" alt="Mlýn" class="title-icon" />
      Tajemství starého vodního mlýna (${gradeLabel})
    `;
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = state.classCode
      ? `${state.playerName} (${state.classCode})`
      : state.playerName;
  }

  const soundBtn = document.getElementById("btn-sound");
  if (soundBtn) {
    soundBtn.textContent = state.soundOn ? "🔊" : "🔇";
  }

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");

  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.remove("hidden");

  showMap();
  playSuccess();
}

/* === OPUŠTĚNÍ ROZEHRANÉ HRY ZPĚT NA VÝBĚR === */
function confirmLeaveGame() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.remove("hidden");
}

function closeLeaveModal() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.add("hidden");
}

function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === NAVIGACE MEZI OBRAZOVKAMI === */
function showMap() {
  state.currentStation = 0;
  state.currentHint =
    "Klikni na kterékoliv ze 5 stanovišť na mapě mlýna. Za každé splněné stanoviště se ti nahoře odemkne jedna číslice kódu k truhle!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");

  const backBtn = document.getElementById("btn-back-map");
  const vodnikWidget = document.getElementById("vodnik-widget");
  if (vodnikWidget) vodnikWidget.classList.remove("hidden");

  const bubble = document.getElementById("vodnik-bubble");
  if (bubble) bubble.classList.add("hidden");
  if (backBtn) backBtn.classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        const chk = pin.querySelector(".pin-check");
        if (chk) chk.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  const hintEl = document.getElementById("klapac-hint");

  if (count === 5) {
    if (chestPin) {
      chestPin.classList.remove("locked");
      chestPin.classList.add("ready");
    }
    if (chestLabel) chestLabel.textContent = "🔓 Odemknout poklad! (5/5)";
    if (hintEl)
      hintEl.textContent =
        "Hurá! Máš všech 5 číslic kódu (6-2-8-5-1). Klikni na truhlu s pokladem a odemkni ji!";
  } else {
    if (chestLabel)
      chestLabel.textContent = `🔒 Truhla s pokladem (${count}/5)`;
  }
}

function completeStation(id) {
  state.completed[id] = true;
  const digitEl = document.getElementById(`digit-${id}`);
  if (digitEl) {
    digitEl.textContent = stationCodes[id];
    digitEl.classList.add("unlocked");
  }
  playSuccess();

  const box = document.getElementById("station-feedback");
  if (box) {
    box.innerHTML = `
      <div>🎉 Výborně! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu k truhle!</div>
      <button class="btn-primary" style="margin-top: 12px;" onclick="showMap()">Pokračovat na mapu mlýna ➡</button>
    `;
    box.className = "feedback-box ok";
    box.classList.remove("hidden");
  }
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.textContent = text;
  box.className = "feedback-box " + (isOk ? "ok" : "err");
  box.classList.remove("hidden");
}

/* === OTEVŘENÍ JEDNOTLIVÝCH STANOVIŠŤ === */
const stationConfigs = {
  1: {
    title: "1. Zrcadlová síň",
    desc: "Klikni na kouzelné zrcadlo se správně napsaným slovem do věty.",
    bg: "mlyn_zrcadla.jpg",
  },
  2: {
    title: "2. Truhličky pokladů",
    descEasy:
      "Roztřiď kartičky se slovy do správné truhličky (nebo chytáky do koše)!",
    desc: "Přetáhni každou kartičku se slovem myší (nebo prstem) do správné truhličky!",
    bg: "mlyn_pytle.jpg",
  },
  3: {
    title: "3. Bludiště mezi pytli mouky",
    desc: "Vyber správnou větu na rozcestí a doveď mlynáře k pokladu!",
    bg: "mlyn_puda.jpg",
  },
  4: {
    title: "4. Mlynářova účetní kniha",
    descEasy:
      "V každém dopise jsou 3 pravopisné chyby. Klikni na chybně napsaná slova a dopis zkontroluj!",
    desc: "V zápisu jsou 4 pravopisné chyby. Klikni přímo na chybně napsaná slova a oprav je!",
    bg: "mlyn_stul.jpg",
  },
  5: {
    title: "5. Moučná váha",
    descEasy: "Vyvaž misku správným pytlem mouky podle hádanky.",
    desc: "Vyvaž misku správným závažím podle hádanky.",
    bg: "mlyn_vaha.jpg",
  },
};

function openStation(id) {
  state.currentStation = id;
  const backBtn = document.getElementById("btn-back-map");
  const vodnikWidget = document.getElementById("vodnik-widget");
  if (vodnikWidget) vodnikWidget.classList.remove("hidden");

  const bubble = document.getElementById("vodnik-bubble");
  if (bubble) bubble.classList.add("hidden");

  if (backBtn) backBtn.classList.remove("invisible-slot");
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent =
    state.mode === "easy" && cfg.descEasy ? cfg.descEasy : cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('${cfg.bg}')`;

  const body = document.getElementById("station-body");
  body.innerHTML = "";

  if (id === 1) renderMirrors(body);
  if (id === 2) renderChests(body);
  if (id === 3) renderMaze(body);
  if (id === 4) renderBook(body);
  if (id === 5) renderScale(body);
}

/* === MINIHRA 1: ZRCADLOVÁ SÍŇ (3. TŘÍDA: 6 VĚT / 4. TŘÍDA: 10 VĚT) === */
function renderMirrors(container) {
  const easyQuestions = [
    {
      sentence: "Na podzim začalo ze stromů opadávat ___.",
      options: ["listí", "lystí"],
      correct: "listí",
      hint: "Slovo „listí“ (od slova list) není vyjmenované slovo po L, proto píšeme měkké I.",
    },
    {
      sentence: "Z dálky bylo v lese ___ veselé zpívání ptáků.",
      options: ["slíšet", "slyšet"],
      correct: "slyšet",
      hint: "„Slyšet“ je hned první vyjmenované slovo po L, proto píšeme tvrdé Y.",
    },
    {
      sentence: "Na obloze se během bouřky silně ___.",
      options: ["blýská", "blíská"],
      correct: "blýská",
      hint: "Slovo „blýskat se“ patří mezi vyjmenovaná slova po L, proto píšeme tvrdé Ý.",
    },
    {
      sentence: "V zimě jsme sjížděli kopec na nových ___.",
      options: ["lyžích", "ližích"],
      correct: "lyžích",
      hint: "Slovo „lyže“ je vyjmenované slovo po L, proto ve slově „lyžích“ píšeme tvrdé Y.",
    },
    {
      sentence: "Včely na rozkvetlé louce sbírají sladký ___.",
      options: ["pyl", "pil"],
      correct: "pyl",
      hint: "Květový „pyl“ je vyjmenované slovo po L (tvrdé Y), zatímco „pil“ je od slova pít vodu (měkké I).",
    },
    {
      sentence: "Mlynář začal v mlýnici ___ čerstvé obilí.",
      options: ["mlít", "mlýt"],
      correct: "mlít",
      hint: "Pozor na chyták! Stavba je „mlýn“ (tvrdé Ý), ale činnost „mlít“ obilí se píše s měkkým Í!",
    },
  ];

  const standardQuestions = [
    {
      sentence: "Na podzim začalo ze stromů opadávat ___.",
      options: ["listí", "lystí"],
      correct: "listí",
      hint: "Slovo „listí“ (od slova list) není vyjmenované slovo po L, proto píšeme měkké I.",
    },
    {
      sentence: "Mlynář začal v mlýnici ___ čerstvé obilí.",
      options: ["mlít", "mlýt"],
      correct: "mlít",
      hint: "Pozor na chyták! Stavba je „mlýn“ (tvrdé Ý), ale činnost „mlít“ obilí se píše s měkkým Í!",
    },
    {
      sentence: "Na obloze se během bouřky silně ___.",
      options: ["blýská", "blíská"],
      correct: "blýská",
      hint: "Slovo „blýskat se“ patří mezi vyjmenovaná slova po L, proto píšeme tvrdé Ý.",
    },
    {
      sentence: "V zimě jsme sjížděli kopec na nových ___.",
      options: ["lyžích", "ližích"],
      correct: "lyžích",
      hint: "Slovo „lyže“ je vyjmenované slovo po L, proto ve slově „lyžích“ píšeme tvrdé Y.",
    },
    {
      sentence: "V neděli jsme navštívili sousední ___ vesnici.",
      options: ["blízkou", "blýzkou"],
      correct: "blízkou",
      hint: "„Blízká“ znamená nedaleko (od slova blízko) – není to vyjmenované slovo, píšeme měkké Í.",
    },
    {
      sentence: "Včely na rozkvetlé louce sbírají sladký ___.",
      options: ["pyl", "pil"],
      correct: "pyl",
      hint: "Květový „pyl“ je vyjmenované slovo po L (tvrdé Y), zatímco „pil“ je od slova pít vodu (měkké I).",
    },
    {
      sentence: "Žíznivý poutník u studánky rychle ___ čistou vodu.",
      options: ["pyl", "pil"],
      correct: "pil",
      hint: "Poutník vodu „pil“ (od slova pít) – píšeme měkké I, květový „pyl“ se píše s tvrdým Y.",
    },
    {
      sentence: "Na zahradě jsme na podzim vytáhli dřevěný ___ na jablka.",
      options: ["lys", "lis"],
      correct: "lis",
      hint: "Zařízení na lisování ovoce je „lis“ (měkké I). Tvrdé Y píšeme jen ve slově „lysý“ (holý, bez vlasů).",
    },
    {
      sentence: "Starý mlynář má na hlavě už velkou ___ pleš.",
      options: ["lysou", "lisou"],
      correct: "lysou",
      hint: "„Lysý“ (holý, bez vlasů nebo listí) je vyjmenované slovo po L, proto píšeme tvrdé Y.",
    },
    {
      sentence: "Z dálky bylo v lese ___ veselé zpívání ptáků.",
      options: ["slíšet", "slyšet"],
      correct: "slyšet",
      hint: "„Slyšet“ je hned první vyjmenované slovo po L, proto píšeme tvrdé Y.",
    },
  ];

  const questions = state.mode === "easy" ? easyQuestions : standardQuestions;
  let idx = 0;

  function draw() {
    const q = questions[idx];
    state.currentHint = q.hint;
    container.innerHTML = `
      <div class="mirror-sentence-box">
        <div class="step-counter">Slovo ${idx + 1} z ${questions.length}</div>
        <div>${q.sentence}</div>
      </div>
      <div class="mirrors-row">
        ${q.options.map((opt) => `<button class="oval-mirror" data-val="${opt}">${opt}</button>`).join("")}
      </div>
    `;
    container.querySelectorAll(".oval-mirror").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.val === q.correct) {
          playSuccess();
          idx++;
          if (idx < questions.length) {
            document.getElementById("station-feedback").classList.add("hidden");
            draw();
          } else {
            completeStation(1);
          }
        } else {
          recordMistake(`zvolil „${btn.dataset.val}“ místo „${q.correct}“`);
          playError();
          showFeedback(
            "Tohle zrcadlo klame! Zkus druhé zrcadlo (nebo klikni na vodníka vpravo dole).",
            false,
          );
        }
      };
    });
  }
  draw();
}

/* === MINIHRA 2: TRUHLIČKY POKLADŮ (3. TŘÍDA: 1 KOLO / 4. TŘÍDA: 2 KOLA) === */
function renderChests(container) {
  const easyRounds = [
    {
      title: "Základní slova po L",
      chests: [
        { id: "MLYN", title: "1. MLÝN", items: [] },
        { id: "SLYSET", title: "2. SLYŠET", items: [] },
        { id: "BLYSKAT", title: "3. BLÝSKAT SE", items: [] },
        { id: "LYZE", title: "4. LYŽE", items: [] },
        { id: "PYL", title: "5. PYL", items: [] },
      ],
      words: [
        {
          text: "mlynář",
          target: "MLYN",
          hint: "„mlynář“ pracuje ve mlýně → patří do truhličky MLÝN.",
        },
        {
          text: "sluch",
          target: "SLYSET",
          hint: "„sluch“ je smysl, kterým slyšíme → patří do truhličky SLYŠET.",
        },
        {
          text: "blesk",
          target: "BLYSKAT",
          hint: "„blesk“ je příbuzné ke slovu BLÝSKAT SE.",
        },
        {
          text: "lyžař",
          target: "LYZE",
          hint: "„lyžař“ jezdí na lyžích → patří do truhličky LYŽE.",
        },
        {
          text: "opylovat",
          target: "PYL",
          hint: "Včela „opyluje“ květy pylem → patří do truhličky PYL.",
        },
        {
          text: "mlít (obilí)",
          target: "TRAP",
          hint: "Chyták! Činnost „mlít“ obilí se píše s Í a nepatří do truhličky MLÝN → hoď ji do koše!",
        },
        {
          text: "lípa",
          target: "TRAP",
          hint: "Chyták! Strom „lípa“ (měkké Í) nepatří k žádné z 5 truhliček → hoď ho do koše!",
        },
      ],
    },
  ];

  const standardRounds = [
    {
      title: "1. část: Základní slova ve mlýně",
      chests: [
        { id: "MLYN", title: "1. MLÝN", items: [] },
        { id: "BLYSKAT", title: "2. BLÝSKAT SE", items: [] },
        { id: "SLYSET", title: "3. SLYŠET", items: [] },
        { id: "PLYNOUT", title: "4. PLYNOUT", items: [] },
        { id: "LYSY", title: "5. LYSÝ", items: [] },
      ],
      words: [
        {
          text: "mlynář",
          target: "MLYN",
          hint: "„mlynář“ pracuje ve mlýně → patří do truhličky MLÝN.",
        },
        {
          text: "mlýnice",
          target: "MLYN",
          hint: "„mlýnice“ je místnost ve mlýně → patří do truhličky MLÝN.",
        },
        {
          text: "blesk",
          target: "BLYSKAT",
          hint: "„blesk“ je příbuzné ke slovu BLÝSKAT SE (i když se píše s E).",
        },
        {
          text: "blýskavice",
          target: "BLYSKAT",
          hint: "„blýskavice“ (bouřka s blesky) patří do truhličky BLÝSKAT SE.",
        },
        {
          text: "sluch",
          target: "SLYSET",
          hint: "„sluch“ je smysl, kterým slyšíme → patří do truhličky SLYŠET.",
        },
        {
          text: "neslyšící",
          target: "SLYSET",
          hint: "„neslyšící“ souvisí se sluchem → patří do truhličky SLYŠET.",
        },
        {
          text: "plynulý",
          target: "PLYNOUT",
          hint: "„plynulý“ (hladce plynoucí) patří do truhličky PLYNOUT.",
        },
        {
          text: "plyn",
          target: "PLYNOUT",
          hint: "„plyn“ je příbuzné slovo ke slovu PLYNOUT.",
        },
        {
          text: "lysina",
          target: "LYSY",
          hint: "„lysina“ je holé místo bez vlasů či stromů → patří do truhličky LYSÝ.",
        },
        {
          text: "lyska (pták)",
          target: "LYSY",
          hint: "Vodní pták „lyska“ má na čele bílou lysinu → patří do truhličky LYSÝ.",
        },
        {
          text: "mlít (obilí)",
          target: "TRAP",
          hint: "Chyták! Činnost „mlít“ obilí není příbuzná se stavbou mlýn (píše se s Í) → patří do koše!",
        },
        {
          text: "blízký",
          target: "TRAP",
          hint: "Chyták! „blízký“ znamená nedaleko (od slova blízko, měkké Í) → patří do koše!",
        },
        {
          text: "lis (na ovoce)",
          target: "TRAP",
          hint: "Chyták! „lis“ na ovoce (měkké I) nesouvisí se slovem lysý → patří do koše!",
        },
        {
          text: "líska (keř)",
          target: "TRAP",
          hint: "Chyták! Keř „líska“ (s oříšky, měkké Í) nesouvisí se slovem lysý → patří do koše!",
        },
      ],
    },
    {
      title: "2. část: Další slova po L",
      chests: [
        { id: "LYZE", title: "1. LYŽE", items: [] },
        { id: "PYL", title: "2. PYL", items: [] },
        { id: "PELYNEK", title: "3. PELYNĚK", items: [] },
        { id: "PLYTVAT", title: "4. PLÝTVAT", items: [] },
        { id: "VZLYKAT", title: "5. VZLYKAT", items: [] },
      ],
      words: [
        {
          text: "lyžař",
          target: "LYZE",
          hint: "„lyžař“ jezdí na lyžích → patří do truhličky LYŽE.",
        },
        {
          text: "lyžování",
          target: "LYZE",
          hint: "„lyžování“ patří do truhličky LYŽE.",
        },
        {
          text: "opylovat",
          target: "PYL",
          hint: "Včela „opyluje“ květy pylem → patří do truhličky PYL.",
        },
        {
          text: "pylový",
          target: "PYL",
          hint: "„pylový“ (např. prášek na květu) patří do truhličky PYL.",
        },
        {
          text: "pelyňkový",
          target: "PELYNEK",
          hint: "„pelyňkový“ (např. čaj z byliny) patří do truhličky PELYNĚK.",
        },
        {
          text: "hořký pelyněk",
          target: "PELYNEK",
          hint: "„hořký pelyněk“ je léčivá bylina → patří do truhličky PELYNĚK.",
        },
        {
          text: "plýtvání",
          target: "PLYTVAT",
          hint: "„plýtvání“ (zbytečné utrácení či vyhazování) patří do truhličky PLÝTVAT.",
        },
        {
          text: "neplýtvej",
          target: "PLYTVAT",
          hint: "„neplýtvej“ (vodou ani jídlem) patří do truhličky PLÝTVAT.",
        },
        {
          text: "vzlykot",
          target: "VZLYKAT",
          hint: "„vzlykot“ (hlasitý pláč) patří do truhličky VZLYKAT.",
        },
        {
          text: "rozvzlykat se",
          target: "VZLYKAT",
          hint: "„rozvzlykat se“ patří do truhličky VZLYKAT.",
        },
        {
          text: "líže (zmrzlinu)",
          target: "TRAP",
          hint: "Chyták! „líže“ je od slova lízat (měkké Í) a s lyžemi nesouvisí → patří do koše!",
        },
        {
          text: "pilný",
          target: "TRAP",
          hint: "Chyták! „pilný“ (pracovitý, měkké I) nesouvisí s květovým pylem → patří do koše!",
        },
        {
          text: "plít (plevel)",
          target: "TRAP",
          hint: "Chyták! Činnost „plít“ záhonek (měkké Í) nesouvisí se slovem plýtvat → patří do koše!",
        },
        {
          text: "lípa",
          target: "TRAP",
          hint: "Chyták! Strom „lípa“ (měkké Í) nepatří k žádné z 5 truhliček → hoď ho do koše!",
        },
      ],
    },
  ];

  const rounds = state.mode === "easy" ? easyRounds : standardRounds;
  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0;
  let trapItems = [];
  let selectedWordIdx = null;

  function updateHint() {
    const r = rounds[roundIdx];
    const nextWord = r.words.find((w) => !w.done);
    if (nextWord) {
      state.currentHint = `Kartička „${nextWord.text}“: ${nextWord.hint}`;
    }
  }

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") {
        trapItems.push(word.text);
      } else {
        const chest = r.chests.find((c) => c.id === targetId);
        if (chest) chest.items.push(word.text);
      }
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback(
            "Skvěle! První pětice truhliček je hotová. Teď druhá pětice slov po L!",
            true,
          );
        } else {
          drawFinished();
          completeStation(2);
        }
      } else {
        draw();
      }
    } else {
      recordMistake(`slovo „${word.text}“ dal do „${targetId}“`);
      playError();
      if (word.target === "TRAP") {
        showFeedback(
          `Pozor! Slovo „${word.text}“ je chyták a nepatří do žádné z 5 truhliček. Hoď ho do koše na chytáky!`,
          false,
        );
      } else {
        showFeedback(
          `Slovo „${word.text}“ do této truhličky nepatří! Zkus jinou truhličku.`,
          false,
        );
      }
    }
  }

  function drawFinished() {
    container.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom: 0;">
        <div class="step-counter">Hotovo: ${rounds.length} / ${rounds.length}</div>
        <div>Výborně! Roztřídil jsi všechny kartičky do správných truhliček!</div>
      </div>
    `;
  }

  function draw() {
    const r = rounds[roundIdx];
    updateHint();
    const remaining = r.words.filter((w) => !w.done).length;

    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 8px;">
        <span class="step-counter">Kolo ${roundIdx + 1} / ${rounds.length} (${r.title}) • Zbývá kartiček: ${remaining}</span>
      </div>

      <div class="drag-words-pool" id="words-pool">
        ${r.words
          .map((w, i) =>
            w.done
              ? ""
              : `
          <div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">
            🪵 ${w.text}
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="five-chests-row">
        ${r.chests
          .map(
            (c) => `
          <div class="chest-dropzone chest-mini" data-target="${c.id}">
            <img src="truhla_y.jpg" alt="${c.title}" class="chest-img-mini" />
            <h4>${c.title}</h4>
            <div class="chest-items">
              ${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}
            </div>
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🗑️ <strong>Koš na chytáky (nepříbuzná slova)</strong> – sem odlož slova, která nepatří ani do jedné truhličky</div>
        <div class="chest-items">
          ${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}
        </div>
      </div>
    `;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);
      card.addEventListener("click", () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      });
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
      let activeTouch = false;
      card.addEventListener(
        "touchstart",
        () => {
          activeTouch = true;
          card.classList.add("dragging");
        },
        { passive: true },
      );
      card.addEventListener("touchend", (e) => {
        if (!activeTouch) return;
        activeTouch = false;
        card.classList.remove("dragging");
        const touch = e.changedTouches[0];
        const targetEl = document.elementFromPoint(
          touch.clientX,
          touch.clientY,
        );
        const zone = targetEl ? targetEl.closest(".chest-dropzone") : null;
        if (zone) handlePlace(idx, zone.dataset.target);
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null) {
          handlePlace(selectedWordIdx, zone.dataset.target);
        }
      });
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () =>
        zone.classList.remove("drag-over"),
      );
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        const idx = Number(e.dataTransfer.getData("text/plain"));
        handlePlace(idx, zone.dataset.target);
      });
    });
  }

  draw();
}

/* === MINIHRA 3: BLUDIŠTĚ MEZI PYTLI (3. TŘÍDA: 6 KROKŮ / 4. TŘÍDA: 10 KROKŮ) === */
function renderMaze(container) {
  const isEasy = state.mode === "easy";

  const pathCoords = isEasy
    ? [
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
        [2, 2],
        [3, 2],
        [3, 3],
      ]
    : [
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
        [2, 2],
        [1, 2],
        [0, 2],
        [0, 3],
        [1, 3],
        [2, 3],
        [3, 3],
      ];

  const easySteps = [
    {
      prompt: "1. Vyber pravopisně správnou větu:",
      good: {
        label: "Ve staré mlýnici hlasitě klape dřevěné kolo.",
        hint: "„mlýnici“ je příbuzné ke slovu MLÝN → píšeme tvrdé Ý.",
      },
      bad: {
        label: "Mlynář vynesl z mlína těžký pytel mouky.",
        hint: "Chyba! Slovo „mlýna“ (od MLÝN) se píše s tvrdým Ý.",
      },
    },
    {
      prompt: "2. Která věta je napsaná bez chyby?",
      good: {
        label: "Na návsi rozkvetla vysoká košatá lípa.",
        hint: "„lípa“ není vyjmenované slovo → píšeme měkké Í.",
      },
      bad: {
        label: "Pod starou lýpou stojí dřevěná lavička.",
        hint: "Chyba! Strom „lípa“ není vyjmenované slovo po L, správně je měkké Í.",
      },
    },
    {
      prompt: "3. Kudy vede správná cesta dál?",
      good: {
        label: "V noci nás probudila prudká blýskavice.",
        hint: "„blýskavice“ souvisí se slovem BLÝSKAT SE → tvrdé Ý.",
      },
      bad: {
        label: "Na obloze se nebezpečně zablísklo.",
        hint: "Chyba! „zablýsklo“ je od vyjmenovaného slova BLÝSKAT SE, píšeme tvrdé Ý.",
      },
    },
    {
      prompt: "4. Který nápis na rozcestníku je správně?",
      good: {
        label: "Včely sbírají z jarních květů žlutý pyl.",
        hint: "Květový „pyl“ je vyjmenované slovo po L → tvrdé Y.",
      },
      bad: {
        label: "Žíznivý jelen pyl čistou vodu ze studánky.",
        hint: "Chyba! Jelen vodu „pil“ (od slova pít) – píšeme měkké I.",
      },
    },
    {
      prompt: "5. Předposlední krok! Která věta je bez chyby?",
      good: {
        label: "Nikdy zbytečně neplýtvej pitnou vodou.",
        hint: "„neplýtvej“ je od vyjmenovaného slova PLÝTVAT → tvrdé Ý.",
      },
      bad: {
        label: "Musíme pečlivě vyplít celý záhonek mrkve.",
        hint: "Chyba! Činnost „vyplít“ (vytrhat plevel) není vyjmenované slovo, píšeme měkké Í.",
      },
    },
    {
      prompt: "6. Poslední krok k pokladu! Otevři správnou větu:",
      good: {
        label: "Z dálky jsme slyšeli tichý dětský vzlykot.",
        hint: "„slyšeli“ (SLYŠET) i „vzlykot“ (VZLYKAT) mají tvrdé Y.",
      },
      bad: {
        label: "U potoka se najednou rozvzlýkalo malé kotě.",
        hint: "Chyba! „rozvzlykalo“ (od VZLYKAT) se píše s tvrdým Y.",
      },
    },
  ];

  const standardSteps = [
    {
      prompt: "1. Vyber pravopisně správnou větu:",
      good: {
        label: "Ve staré mlýnici hlasitě klape dřevěné kolo.",
        hint: "„mlýnici“ je příbuzné ke slovu MLÝN → píšeme tvrdé Ý.",
      },
      bad: {
        label: "Mlynář vynesl z mlína těžký pytel mouky.",
        hint: "Chyba! Slovo „mlýna“ (od MLÝN) se píše s tvrdým Ý.",
      },
    },
    {
      prompt: "2. Která věta je napsaná bez chyby?",
      good: {
        label: "Na návsi rozkvetla vysoká košatá lípa.",
        hint: "„lípa“ není vyjmenované slovo → píšeme měkké Í.",
      },
      bad: {
        label: "Pod starou lýpou stojí dřevěná lavička.",
        hint: "Chyba! Strom „lípa“ není vyjmenované slovo po L, správně je měkké Í.",
      },
    },
    {
      prompt: "3. Kudy vede správná cesta dál?",
      good: {
        label: "V noci nás probudila prudká blýskavice.",
        hint: "„blýskavice“ souvisí se slovem BLÝSKAT SE → tvrdé Ý.",
      },
      bad: {
        label: "Na obloze se nebezpečně zablísklo.",
        hint: "Chyba! „zablýsklo“ je od vyjmenovaného slova BLÝSKAT SE, píšeme tvrdé Ý.",
      },
    },
    {
      prompt: "4. Pozor na pravopis! Která věta je správně?",
      good: {
        label: "Babička bydlí v blízké vesnici za lesem.",
        hint: "„blízké“ (nedaleké, od blízko) není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Náš kamarád přišel blýž k vodnímu kolu.",
        hint: "Chyba! Slovo „blíž“ (od blízko) nesouvisí s blýskáním, píšeme měkké Í.",
      },
    },
    {
      prompt: "5. Jsi v polovině cesty. Vyber správnou větu:",
      good: {
        label: "Vystoupali jsme až na větrnou Lysou horu.",
        hint: "„Lysou“ (holou bez stromů, od LYSÝ) → píšeme tvrdé Ý.",
      },
      bad: {
        label: "Na louce se objevila velká hlinitá lisina.",
        hint: "Chyba! „lysina“ (holé místo, od LYSÝ) se píše s tvrdým Y.",
      },
    },
    {
      prompt: "6. Dávej pozor na i/y. Která věta platí?",
      good: {
        label: "Dědeček vylisoval sladkou jablečnou šťávu.",
        hint: "„vylisoval“ (od lis na ovoce) není vyjmenované slovo → měkké I.",
      },
      bad: {
        label: "V sadu jsme nasbírali plný košík lýskových oříšků.",
        hint: "Chyba! Keř „líska“ (lískové oříšky) nesouvisí se slovem lysý, píšeme měkké Í.",
      },
    },
    {
      prompt: "7. Který nápis na rozcestníku je správně?",
      good: {
        label: "Včely sbírají z jarních květů žlutý pyl.",
        hint: "Květový „pyl“ je vyjmenované slovo po L → tvrdé Y.",
      },
      bad: {
        label: "Čmelák opiluje rozkvetlou jabloní.",
        hint: "Chyba! „opyluje“ souvisí s květovým pylem (PYL), píšeme tvrdé Y.",
      },
    },
    {
      prompt: "8. Zbývají poslední tři kroky! Vyber správnou větu:",
      good: {
        label: "Žíznivý jelen pil čistou vodu ze studánky.",
        hint: "„pil“ (od slova pít) není vyjmenované slovo → měkké I.",
      },
      bad: {
        label: "Náš dědeček je velmi pylný a pracovitý.",
        hint: "Chyba! „pilný“ (pracovitý) nesouvisí s pylem, píšeme měkké I.",
      },
    },
    {
      prompt: "9. Předposlední krok! Která věta je bez chyby?",
      good: {
        label: "Nikdy zbytečně neplýtvej pitnou vodou.",
        hint: "„neplýtvej“ je od vyjmenovaného slova PLÝTVAT → tvrdé Ý.",
      },
      bad: {
        label: "Musíme pečlivě vyplít celý záhonek mrkve.",
        hint: "Chyba! Činnost „vyplít“ (vytrhat plevel) není vyjmenované slovo, píšeme měkké Í.",
      },
    },
    {
      prompt: "10. Poslední krok k pokladu! Otevři správnou větu:",
      good: {
        label: "Z dálky jsme slyšeli tichý dětský vzlykot.",
        hint: "„slyšeli“ (SLYŠET) i „vzlykot“ (VZLYKAT) mají tvrdé Y.",
      },
      bad: {
        label: "U potoka se najednou rozvzlýkalo malé kotě.",
        hint: "Chyba! „rozvzlykalo“ (od VZLYKAT) se píše s tvrdým Y.",
      },
    },
  ];

  const steps = isEasy ? easySteps : standardSteps;
  let stepIdx = 0;
  let hasWeb = false;
  let swapOrder = false;

  function renderSvgMaze(currentStep, showWeb) {
    const cols = 4;
    const rows = 4;
    const cell = 68;
    const pad = 16;
    const w = cols * cell + pad * 2;
    const h = rows * cell + pad * 2;

    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords
        .slice(0, currentStep + 1)
        .some(([pc, pr]) => pc === c && pr === r);

    let cellsSvg = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell;
        const y = pad + r * cell;
        if (!isPath(c, r)) {
          cellsSvg += `
            <rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12"
                  fill="url(#woodWall)" stroke="#4a2c16" stroke-width="2.5" />
          `;
        } else {
          const visited = isVisited(c, r);
          cellsSvg += `
            <rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12"
                  fill="${visited ? "rgba(254, 243, 199, 0.96)" : "rgba(255, 251, 235, 0.75)"}"
                  stroke="${visited ? "#f59e0b" : "rgba(180, 130, 70, 0.45)"}" stroke-width="${visited ? "2.5" : "1.5"}" />
          `;
        }
      }
    }

    const goalCoord = pathCoords[pathCoords.length - 1];
    const goalX = pad + goalCoord[0] * cell + cell / 2;
    const goalY = pad + goalCoord[1] * cell + cell / 2;

    const curCoord = pathCoords[currentStep];
    const playerX = pad + curCoord[0] * cell + cell / 2;
    const playerY = pad + curCoord[1] * cell + cell / 2;

    return `
      <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board" aria-label="Bludiště ve mlýně">
        <defs>
          <linearGradient id="woodWall" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#7c4a27" />
            <stop offset="100%" stop-color="#4e2b14" />
          </linearGradient>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="20"
              fill="rgba(34, 22, 12, 0.8)" stroke="#d97706" stroke-width="4" />

        ${cellsSvg}

        <text x="${pad + cell / 2}" y="${pad + 14}" text-anchor="middle" font-size="10" font-weight="800" fill="#92400e">START</text>

        <g transform="translate(${goalX}, ${goalY})">
          <circle r="22" fill="#fef08a" opacity="0.9" />
          <text y="8" text-anchor="middle" font-size="26">🏆</text>
        </g>

        <g transform="translate(${playerX}, ${playerY})" filter="url(#softShadow)">
          <circle r="23" fill="${showWeb ? "#fee2e2" : "#fffbeb"}" stroke="${showWeb ? "#dc2626" : "#d97706"}" stroke-width="3" />
          <text y="8" text-anchor="middle" font-size="25">${showWeb ? "🕸️" : "🌾"}</text>
        </g>
      </svg>
    `;
  }

  function choose(isGood) {
    const s = steps[stepIdx];
    if (isGood) {
      hasWeb = false;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      stepIdx++;
      swapOrder = Math.random() > 0.5;

      if (stepIdx >= steps.length) {
        container.innerHTML = `
          <div class="maze-layout">
            ${renderSvgMaze(steps.length, false)}
            <div class="maze-controls-card">
              <div class="step-counter">Cíl dosažen! ${steps.length} / ${steps.length} kroků</div>
              <p class="maze-prompt">🌾 Pytel mouky úspěšně prošel celým bludištěm až k pokladu!</p>
            </div>
          </div>
        `;
        completeStation(3);
      } else {
        draw();
      }
    } else {
      recordMistake(`chybná věta: „${s.bad.label}“`);
      playError();
      hasWeb = true;
      if (stepIdx > 0) stepIdx--;
      swapOrder = Math.random() > 0.5;
      draw();
      showFeedback(`${s.bad.hint} Vracíš se o políčko zpět!`, false);
    }
  }

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;

    const btnGood = `<button class="maze-sign-btn" onclick="window._mazePick(true)">🪧 ${s.good.label}</button>`;
    const btnBad = `<button class="maze-sign-btn" onclick="window._mazePick(false)">🪧 ${s.bad.label}</button>`;

    container.innerHTML = `
      <div class="maze-layout">
        ${renderSvgMaze(stepIdx, hasWeb)}

        <div class="maze-controls-card">
          <div class="step-counter">Krok ${stepIdx + 1} z ${steps.length}</div>
          <p class="maze-prompt">${s.prompt}</p>
          <div class="maze-signs-col">
            ${swapOrder ? btnBad + btnGood : btnGood + btnBad}
          </div>
        </div>
      </div>
    `;
  }

  window._mazePick = choose;
  draw();
}

/* === MINIHRA 4: MLYNÁŘOVA ÚČETNÍ KNIHA (3. TŘÍDA: 2×3 CHYBY / 4. TŘÍDA: 3×4 CHYBY) === */
function renderBook(container) {
  const isEasy = state.mode === "easy";
  const targetErrCount = isEasy ? 3 : 4;

  const easyLetters = [
    {
      title: "1. zápis: Z účetní knihy starého mlýna",
      hint: "V 1. dopise hledej 3 chyby ve vyjmenovaných slovech: mlýn, neplyne a lyže (pozor, slova lípa a mlít jsou správně!).",
      tokens: [
        { t: "Náš", err: false },
        { t: "starý", err: false },
        { t: "vodní", err: false },
        { t: "mlín", err: true, fix: "mlýn" },
        { t: "stojí", err: false },
        { t: "u", err: false },
        { t: "potoka,", err: false },
        { t: "kde", err: false },
        { t: "roste", err: false },
        { t: "košatá", err: false },
        { t: "lípa.", err: false },
        { t: "Voda", err: false },
        { t: "v", err: false },
        { t: "náhonu", err: false },
        { t: "klidně", err: false },
        { t: "nepline,", err: true, fix: "neplyne," },
        { t: "a", err: false },
        { t: "tak", err: false },
        { t: "mlynář", err: false },
        { t: "nemůže", err: false },
        { t: "mlít", err: false },
        { t: "obilí.", err: false },
        { t: "Na", err: false },
        { t: "půdě", err: false },
        { t: "oprášil", err: false },
        { t: "staré", err: false },
        { t: "dřevěné", err: false },
        { t: "líže.", err: true, fix: "lyže." },
      ],
    },
    {
      title: "2. dopis: Vzkaz pro mlynářského učně",
      hint: "Ve 2. dopise jsou 3 chyby: blýská, slyšet a květový pyl (slova blízkého a listí jsou napsaná správně!).",
      tokens: [
        { t: "Milý", err: false },
        { t: "učni,", err: false },
        { t: "nad", err: false },
        { t: "lesem", err: false },
        { t: "se", err: false },
        { t: "už", err: false },
        { t: "prudce", err: false },
        { t: "blíská", err: true, fix: "blýská" },
        { t: "a", err: false },
        { t: "z", err: false },
        { t: "blízkého", err: false },
        { t: "kopce", err: false },
        { t: "je", err: false },
        { t: "slíšet", err: true, fix: "slyšet" },
        { t: "hřmění.", err: false },
        { t: "Ze", err: false },
        { t: "dvora", err: false },
        { t: "zameť", err: false },
        { t: "spadané", err: false },
        { t: "listí", err: false },
        { t: "i", err: false },
        { t: "žlutý", err: false },
        { t: "květový", err: false },
        { t: "pil.", err: true, fix: "pyl." },
      ],
    },
  ];

  const standardLetters = [
    {
      title: "1. zápis: Z účetní knihy starého mlýna",
      hint: "V 1. dopise hledej 4 chyby ve vyjmenovaných slovech: mlýn, neplyne, lyže a pelyněk (pozor, slova lípa, pilný a mlít jsou správně!).",
      tokens: [
        { t: "Náš", err: false },
        { t: "starý", err: false },
        { t: "vodní", err: false },
        { t: "mlín", err: true, fix: "mlýn" },
        { t: "stojí", err: false },
        { t: "u", err: false },
        { t: "potoka,", err: false },
        { t: "kde", err: false },
        { t: "roste", err: false },
        { t: "košatá", err: false },
        { t: "lípa.", err: false },
        { t: "Voda", err: false },
        { t: "v", err: false },
        { t: "náhonu", err: false },
        { t: "klidně", err: false },
        { t: "nepline,", err: true, fix: "neplyne," },
        { t: "a", err: false },
        { t: "tak", err: false },
        { t: "pilný", err: false },
        { t: "mlynář", err: false },
        { t: "nemůže", err: false },
        { t: "mlít", err: false },
        { t: "obilí.", err: false },
        { t: "Na", err: false },
        { t: "půdě", err: false },
        { t: "oprášil", err: false },
        { t: "staré", err: false },
        { t: "dřevěné", err: false },
        { t: "líže", err: true, fix: "lyže" },
        { t: "a", err: false },
        { t: "uvařil", err: false },
        { t: "si", err: false },
        { t: "hořký", err: false },
        { t: "peliněk.", err: true, fix: "pelyněk." },
      ],
    },
    {
      title: "2. dopis: Vzkaz pro mlynářského učně",
      hint: "Ve 2. dopise jsou 4 chyby: blýská, slyšet, neplýtvej a květový pyl (slova blízkého, lít a listí jsou napsaná správně!).",
      tokens: [
        { t: "Milý", err: false },
        { t: "učni,", err: false },
        { t: "nad", err: false },
        { t: "lesem", err: false },
        { t: "se", err: false },
        { t: "už", err: false },
        { t: "prudce", err: false },
        { t: "blíská", err: true, fix: "blýská" },
        { t: "a", err: false },
        { t: "z", err: false },
        { t: "blízkého", err: false },
        { t: "kopce", err: false },
        { t: "je", err: false },
        { t: "slíšet", err: true, fix: "slyšet" },
        { t: "hřmění.", err: false },
        { t: "Prosím", err: false },
        { t: "tě,", err: false },
        { t: "neplítvej", err: true, fix: "neplýtvej" },
        { t: "vodou,", err: false },
        { t: "musíš", err: false },
        { t: "ji", err: false },
        { t: "opatrně", err: false },
        { t: "lít", err: false },
        { t: "do", err: false },
        { t: "kádě.", err: false },
        { t: "Ze", err: false },
        { t: "dvora", err: false },
        { t: "zameť", err: false },
        { t: "spadané", err: false },
        { t: "listí", err: false },
        { t: "i", err: false },
        { t: "žlutý", err: false },
        { t: "květový", err: false },
        { t: "pil.", err: true, fix: "pyl." },
      ],
    },
    {
      title: "3. dopis: Pozdrav z hor od hajného",
      hint: "Ve 3. dopise najdi 4 chyby: Lysou horu, vzlyká, lýtko a pták lyska (slova lis, líska a líže jsou správně!).",
      tokens: [
        { t: "Včera", err: false },
        { t: "jsme", err: false },
        { t: "vystoupali", err: false },
        { t: "až", err: false },
        { t: "na", err: false },
        { t: "Lisou", err: true, fix: "Lysou" },
        { t: "horu.", err: false },
        { t: "U", err: false },
        { t: "chalupy", err: false },
        { t: "stojí", err: false },
        { t: "starý", err: false },
        { t: "lis", err: false },
        { t: "na", err: false },
        { t: "ovoce", err: false },
        { t: "a", err: false },
        { t: "košatá", err: false },
        { t: "líska.", err: false },
        { t: "Malý", err: false },
        { t: "chlapec", err: false },
        { t: "tam", err: false },
        { t: "hlasitě", err: false },
        { t: "vzlíká,", err: true, fix: "vzlyká," },
        { t: "protože", err: false },
        { t: "si", err: false },
        { t: "odřel", err: false },
        { t: "pravé", err: false },
        { t: "lítko.", err: true, fix: "lýtko." },
        { t: "U", err: false },
        { t: "rybníka", err: false },
        { t: "plave", err: false },
        { t: "černá", err: false },
        { t: "liska", err: true, fix: "lyska" },
        { t: "a", err: false },
        { t: "kocour", err: false },
        { t: "líže", err: false },
        { t: "smetanu.", err: false },
      ],
    },
  ];

  const letters = isEasy ? easyLetters : standardLetters;
  let letterIdx = 0;
  let selected = new Set();
  let evaluated = false;

  function toggleWord(idx) {
    if (evaluated) return;
    document.getElementById("station-feedback").classList.add("hidden");

    if (selected.has(idx)) {
      selected.delete(idx);
    } else {
      if (selected.size >= targetErrCount) {
        showFeedback(
          `Už máš označených ${targetErrCount} slov! Pokud chceš vybrat jiné, nejprve jedno z nich odklikni.`,
          false,
        );
        return;
      }
      selected.add(idx);
    }
    draw();
  }

  function submitLetter() {
    if (evaluated) return;
    if (selected.size < targetErrCount) {
      showFeedback(
        `Označil jsi zatím jen ${selected.size} ze ${targetErrCount} slov. Najdi všechna chybná slova!`,
        false,
      );
      return;
    }

    const cur = letters[letterIdx];
    let correctCount = 0;
    selected.forEach((idx) => {
      if (cur.tokens[idx].err) correctCount++;
    });

    if (correctCount === targetErrCount) {
      evaluated = true;
      playSuccess();
      draw();
      if (letterIdx < letters.length - 1) {
        showFeedback(
          `Výborně! Našel a opravil jsi všechny ${targetErrCount} chyby v dopise!`,
          true,
        );
      } else {
        completeStation(4);
      }
    } else {
      const wrongPicks = [...selected]
        .filter((i) => !cur.tokens[i].err)
        .map((i) => cur.tokens[i].t);
      const missed = cur.tokens
        .filter((tok, i) => tok.err && !selected.has(i))
        .map((tok) => tok.t);
      recordMistake(
        `dopis ${letterIdx + 1}: chybně označil (${wrongPicks.join(", ") || "nic"}), nenašel (${missed.join(", ")})`,
      );
      playError();
      evaluated = true;
      draw();
      showFeedback(
        `Správně jsi našel ${correctCount} ze ${targetErrCount} chyb (červeně jsou označené omyly). Zkus si dopis opravit znovu!`,
        false,
      );
    }
  }

  function retryLetter() {
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function nextLetter() {
    letterIdx++;
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function draw() {
    const cur = letters[letterIdx];
    state.currentHint = cur.hint;

    const allCorrect =
      evaluated &&
      [...selected].every((idx) => cur.tokens[idx].err) &&
      selected.size === targetErrCount;

    const wordsHtml = cur.tokens
      .map((tok, idx) => {
        const isSel = selected.has(idx);
        let cls = "book-word";
        let displayText = tok.t;

        if (!evaluated) {
          if (isSel) cls += " book-word-selected";
        } else {
          if (isSel && tok.err) {
            cls += " fixed";
            displayText = tok.fix;
          } else if (isSel && !tok.err) {
            cls += " book-word-wrong";
          }
        }

        return `<span class="${cls}" onclick="window._bookToggle(${idx})">${displayText}</span>`;
      })
      .join(" ");

    let actionBtnHtml = "";
    if (!evaluated) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookSubmit()">
          ✉️ Odeslat a zkontrolovat dopis (${selected.size}/${targetErrCount})
        </button>
      `;
    } else if (allCorrect && letterIdx < letters.length - 1) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookNext()">
          Další dopis (${letterIdx + 2}/${letters.length}) ➡
        </button>
      `;
    } else if (!allCorrect) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookRetry()">
          🔄 Opravit výběr v tomto dopise
        </button>
      `;
    }

    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 10px;">
        <span class="step-counter">Dopis ${letterIdx + 1} z ${letters.length}: ${cur.title} • Označeno: ${selected.size} / ${targetErrCount} slov</span>
      </div>

      <div class="book-page">
        ${wordsHtml}
      </div>

      <div style="text-align: center; margin-top: 14px;">
        ${actionBtnHtml}
      </div>
    `;
  }

  window._bookToggle = toggleWord;
  window._bookSubmit = submitLetter;
  window._bookRetry = retryLetter;
  window._bookNext = nextLetter;
  draw();
}

/* === MINIHRA 5: MOUČNÁ VÁHA (3. TŘÍDA: 3 HÁDANKY / 4. TŘÍDA: 10 HÁDANEK) === */
function renderScale(container) {
  const easyRiddles = [
    {
      question:
        "1. hádanka: Jak se říká prudké bouřce, při které na obloze často šlehají blesky?",
      rightLabel: "blýskavice",
      options: [
        {
          text: "blýskavice",
          ok: true,
          explain:
            "Správně! „blýskavice“ souvisí s vyjmenovaným slovem BLÝSKAT SE, proto píšeme tvrdé Ý.",
        },
        {
          text: "blískavice",
          ok: false,
          hint: "Pozor! Slovo „blýskavice“ je příbuzné ke slovu BLÝSKAT SE → patří tam tvrdé Ý.",
        },
        {
          text: "blízko",
          ok: false,
          hint: "„blízko“ znamená nedaleko, to není název bouřky.",
        },
      ],
    },
    {
      question:
        "2. hádanka: Jak nazýváme těžký kruhový kámen ve mlýně, kterým se mele obilí na mouku?",
      rightLabel: "mlýnský kámen",
      options: [
        {
          text: "mlýnský kámen",
          ok: true,
          explain:
            "Přesně tak! „mlýnský“ je slovo příbuzné ke slovu MLÝN → píšeme tvrdé Ý.",
        },
        {
          text: "mlínský kámen",
          ok: false,
          hint: "Slovo „mlýnský“ patří ke slovu MLÝN → píšeme tvrdé Ý.",
        },
        {
          text: "lípa",
          ok: false,
          hint: "„lípa“ je strom, ne kámen ve mlýně.",
        },
      ],
    },
    {
      question:
        "3. hádanka: Jak jedním slovem nazveme tiché přerušované vzlykání při pláči?",
      rightLabel: "vzlykot",
      options: [
        {
          text: "vzlykot",
          ok: true,
          explain:
            "Paráda! „vzlykot“ je příbuzné k vyjmenovanému slovu VZLYKAT → píšeme tvrdé Y.",
        },
        {
          text: "vzlikot",
          ok: false,
          hint: "Slovo „vzlykot“ je od vyjmenovaného slova VZLYKAT → patří tam tvrdé Y.",
        },
        {
          text: "sluch",
          ok: false,
          hint: "„sluch“ je smysl, kterým slyšíme, ne zvuk pláče.",
        },
      ],
    },
  ];

  const standardRiddles = [
    {
      question:
        "1. hádanka: Jak se říká prudké bouřce, při které na obloze často šlehají blesky?",
      rightLabel: "blýskavice",
      options: [
        {
          text: "blýskavice",
          ok: true,
          explain:
            "Správně! „blýskavice“ souvisí s vyjmenovaným slovem BLÝSKAT SE, proto píšeme tvrdé Ý.",
        },
        {
          text: "blískavice",
          ok: false,
          hint: "Pozor! Slovo „blýskavice“ je příbuzné ke slovu BLÝSKAT SE → patří tam tvrdé Ý.",
        },
        {
          text: "blízko",
          ok: false,
          hint: "„blízko“ znamená nedaleko, to není název bouřky.",
        },
      ],
    },
    {
      question:
        "2. hádanka: Jak se jmenuje léčivá bylina s velmi hořkou chutí, ze které se vaří čaj na žaludek?",
      rightLabel: "pelyněk",
      options: [
        {
          text: "pelyněk",
          ok: true,
          explain:
            "Výborně! „pelyněk“ je vyjmenované slovo po L, píšeme v něm tvrdé Y.",
        },
        {
          text: "peliněk",
          ok: false,
          hint: "„pelyněk“ patří mezi vyjmenovaná slova po L → píšeme tvrdé Y.",
        },
        {
          text: "lípa",
          ok: false,
          hint: "„lípa“ je strom se sladkými květy, ne hořká bylina.",
        },
      ],
    },
    {
      question:
        "3. hádanka: Který černý vodní pták má na čele výraznou bílou holou skvrnu?",
      rightLabel: "lyska",
      options: [
        {
          text: "lyska",
          ok: true,
          explain:
            "Skvěle! Vodní pták „lyska“ má na čele lysinu (od slova LYSÝ) → píšeme tvrdé Y.",
        },
        {
          text: "líska",
          ok: false,
          hint: "„líska“ je keř s oříšky! Vodní pták má holé čelo (od LYSÝ) → „lyska“ s tvrdým Y.",
        },
        {
          text: "liska",
          ok: false,
          hint: "Pták „lyska“ souvisí se slovem LYSÝ → patří tam tvrdé Y.",
        },
      ],
    },
    {
      question:
        "4. hádanka: Jak nazýváme těžký kruhový kámen ve mlýně, kterým se mele obilí na mouku?",
      rightLabel: "mlýnský kámen",
      options: [
        {
          text: "mlýnský kámen",
          ok: true,
          explain:
            "Přesně tak! „mlýnský“ je slovo příbuzné ke slovu MLÝN → píšeme tvrdé Ý.",
        },
        {
          text: "mlínský kámen",
          ok: false,
          hint: "Slovo „mlýnský“ patří ke slovu MLÝN → píšeme tvrdé Ý.",
        },
        {
          text: "mletý kámen",
          ok: false,
          hint: "Kámen se nemele, kámen mele obilí – správně je „mlýnský“ (od MLÝN).",
        },
      ],
    },
    {
      question:
        "5. hádanka: Jak jedním slovem nazveme tiché přerušované vzlykání při pláči?",
      rightLabel: "vzlykot",
      options: [
        {
          text: "vzlykot",
          ok: true,
          explain:
            "Paráda! „vzlykot“ je příbuzné k vyjmenovanému slovu VZLYKAT → píšeme tvrdé Y.",
        },
        {
          text: "vzlikot",
          ok: false,
          hint: "Slovo „vzlykot“ je od vyjmenovaného slova VZLYKAT → patří tam tvrdé Y.",
        },
        {
          text: "sluch",
          ok: false,
          hint: "„sluch“ je smysl, kterým slyšíme, ne zvuk pláče.",
        },
      ],
    },
    {
      question:
        "6. hádanka: Co sbírají včely na rozkvetlých loukách a přenášejí z květu na květ?",
      rightLabel: "květový pyl",
      options: [
        {
          text: "květový pyl",
          ok: true,
          explain:
            "Výborně! Květový „pyl“ je vyjmenované slovo po L → píšeme tvrdé Y.",
        },
        {
          text: "květový pil",
          ok: false,
          hint: "Pozor! „pil“ je od slova pít vodu, květový „pyl“ má tvrdé Y.",
        },
        {
          text: "listí",
          ok: false,
          hint: "Včely ze stromů nesbírají listí, ale sladký pyl.",
        },
      ],
    },
    {
      question:
        "7. hádanka: Jak se nazývá zadní svalnatá část lidské nohy mezi kolenem a kotníkem?",
      rightLabel: "lýtko",
      options: [
        {
          text: "lýtko",
          ok: true,
          explain:
            "Správně! „lýtko“ je vyjmenované slovo po L → píšeme tvrdé Ý.",
        },
        {
          text: "lítko",
          ok: false,
          hint: "Část nohy „lýtko“ patří mezi vyjmenovaná slova po L → tvrdé Ý.",
        },
        {
          text: "lysina",
          ok: false,
          hint: "„lysina“ je holé místo bez vlasů, ne část nohy.",
        },
      ],
    },
    {
      question:
        "8. hádanka: Jak říkáme zbytečnému utrácení peněz nebo vyhazování jídla a vody?",
      rightLabel: "plýtvání",
      options: [
        {
          text: "plýtvání",
          ok: true,
          explain:
            "Přesně! „plýtvání“ je od vyjmenovaného slova PLÝTVAT → píšeme tvrdé Ý.",
        },
        {
          text: "plítvání",
          ok: false,
          hint: "Slovo „plýtvání“ (od PLÝTVAT) má tvrdé Ý, měkké Í je jen ve slově plít plevel.",
        },
        {
          text: "pletí",
          ok: false,
          hint: "„pletí“ je vytrhávání plevele na záhonku.",
        },
      ],
    },
    {
      question:
        "9. hádanka: Který z pěti lidských smyslů nám umožňuje vnímat zvuky, hudbu a řeč?",
      rightLabel: "sluch",
      options: [
        {
          text: "sluch",
          ok: true,
          explain:
            "Skvěle! „sluch“ je slovo příbuzné k vyjmenovanému slovu SLYŠET.",
        },
        {
          text: "slyšení",
          ok: false,
          hint: "„sluch“ je název smyslu (jako zrak a čich), příbuzné ke slovu SLYŠET.",
        },
        {
          text: "blýskání",
          ok: false,
          hint: "„blýskání“ vidíme očima při bouřce, není to lidský smysl.",
        },
      ],
    },
    {
      question:
        "10. hádanka: Jak se jmenuje sportovní náčiní, na kterém v zimě sjíždíme zasněžené svahy?",
      rightLabel: "lyže",
      options: [
        {
          text: "lyže",
          ok: true,
          explain:
            "Paráda! „lyže“ jsou vyjmenované slovo po L → píšeme tvrdé Y.",
        },
        {
          text: "liže",
          ok: false,
          hint: "„lyže“ mají tvrdé Y (měkké Í píšeme jen ve tvaru líže zmrzlinu).",
        },
        {
          text: "lis",
          ok: false,
          hint: "„lis“ slouží k lisování ovoce, na sněhu jezdíme na lyžích.",
        },
      ],
    },
  ];

  const riddles = state.mode === "easy" ? easyRiddles : standardRiddles;
  riddles.forEach((r) => r.options.sort(() => Math.random() - 0.5));

  let idx = 0;
  let balanced = false;
  let tiltAngle = -12;
  let pickedWord = "???";
  let lastExplanation = "";

  function renderSvgScale(angle, isBalanced, leftWord, rightWord) {
    return `
      <svg viewBox="0 0 560 250" class="modern-scale-svg" aria-label="Rovnoramenná moučná váha">
        <defs>
          <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fde68a" />
            <stop offset="45%" stop-color="#d97706" />
            <stop offset="100%" stop-color="#78350f" />
          </linearGradient>
          <linearGradient id="woodBase" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#854d27" />
            <stop offset="100%" stop-color="#451a03" />
          </linearGradient>
          <radialGradient id="flourSack" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="70%" stop-color="#fef3c7" />
            <stop offset="100%" stop-color="#e7d3a8" />
          </radialGradient>
          <filter id="scaleShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <rect x="165" y="214" width="230" height="22" rx="11" fill="url(#woodBase)" stroke="#fbbf24" stroke-width="2" filter="url(#scaleShadow)" />
        <rect x="200" y="202" width="160" height="14" rx="7" fill="url(#brassGrad)" />
        <rect x="271" y="54" width="18" height="150" rx="8" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
        <circle cx="280" cy="46" r="14" fill="url(#brassGrad)" stroke="#fef3c7" stroke-width="2" />
        <polygon points="280,22 273,34 287,34" fill="${isBalanced ? "#22c55e" : "#f59e0b"}" />

        <g transform="translate(280, 68) rotate(${angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
          <rect x="-185" y="-6" width="370" height="12" rx="6" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          <circle cx="0" cy="0" r="11" fill="#fef3c7" stroke="#b45309" stroke-width="3" />

          <g transform="translate(-165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <line x1="0" y1="0" x2="-48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="0" y2="78" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 3" />
            <path d="M-36,76 C-44,44 -26,24 -12,24 L12,24 C26,24 44,44 36,76 Z" fill="url(#flourSack)" stroke="#b45309" stroke-width="2" filter="url(#scaleShadow)" />
            <path d="M-14,24 L-20,13 L0,18 L20,13 L14,24 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
            <rect x="-15" y="22" width="30" height="5" rx="2.5" fill="#dc2626" />
            <text y="53" text-anchor="middle" font-size="13" font-weight="900" fill="#78350f">${leftWord}</text>
            <path d="M-56,78 Q0,96 56,78 Z" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          </g>

          <g transform="translate(165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <line x1="0" y1="0" x2="-48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="0" y2="78" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 3" />
            ${
              rightWord !== "???"
                ? `
              <path d="M-42,76 C-50,44 -30,24 -14,24 L14,24 C30,24 50,44 42,76 Z" fill="url(#flourSack)" stroke="${isBalanced ? "#16a34a" : "#dc2626"}" stroke-width="2.5" filter="url(#scaleShadow)" />
              <path d="M-14,24 L-20,13 L0,18 L20,13 L14,24 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
              <rect x="-15" y="22" width="30" height="5" rx="2.5" fill="${isBalanced ? "#16a34a" : "#dc2626"}" />
              <text y="53" text-anchor="middle" font-size="12.5" font-weight="900" fill="${isBalanced ? "#14532d" : "#7f1d1d"}">${rightWord}</text>
            `
                : `
              <text y="64" text-anchor="middle" font-size="14" font-weight="800" fill="rgba(254,243,199,0.75)">Prázdná miska</text>
            `
            }
            <path d="M-56,78 Q0,96 56,78 Z" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          </g>
        </g>
      </svg>
    `;
  }

  function pickSack(optIdx) {
    if (balanced) return;
    const r = riddles[idx];
    const opt = r.options[optIdx];
    pickedWord = opt.text;

    if (opt.ok) {
      tiltAngle = 0;
      balanced = true;
      lastExplanation = opt.explain;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      draw();

      if (idx === riddles.length - 1) {
        completeStation(5);
      }
    } else {
      tiltAngle = 11;
      recordMistake(`hádanka ${idx + 1}: zvolil „${opt.text}“`);
      playError();
      draw();
      showFeedback(opt.hint, false);
    }
  }

  function nextRiddle() {
    idx++;
    balanced = false;
    tiltAngle = -12;
    pickedWord = "???";
    lastExplanation = "";
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function draw() {
    const r = riddles[idx];
    state.currentHint = `Nápověda k ${idx + 1}. hádance: ${r.options.find((o) => o.ok).explain}`;

    container.innerHTML = `
      <div class="scale-arena">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka ${idx + 1} z ${riddles.length} ${balanced ? "• ⚖️ VYVÁŽENO!" : ""}</div>
          <p class="scale-riddle-text">${r.question}</p>
        </div>

        ${renderSvgScale(tiltAngle, balanced, `Hádanka ${idx + 1}`, pickedWord)}

        ${
          balanced
            ? `
          <div class="scale-answer-panel">
            <div class="scale-answer-msg">✅ ${lastExplanation}</div>
            ${
              idx < riddles.length - 1
                ? `<button class="btn-primary" onclick="window._scaleNext()">Další hádanka (${idx + 2}/${riddles.length}) ➡</button>`
                : ""
            }
          </div>
        `
            : `
          <div class="scale-sacks-row">
            ${r.options
              .map(
                (o, i) => `
              <button class="flour-sack-btn" onclick="window._scalePick(${i})">
                <span class="sack-icon">🌾</span>
                <span class="sack-label">${o.text}</span>
              </button>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    `;
  }

  window._scalePick = pickSack;
  window._scaleNext = nextRiddle;
  draw();
}

/* === FINÁLNÍ TRUHLA SE ZÁMKEM === */
function openChestModal() {
  const errEl = document.getElementById("chest-error");
  const inputEl = document.getElementById("final-code-input");
  const modalEl = document.getElementById("modal-chest");

  if (errEl) errEl.classList.add("hidden");
  if (inputEl) {
    inputEl.value = "";
    setTimeout(() => inputEl.focus(), 100);
  }
  if (modalEl) modalEl.classList.remove("hidden");
}

function closeChestModal() {
  document.getElementById("modal-chest").classList.add("hidden");
}

function checkChestCode() {
  const val = document.getElementById("final-code-input").value.trim();
  if (val === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    recordMistake(`chybný kód truhly „${val}“`);
    playError();
    document.getElementById("chest-error").classList.remove("hidden");
  }
}

document
  .getElementById("final-code-input")
  ?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") checkChestCode();
  });

/* === PRŮBĚŽNÉ I FINÁLNÍ ODESLÁNÍ VÝSLEDKŮ DO TABULKY === */
function sendResultsToSheets(isFinished = true) {
  if (!SHEETS_API_URL) return;
  if (isFinished && state.resultsSent) return;
  if (isFinished) state.resultsSent = true;

  const elapsedSec = Math.max(
    1,
    Math.floor((Date.now() - (state.startTime || Date.now())) / 1000),
  );
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const doneCount = Object.values(state.completed || {}).filter(Boolean).length;
  const timeFormatted = isFinished
    ? `${mins} min ${secs} s`
    : `Rozehráno (${doneCount}/5)`;

  const modeLabel =
    state.mode === "easy"
      ? "Po L – 3. třída (základní)"
      : "Po L – 4. třída (rozšířená)";

  const hintsSummary =
    state.hintsUsed === 0
      ? "0× (bez nápovědy)"
      : `${state.hintsUsed}× (${state.hintDetails.join(", ")})`;

  const payload = {
    sessionId: state.sessionId || "",
    code: state.classCode || "Volná hra",
    name: `${state.playerName} [${modeLabel}]`,
    timeFormatted: timeFormatted,
    totalMistakes: state.mistakes,
    mistakesByStation: state.mistakesByStation,
    mistakeDetails: state.mistakeDetails.join("; ") || "Bez chyb",
    hintsUsed: state.hintsUsed,
    hintsSummary: hintsSummary,
  };

  fetch(SHEETS_API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

function showVictory() {
  const vodnikWidget = document.getElementById("vodnik-widget");
  if (vodnikWidget) vodnikWidget.classList.add("hidden");
  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? "🌟 Perfektní výkon bez jediné chyby!"
      : `Celkem opravených zádrhelů po cestě: ${state.mistakes}`;
  playSuccess();
  sendResultsToSheets();
}

function toggleVodnikHint() {
  const bubble = document.getElementById("vodnik-bubble");
  const hintEl = document.getElementById("klapac-hint");
  if (!bubble) return;

  const isOpening = bubble.classList.contains("hidden");
  if (isOpening) {
    state.hintsUsed++;
    const st = state.currentStation || 0;
    state.hintsByStation[st] = (state.hintsByStation[st] || 0) + 1;

    const stepEl = document.querySelector("#station-body .step-counter");
    const stepText = stepEl
      ? ` (${stepEl.textContent.split("•")[0].trim()})`
      : "";
    const placeName = st === 0 ? "Mapa" : `St.${st}${stepText}`;
    state.hintDetails.push(placeName);
  }

  if (hintEl && state && state.currentHint) {
    hintEl.textContent = state.currentHint;
  }
  bubble.classList.toggle("hidden");
}

/* === ZAVŘENÍ BUBLINY VODNÍKA KLIKNUTÍM MIMO === */
document.addEventListener("click", (e) => {
  const widget = document.getElementById("vodnik-widget");
  const bubble = document.getElementById("vodnik-bubble");
  if (!widget || !bubble || bubble.classList.contains("hidden")) return;

  if (!widget.contains(e.target)) {
    bubble.classList.add("hidden");
  }
});

/* === OBNOVENÍ PŘÍSTUPU PŘI OBNOVENÍ STRÁNKY === */
window.addEventListener("DOMContentLoaded", () => {
  loadGlobalPlayCounter();
  const saved = sessionStorage.getItem("mlyn_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.classCode) {
        state.playerName = parsed.playerName || "Mlynářský učeň";
        state.classCode = parsed.classCode;
        openHubScreen();
      }
    } catch (_) {}
  }

  document.getElementById("class-code")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyCodeAndOpenHub();
  });
});
