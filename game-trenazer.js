const SHEETS_API_URL =
  "https://script.google.com/macros/s/AKfycbzY0j5uu8l4lt_9fe27_0h5uXV-FxHE_HVaiBjB13b5CFvBn99YKmDzfSET6CEPd-Qcrw/exec";
const IS_DEMO = new URLSearchParams(window.location.search).get("demo") === "1";
const GAME_LEVEL_LABEL = "Po L – Domácí trenažér";

/* === STAV TRENAŽÉRU === */
const state = {
  accessCode: "",
  studentName: "",
  startTime: null,
  currentStation: 0,
  starsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  playerName: "Mlynářský učeň",
  classCode: "",
  currentHint:
    "Vyber si libovolnou minihru na mapě mlýna a procvičuj vyjmenovaná slova po L!",
  soundOn: true,
  mistakes: 0,
  hintsUsed: 0,
  hintsByStation: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  hintDetails: [],
};

function totalStars() {
  return Object.values(state.starsByStation).reduce((a, b) => a + b, 0);
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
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

/* === NAVIGACE === */
function startGame() {
  const input = document.getElementById("player-name").value.trim();
  const codeEl = document.getElementById("class-code");
  const code = codeEl ? codeEl.value.trim().toUpperCase() : "";

  if (input) state.playerName = input;
  if (code) state.classCode = code;

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = state.classCode
      ? `${state.playerName} (${state.classCode})`
      : state.playerName;
  }

  document.getElementById("screen-intro").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");
  showMap();
  playSuccess();
}

function updateTopStars() {
  const el = document.getElementById("stars-count");
  if (el) el.textContent = `${totalStars()} ⭐`;
}

function showMap() {
  state.currentStation = 0;
  state.currentHint =
    "Vyber si libovolné stanoviště na mapě mlýna. Každou minihru můžeš hrát opakovaně s novými větami!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  document.getElementById("top-bar").classList.remove("hidden");

  const backBtn = document.getElementById("btn-back-map");
  if (backBtn) backBtn.classList.add("invisible-slot");

  const vodnikWidget = document.getElementById("vodnik-widget");
  if (vodnikWidget) vodnikWidget.classList.remove("hidden");
  const bubble = document.getElementById("vodnik-bubble");
  if (bubble) bubble.classList.add("hidden");

  updateTopStars();

  const names = {
    1: "1. Zrcadlová síň",
    2: "2. Truhličky pokladů",
    3: "3. Bludiště mezi pytli",
    4: "4. Mlynářova kniha",
    5: "5. Moučná váha",
  };

  for (let i = 1; i <= 5; i++) {
    const lbl = document.getElementById(`label-${i}`);
    const pin = document.getElementById(`pin-${i}`);
    const s = state.starsByStation[i];
    if (lbl) lbl.textContent = `${names[i]} (${s} ⭐)`;
    if (pin && s > 0) pin.classList.add("done");
  }
}

function completeTrainerRound(id) {
  state.starsByStation[id] = (state.starsByStation[id] || 0) + 1;
  updateTopStars();
  playSuccess();

  const box = document.getElementById("station-feedback");
  if (box) {
    box.innerHTML = `
      <div>⭐ Skvěle! Získal jsi hvězdičku (celkem už máš <strong>${totalStars()} ⭐</strong>)!</div>
      <div style="margin-top: 12px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
        <button class="btn-wood" onclick="showMap()">🗺️ Zpět na mapu mlýna</button>
        <button class="btn-primary" onclick="openStation(${id})">🔄 Další nová sada</button>
      </div>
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

/* === KONFIGURACE STANOVIŠŤ === */
const stationConfigs = {
  1: {
    title: "1. Zrcadlová síň (8 náhodných vět)",
    desc: "Klikni na kouzelné zrcadlo se správně napsaným slovem do věty.",
    bg: "mlyn_zrcadla.jpg",
  },
  2: {
    title: "2. Truhličky pokladů (náhodná sada)",
    desc: "Roztřiď kartičky se slovy do správné truhličky a chytáky odlož do koše!",
    bg: "mlyn_pytle.jpg",
  },
  3: {
    title: "3. Bludiště mezi pytli (6 náhodných kroků)",
    desc: "Vyber pravopisně správnou větu a doveď mlynáře k pokladu!",
    bg: "mlyn_puda.jpg",
  },
  4: {
    title: "4. Mlynářova účetní kniha",
    desc: "V dopise jsou 3 pravopisné chyby. Klikni na chybně napsaná slova a zkontroluj je!",
    bg: "mlyn_stul.jpg",
  },
  5: {
    title: "5. Moučná váha (4 náhodné hádanky)",
    desc: "Vyvaž misku správným pytlem mouky podle hádanky.",
    bg: "mlyn_vaha.jpg",
  },
};

function openStation(id) {
  state.currentStation = id;
  const backBtn = document.getElementById("btn-back-map");
  if (backBtn) backBtn.classList.remove("invisible-slot");

  const vodnikWidget = document.getElementById("vodnik-widget");
  if (vodnikWidget) vodnikWidget.classList.remove("hidden");
  const bubble = document.getElementById("vodnik-bubble");
  if (bubble) bubble.classList.add("hidden");

  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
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

/* === MINIHRA 1: ZRCADLOVÁ SÍŇ (BANKA 18 VĚT -> VŽDY 8 NÁHODNÝCH) === */
function renderMirrors(container) {
  const bank = [
    {
      sentence: "Na podzim začalo ze stromů opadávat ___.",
      options: ["listí", "lystí"],
      correct: "listí",
      hint: "„listí“ (od slova list) není vyjmenované slovo → měkké I.",
    },
    {
      sentence: "Mlynář začal v mlýnici ___ čerstvé obilí.",
      options: ["mlít", "mlýt"],
      correct: "mlít",
      hint: "Stavba je „mlýn“ (Ý), ale činnost „mlít“ obilí má měkké Í!",
    },
    {
      sentence: "Na obloze se během bouřky silně ___.",
      options: ["blýská", "blíská"],
      correct: "blýská",
      hint: "„blýskat se“ je vyjmenované slovo po L → tvrdé Ý.",
    },
    {
      sentence: "V zimě jsme sjížděli kopec na nových ___.",
      options: ["lyžích", "ližích"],
      correct: "lyžích",
      hint: "„lyže“ je vyjmenované slovo po L → tvrdé Y.",
    },
    {
      sentence: "V neděli jsme navštívili sousední ___ vesnici.",
      options: ["blízkou", "blýzkou"],
      correct: "blízkou",
      hint: "„blízká“ (nedaleko, od blízko) není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Včely na rozkvetlé louce sbírají sladký ___.",
      options: ["pyl", "pil"],
      correct: "pyl",
      hint: "Květový „pyl“ má tvrdé Y, zatímco „pil“ je od slova pít vodu.",
    },
    {
      sentence: "Žíznivý poutník u studánky rychle ___ čistou vodu.",
      options: ["pyl", "pil"],
      correct: "pil",
      hint: "Poutník vodu „pil“ (od slova pít) → měkké I.",
    },
    {
      sentence: "Na zahradě jsme vytáhli dřevěný ___ na jablka.",
      options: ["lys", "lis"],
      correct: "lis",
      hint: "Zařízení na lisování ovoce je „lis“ → měkké I.",
    },
    {
      sentence: "Starý mlynář má na hlavě už velkou ___ pleš.",
      options: ["lysou", "lisou"],
      correct: "lysou",
      hint: "„lysý“ (holý, bez vlasů) je vyjmenované slovo po L → tvrdé Y.",
    },
    {
      sentence: "Z dálky bylo v lese ___ veselé zpívání ptáků.",
      options: ["slíšet", "slyšet"],
      correct: "slyšet",
      hint: "„slyšet“ je vyjmenované slovo po L → tvrdé Y.",
    },
    {
      sentence: "Malý kocourek s chutí ___ teplou smetanu z misky.",
      options: ["líže", "lýže"],
      correct: "líže",
      hint: "„líže“ je od slova lízat (měkké Í), ne od slova lyže!",
    },
    {
      sentence: "Nikdy nesmíme zbytečně ___ pitnou vodou ani jídlem.",
      options: ["plýtvat", "plítvat"],
      correct: "plýtvat",
      hint: "„plýtvat“ je vyjmenované slovo po L → tvrdé Ý.",
    },
    {
      sentence: "Babička šla na zahradu ___ plevel ze záhonku.",
      options: ["plýt", "plít"],
      correct: "plít",
      hint: "Činnost „plít“ záhonek (vytrhávat plevel) má měkké Í.",
    },
    {
      sentence: "Pod košatou ___ na návsi stála dřevěná lavička.",
      options: ["lípou", "lýpou"],
      correct: "lípou",
      hint: "Strom „lípa“ není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "U rybníka hlasitě ___ malý ztracený chlapec.",
      options: ["vzlykal", "vzlikal"],
      correct: "vzlykal",
      hint: "„vzlykat“ je vyjmenované slovo po L → tvrdé Y.",
    },
    {
      sentence: "Bylinný čaj z hořkého ___ pomáhá na žaludek.",
      options: ["pelyňku", "peliňku"],
      correct: "pelyňku",
      hint: "„pelyněk“ je vyjmenované slovo po L → tvrdé Y.",
    },
    {
      sentence: "V potoce za mlýnem klidně ___ čistá horská voda.",
      options: ["plyne", "pline"],
      correct: "plyne",
      hint: "„plynout“ je vyjmenované slovo po L → tvrdé Y.",
    },
    {
      sentence: "Fotbalista si při zápase narazil pravé ___.",
      options: ["lýtko", "lítko"],
      correct: "lýtko",
      hint: "Část nohy „lýtko“ je vyjmenované slovo po L → tvrdé Y.",
    },
  ];

  const questions = shuffle(bank).slice(0, 8);
  let idx = 0;

  function draw() {
    const q = questions[idx];
    state.currentHint = q.hint;
    const opts = shuffle(q.options);
    container.innerHTML = `
      <div class="mirror-sentence-box">
        <div class="step-counter">Slovo ${idx + 1} z ${questions.length}</div>
        <div>${q.sentence}</div>
      </div>
      <div class="mirrors-row">
        ${opts.map((opt) => `<button class="oval-mirror" data-val="${opt}">${opt}</button>`).join("")}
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
            completeTrainerRound(1);
          }
        } else {
          recordMistake(`zvolil „${btn.dataset.val}“ místo „${q.correct}“`);
          playError();
          showFeedback("Tohle zrcadlo klame! Zkus druhé zrcadlo.", false);
        }
      };
    });
  }
  draw();
}

/* === MINIHRA 2: TRUHLIČKY POKLADŮ (3 RŮZNÉ SADY) === */
function renderChests(container) {
  const sets = [
    {
      title: "Sada A: Základní slova ze mlýna",
      chests: [
        { id: "MLYN", title: "1. MLÝN" },
        { id: "BLYSKAT", title: "2. BLÝSKAT SE" },
        { id: "SLYSET", title: "3. SLYŠET" },
        { id: "PLYNOUT", title: "4. PLYNOUT" },
        { id: "LYSY", title: "5. LYSÝ" },
      ],
      words: [
        {
          text: "mlynář",
          target: "MLYN",
          hint: "„mlynář“ pracuje ve mlýně → MLÝN.",
        },
        {
          text: "mlýnice",
          target: "MLYN",
          hint: "„mlýnice“ je místnost ve mlýně → MLÝN.",
        },
        {
          text: "blesk",
          target: "BLYSKAT",
          hint: "„blesk“ je příbuzné ke slovu BLÝSKAT SE.",
        },
        {
          text: "blýskavice",
          target: "BLYSKAT",
          hint: "„blýskavice“ patří do truhličky BLÝSKAT SE.",
        },
        {
          text: "sluch",
          target: "SLYSET",
          hint: "„sluch“ souvisí se slovem SLYŠET.",
        },
        {
          text: "plynulý",
          target: "PLYNOUT",
          hint: "„plynulý“ patří ke slovu PLYNOUT.",
        },
        {
          text: "lysina",
          target: "LYSY",
          hint: "„lysina“ patří do truhličky LYSÝ.",
        },
        {
          text: "mlít (obilí)",
          target: "TRAP",
          hint: "Chyták! Činnost „mlít“ má měkké Í → patří do koše!",
        },
        {
          text: "blízký",
          target: "TRAP",
          hint: "Chyták! „blízký“ (od blízko, Í) → patří do koše!",
        },
      ],
    },
    {
      title: "Sada B: Další vyjmenovaná slova po L",
      chests: [
        { id: "LYZE", title: "1. LYŽE" },
        { id: "PYL", title: "2. PYL" },
        { id: "PELYNEK", title: "3. PELYNĚK" },
        { id: "PLYTVAT", title: "4. PLÝTVAT" },
        { id: "VZLYKAT", title: "5. VZLYKAT" },
      ],
      words: [
        {
          text: "lyžař",
          target: "LYZE",
          hint: "„lyžař“ jezdí na lyžích → LYŽE.",
        },
        { text: "lyžování", target: "LYZE", hint: "„lyžování“ → LYŽE." },
        {
          text: "opylovat",
          target: "PYL",
          hint: "Včela „opyluje“ květy pylem → PYL.",
        },
        { text: "pylový", target: "PYL", hint: "„pylový“ → PYL." },
        {
          text: "pelyňkový",
          target: "PELYNEK",
          hint: "„pelyňkový“ čaj → PELYNĚK.",
        },
        { text: "plýtvání", target: "PLYTVAT", hint: "„plýtvání“ → PLÝTVAT." },
        { text: "vzlykot", target: "VZLYKAT", hint: "„vzlykot“ → VZLYKAT." },
        {
          text: "líže (zmrzlinu)",
          target: "TRAP",
          hint: "Chyták! „líže“ (od lízat, Í) → patří do koše!",
        },
        {
          text: "pilný",
          target: "TRAP",
          hint: "Chyták! „pilný“ (pracovitý, I) → patří do koše!",
        },
      ],
    },
    {
      title: "Sada C: Mix příbuzných slov a chytáků",
      chests: [
        { id: "MLYN", title: "1. MLÝN" },
        { id: "LYSY", title: "2. LYSÝ" },
        { id: "PYL", title: "3. PYL" },
        { id: "PLYTVAT", title: "4. PLÝTVAT" },
        { id: "SLYSET", title: "5. SLYŠET" },
      ],
      words: [
        { text: "mlýnský", target: "MLYN", hint: "„mlýnský“ kámen → MLÝN." },
        {
          text: "lyska (pták)",
          target: "LYSY",
          hint: "Pták „lyska“ má lysinu na čele → LYSÝ.",
        },
        {
          text: "opylovač",
          target: "PYL",
          hint: "„opylovač“ přenáší pyl → PYL.",
        },
        {
          text: "neplýtvej",
          target: "PLYTVAT",
          hint: "„neplýtvej“ → PLÝTVAT.",
        },
        { text: "neslyšící", target: "SLYSET", hint: "„neslyšící“ → SLYŠET." },
        {
          text: "lis (na ovoce)",
          target: "TRAP",
          hint: "Chyták! „lis“ na ovoce (měkké I) → do koše!",
        },
        {
          text: "líska (keř)",
          target: "TRAP",
          hint: "Chyták! Keř „líska“ (měkké Í) → do koše!",
        },
        {
          text: "plít (plevel)",
          target: "TRAP",
          hint: "Chyták! Činnost „plít“ (měkké Í) → do koše!",
        },
      ],
    },
  ];

  const chosen = sets[Math.floor(Math.random() * sets.length)];
  const chests = chosen.chests.map((c) => ({ ...c, items: [] }));
  const words = shuffle(chosen.words).map((w) => ({ ...w, done: false }));

  let trapItems = [];
  let selectedWordIdx = null;

  function updateHint() {
    const nextWord = words.find((w) => !w.done);
    if (nextWord)
      state.currentHint = `Kartička „${nextWord.text}“: ${nextWord.hint}`;
  }

  function handlePlace(wordIdx, targetId) {
    const word = words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") trapItems.push(word.text);
      else chests.find((c) => c.id === targetId)?.items.push(word.text);

      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();

      if (words.every((w) => w.done)) {
        container.innerHTML = `
          <div class="mirror-sentence-box" style="margin-bottom: 0;">
            <div class="step-counter">${chosen.title} • Hotovo!</div>
            <div>Výborně! Roztřídil jsi všechny kartičky i chytáky!</div>
          </div>
        `;
        completeTrainerRound(2);
      } else {
        draw();
      }
    } else {
      recordMistake(`slovo „${word.text}“ dal do „${targetId}“`);
      playError();
      showFeedback(
        word.target === "TRAP"
          ? `Pozor! „${word.text}“ je chyták a patří do koše!`
          : `Slovo „${word.text}“ do této truhličky nepatří.`,
        false,
      );
    }
  }

  function draw() {
    updateHint();
    const remaining = words.filter((w) => !w.done).length;
    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 8px;">
        <span class="step-counter">${chosen.title} • Zbývá kartiček: ${remaining}</span>
      </div>
      <div class="drag-words-pool">
        ${words
          .map((w, i) =>
            w.done
              ? ""
              : `<div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">🪵 ${w.text}</div>`,
          )
          .join("")}
      </div>
      <div class="five-chests-row">
        ${chests
          .map(
            (c) => `
          <div class="chest-dropzone chest-mini" data-target="${c.id}">
            <img src="truhla_y.jpg" alt="${c.title}" class="chest-img-mini" />
            <h4>${c.title}</h4>
            <div class="chest-items">${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}</div>
          </div>`,
          )
          .join("")}
      </div>
      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🗑️ <strong>Koš na chytáky</strong> – sem odlož nepříbuzná slova</div>
        <div class="chest-items">${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}</div>
      </div>
    `;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);
      card.onclick = () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      };
      card.ondragstart = (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
        card.classList.add("dragging");
      };
      card.ondragend = () => card.classList.remove("dragging");
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.onclick = () => {
        if (selectedWordIdx !== null)
          handlePlace(selectedWordIdx, zone.dataset.target);
      };
      zone.ondragover = (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      };
      zone.ondragleave = () => zone.classList.remove("drag-over");
      zone.ondrop = (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        handlePlace(
          Number(e.dataTransfer.getData("text/plain")),
          zone.dataset.target,
        );
      };
    });
  }

  draw();
}

/* === MINIHRA 3: BLUDIŠTĚ MEZI PYTLI (BANKA 14 VĚT -> 6 NÁHODNÝCH KROKŮ) === */
function renderMaze(container) {
  const pathCoords = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
    [3, 2],
    [3, 3],
  ];
  const bank = [
    {
      good: {
        label: "Ve staré mlýnici hlasitě klape dřevěné kolo.",
        hint: "„mlýnici“ (od MLÝN) → tvrdé Ý.",
      },
      bad: {
        label: "Mlynář vynesl z mlína těžký pytel mouky.",
        hint: "„mlýna“ se píše s tvrdým Ý.",
      },
    },
    {
      good: {
        label: "Na návsi rozkvetla vysoká košatá lípa.",
        hint: "„lípa“ není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Pod starou lýpou stojí dřevěná lavička.",
        hint: "Strom „lípa“ má měkké Í.",
      },
    },
    {
      good: {
        label: "V noci nás probudila prudká blýskavice.",
        hint: "„blýskavice“ (od BLÝSKAT SE) → tvrdé Ý.",
      },
      bad: {
        label: "Na obloze se nebezpečně zablísklo.",
        hint: "„zablýsklo“ má tvrdé Ý.",
      },
    },
    {
      good: {
        label: "Babička bydlí v blízké vesnici za lesem.",
        hint: "„blízké“ (od blízko) → měkké Í.",
      },
      bad: {
        label: "Náš kamarád přišel blýž k vodnímu kolu.",
        hint: "„blíž“ (od blízko) má měkké Í.",
      },
    },
    {
      good: {
        label: "Vystoupali jsme až na větrnou Lysou horu.",
        hint: "„Lysou“ (od LYSÝ) → tvrdé Ý.",
      },
      bad: {
        label: "Na louce se objevila velká hlinitá lisina.",
        hint: "„lysina“ (od LYSÝ) má tvrdé Y.",
      },
    },
    {
      good: {
        label: "Dědeček vylisoval sladkou jablečnou šťávu.",
        hint: "„vylisoval“ (od lis) → měkké I.",
      },
      bad: {
        label: "V sadu jsme nasbírali plný košík lýskových oříšků.",
        hint: "Keř „líska“ má měkké Í.",
      },
    },
    {
      good: {
        label: "Včely sbírají z jarních květů žlutý pyl.",
        hint: "Květový „pyl“ → tvrdé Y.",
      },
      bad: {
        label: "Čmelák opiluje rozkvetlou jabloní.",
        hint: "„opyluje“ (od PYL) má tvrdé Y.",
      },
    },
    {
      good: {
        label: "Žíznivý jelen pil čistou vodu ze studánky.",
        hint: "„pil“ (od pít) → měkké I.",
      },
      bad: {
        label: "Náš dědeček je velmi pylný a pracovitý.",
        hint: "„pilný“ má měkké I.",
      },
    },
    {
      good: {
        label: "Nikdy zbytečně neplýtvej pitnou vodou.",
        hint: "„neplýtvej“ (od PLÝTVAT) → tvrdé Ý.",
      },
      bad: {
        label: "Musíme pečlivě vyplít celý záhonek mrkve.",
        hint: "Činnost „vyplít“ (vytrhat plevel) má měkké Í.",
      },
    },
    {
      good: {
        label: "Z dálky jsme slyšeli tichý dětský vzlykot.",
        hint: "„slyšeli“ i „vzlykot“ mají tvrdé Y.",
      },
      bad: {
        label: "U potoka se najednou rozvzlýkalo malé kotě.",
        hint: "„rozvzlykalo“ má tvrdé Y.",
      },
    },
    {
      good: {
        label: "V potoce za mlýnem klidně plyne čistá voda.",
        hint: "„plyne“ (od PLYNOUT) → tvrdé Y.",
      },
      bad: {
        label: "Čas na prázdninách vždy rychle upline.",
        hint: "„uplyne“ (od PLYNOUT) má tvrdé Y.",
      },
    },
    {
      good: {
        label: "Malé kotě si vesele líže tlapku.",
        hint: "„líže“ (od lízat) → měkké Í.",
      },
      bad: {
        label: "Na horách jsme si zapůjčili nové liže.",
        hint: "„lyže“ mají tvrdé Y.",
      },
    },
  ];

  const steps = shuffle(bank).slice(0, 6);
  let stepIdx = 0;
  let hasWeb = false;
  let swapOrder = false;

  function renderSvgMaze(currentStep, showWeb) {
    const cell = 68,
      pad = 16,
      w = 4 * cell + pad * 2,
      h = 4 * cell + pad * 2;
    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords
        .slice(0, currentStep + 1)
        .some(([pc, pr]) => pc === c && pr === r);

    let cellsSvg = "";
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = pad + c * cell,
          y = pad + r * cell;
        cellsSvg += !isPath(c, r)
          ? `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12" fill="#5c361a" stroke="#4a2c16" stroke-width="2.5" />`
          : `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12" fill="${isVisited(c, r) ? "rgba(254,243,199,0.96)" : "rgba(255,251,235,0.75)"}" stroke="${isVisited(c, r) ? "#f59e0b" : "rgba(180,130,70,0.45)"}" stroke-width="2" />`;
      }
    }

    const goal = pathCoords[pathCoords.length - 1];
    const cur = pathCoords[currentStep];
    return `
      <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
        <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="20" fill="rgba(34,22,12,0.82)" stroke="#d97706" stroke-width="4" />
        ${cellsSvg}
        <g transform="translate(${pad + goal[0] * cell + cell / 2}, ${pad + goal[1] * cell + cell / 2})">
          <circle r="22" fill="#fef08a" /><text y="8" text-anchor="middle" font-size="26">🏆</text>
        </g>
        <g transform="translate(${pad + cur[0] * cell + cell / 2}, ${pad + cur[1] * cell + cell / 2})">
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
              <div class="step-counter">Cíl dosažen! 6 / 6 kroků</div>
              <p class="maze-prompt">🌾 Pytel mouky úspěšně prošel bludištěm!</p>
            </div>
          </div>`;
        completeTrainerRound(3);
      } else draw();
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
          <p class="maze-prompt">Vyber pravopisně správnou větu:</p>
          <div class="maze-signs-col">${swapOrder ? btnBad + btnGood : btnGood + btnBad}</div>
        </div>
      </div>`;
  }

  window._mazePick = choose;
  draw();
}

/* === MINIHRA 4: MLYNÁŘOVA KNIHA (5 NÁHODNÝCH DOPISŮ PO 3 CHYBÁCH) === */
function renderBook(container) {
  const letters = [
    {
      title: "Zápis z účetní knihy mlýna",
      hint: "Hledej 3 chyby: mlýn, neplyne a lyže.",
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
        { t: "klidně", err: false },
        { t: "nepline,", err: true, fix: "neplyne," },
        { t: "a", err: false },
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
      title: "Vzkaz pro mlynářského učně",
      hint: "Hledej 3 chyby: blýská, slyšet a pyl.",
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
        { t: "Zameť", err: false },
        { t: "spadané", err: false },
        { t: "listí", err: false },
        { t: "i", err: false },
        { t: "žlutý", err: false },
        { t: "květový", err: false },
        { t: "pil.", err: true, fix: "pyl." },
      ],
    },
    {
      title: "Pozdrav od hajného z hor",
      hint: "Hledej 3 chyby: Lysou, vzlyká a lyska.",
      tokens: [
        { t: "Včera", err: false },
        { t: "jsme", err: false },
        { t: "vystoupali", err: false },
        { t: "na", err: false },
        { t: "Lisou", err: true, fix: "Lysou" },
        { t: "horu.", err: false },
        { t: "U", err: false },
        { t: "chalupy", err: false },
        { t: "stojí", err: false },
        { t: "lis", err: false },
        { t: "na", err: false },
        { t: "ovoce", err: false },
        { t: "a", err: false },
        { t: "líska.", err: false },
        { t: "Malý", err: false },
        { t: "chlapec", err: false },
        { t: "hlasitě", err: false },
        { t: "vzlíká.", err: true, fix: "vzlyká." },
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
    {
      title: "Rada starého bylináře",
      hint: "Hledej 3 chyby: pelyněk, neplýtvej a lýtko.",
      tokens: [
        { t: "Na", err: false },
        { t: "bolavý", err: false },
        { t: "žaludek", err: false },
        { t: "si", err: false },
        { t: "uvař", err: false },
        { t: "hořký", err: false },
        { t: "peliněk.", err: true, fix: "pelyněk." },
        { t: "Bylinkami", err: false },
        { t: "nikdy", err: false },
        { t: "zbytečně", err: false },
        { t: "neplítvej!", err: true, fix: "neplýtvej!" },
        { t: "Při", err: false },
        { t: "cestě", err: false },
        { t: "lesem", err: false },
        { t: "si", err: false },
        { t: "dávej", err: false },
        { t: "pozor,", err: false },
        { t: "ať", err: false },
        { t: "si", err: false },
        { t: "neodřeš", err: false },
        { t: "lítko.", err: true, fix: "lýtko." },
      ],
    },
    {
      title: "Zpráva z včelína u potoka",
      hint: "Hledej 3 chyby: opylují, plyne a blýskavice.",
      tokens: [
        { t: "Pilné", err: false },
        { t: "včely", err: false },
        { t: "celé", err: false },
        { t: "dopoledne", err: false },
        { t: "opilují", err: true, fix: "opylují" },
        { t: "rozkvetlou", err: false },
        { t: "lípu.", err: false },
        { t: "Čas", err: false },
        { t: "na", err: false },
        { t: "louce", err: false },
        { t: "klidně", err: false },
        { t: "pline,", err: true, fix: "plyne," },
        { t: "ale", err: false },
        { t: "večer", err: false },
        { t: "přijde", err: false },
        { t: "prudká", err: false },
        { t: "blískavice.", err: true, fix: "blýskavice." },
      ],
    },
  ];

  const cur = letters[Math.floor(Math.random() * letters.length)];
  let selected = new Set();
  let evaluated = false;

  function toggleWord(idx) {
    if (evaluated) return;
    document.getElementById("station-feedback").classList.add("hidden");
    if (selected.has(idx)) selected.delete(idx);
    else {
      if (selected.size >= 3) {
        showFeedback("Už máš označená 3 slova! Jedno nejprve odklikni.", false);
        return;
      }
      selected.add(idx);
    }
    draw();
  }

  function submitLetter() {
    if (evaluated) return;
    if (selected.size < 3) {
      showFeedback(`Označil jsi zatím jen ${selected.size} ze 3 slov.`, false);
      return;
    }

    let correctCount = 0;
    selected.forEach((idx) => {
      if (cur.tokens[idx].err) correctCount++;
    });

    evaluated = true;
    draw();

    if (correctCount === 3) {
      completeTrainerRound(4);
    } else {
      recordMistake(`trenažér dopis: našel ${correctCount}/3 chyb`);
      playError();
      showFeedback(
        `Správně jsi našel ${correctCount} ze 3 chyb. Zkus to opravit znovu!`,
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

  function draw() {
    state.currentHint = cur.hint;
    const allCorrect =
      evaluated &&
      selected.size === 3 &&
      [...selected].every((i) => cur.tokens[i].err);

    const wordsHtml = cur.tokens
      .map((tok, idx) => {
        const isSel = selected.has(idx);
        let cls = "book-word";
        let displayText = tok.t;
        if (!evaluated && isSel) cls += " book-word-selected";
        else if (evaluated && isSel && tok.err) {
          cls += " fixed";
          displayText = tok.fix;
        } else if (evaluated && isSel && !tok.err) cls += " book-word-wrong";
        return `<span class="${cls}" onclick="window._bookToggle(${idx})">${displayText}</span>`;
      })
      .join(" ");

    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 10px;">
        <span class="step-counter">${cur.title} • Označeno: ${selected.size} / 3 slov</span>
      </div>
      <div class="book-page">${wordsHtml}</div>
      <div style="text-align: center; margin-top: 14px;">
        ${
          !evaluated
            ? `<button class="btn-primary" onclick="window._bookSubmit()">✉️ Zkontrolovat dopis (${selected.size}/3)</button>`
            : !allCorrect
              ? `<button class="btn-primary" onclick="window._bookRetry()">🔄 Opravit výběr</button>`
              : ""
        }
      </div>
    `;
  }

  window._bookToggle = toggleWord;
  window._bookSubmit = submitLetter;
  window._bookRetry = retryLetter;
  draw();
}

/* === MINIHRA 5: MOUČNÁ VÁHA (BANKA 10 HÁDANEK -> VŽDY 4 NÁHODNÉ) === */
function renderScale(container) {
  const bank = [
    {
      question:
        "Jak se říká prudké bouřce, při které na obloze šlehají blesky?",
      options: [
        {
          text: "blýskavice",
          ok: true,
          explain: "„blýskavice“ (od BLÝSKAT SE) → tvrdé Ý.",
        },
        {
          text: "blískavice",
          ok: false,
          hint: "Patří tam tvrdé Ý (od BLÝSKAT SE).",
        },
        { text: "blízko", ok: false, hint: "„blízko“ znamená nedaleko." },
      ],
    },
    {
      question: "Jak se jmenuje léčivá bylina s velmi hořkou chutí na žaludek?",
      options: [
        {
          text: "pelyněk",
          ok: true,
          explain: "„pelyněk“ je vyjmenované slovo po L → tvrdé Y.",
        },
        { text: "peliněk", ok: false, hint: "„pelyněk“ má tvrdé Y." },
        { text: "lípa", ok: false, hint: "„lípa“ je strom se sladkými květy." },
      ],
    },
    {
      question:
        "Který černý vodní pták má na čele výraznou bílou holou skvrnu?",
      options: [
        {
          text: "lyska",
          ok: true,
          explain: "Vodní pták „lyska“ má lysinu na čele (od LYSÝ) → tvrdé Y.",
        },
        { text: "líska", ok: false, hint: "„líska“ je keř s oříšky." },
        { text: "liska", ok: false, hint: "Patří tam tvrdé Y (od LYSÝ)." },
      ],
    },
    {
      question:
        "Jak nazýváme těžký kruhový kámen ve mlýně, kterým se mele obilí?",
      options: [
        {
          text: "mlýnský kámen",
          ok: true,
          explain: "„mlýnský“ (od MLÝN) → tvrdé Ý.",
        },
        { text: "mlínský kámen", ok: false, hint: "„mlýnský“ má tvrdé Ý." },
        {
          text: "mletý kámen",
          ok: false,
          hint: "Kámen se nemele, kámen mele obilí.",
        },
      ],
    },
    {
      question:
        "Jak jedním slovem nazveme tiché přerušované vzlykání při pláči?",
      options: [
        {
          text: "vzlykot",
          ok: true,
          explain: "„vzlykot“ (od VZLYKAT) → tvrdé Y.",
        },
        { text: "vzlikot", ok: false, hint: "„vzlykot“ má tvrdé Y." },
        { text: "sluch", ok: false, hint: "„sluch“ je smysl, kterým slyšíme." },
      ],
    },
    {
      question: "Co sbírají včely z rozkvetlých květů na svých nožičkách?",
      options: [
        {
          text: "květový pyl",
          ok: true,
          explain: "Květový „pyl“ je vyjmenované slovo po L → tvrdé Y.",
        },
        { text: "květový pil", ok: false, hint: "Květový „pyl“ má tvrdé Y." },
        {
          text: "listí",
          ok: false,
          hint: "Včely sbírají sladký pyl a nektar.",
        },
      ],
    },
    {
      question:
        "Jak se jmenuje sportovní náčiní, na kterém jezdíme v zimě ze svahu?",
      options: [
        {
          text: "lyže",
          ok: true,
          explain: "„lyže“ jsou vyjmenované slovo po L → tvrdé Y.",
        },
        { text: "liže", ok: false, hint: "„lyže“ mají tvrdé Y." },
        { text: "lípa", ok: false, hint: "„lípa“ je listnatý strom." },
      ],
    },
    {
      question: "Jak se nazývá zadní svalnatá část lidské nohy pod kolenem?",
      options: [
        {
          text: "lýtko",
          ok: true,
          explain: "„lýtko“ je vyjmenované slovo po L → tvrdé Ý.",
        },
        { text: "lítko", ok: false, hint: "„lýtko“ má tvrdé Ý." },
        {
          text: "lysina",
          ok: false,
          hint: "„lysina“ je holé místo bez vlasů.",
        },
      ],
    },
  ];

  const riddles = shuffle(bank)
    .slice(0, 4)
    .map((r) => ({
      ...r,
      options: shuffle(r.options),
    }));

  let idx = 0;
  let balanced = false;
  let tiltAngle = -12;
  let pickedWord = "???";
  let lastExplanation = "";

  function renderSvgScale(angle, isBalanced, leftWord, rightWord) {
    return `
      <svg viewBox="0 0 560 250" class="modern-scale-svg">
        <rect x="165" y="214" width="230" height="22" rx="11" fill="#5c361a" stroke="#fbbf24" stroke-width="2" />
        <rect x="271" y="54" width="18" height="160" rx="8" fill="#d97706" stroke="#78350f" stroke-width="1.5" />
        <polygon points="280,22 273,34 287,34" fill="${isBalanced ? "#22c55e" : "#f59e0b"}" />
        <g transform="translate(280, 68) rotate(${angle})" style="transition: transform 0.5s ease;">
          <rect x="-185" y="-6" width="370" height="12" rx="6" fill="#d97706" stroke="#78350f" stroke-width="1.5" />
          <g transform="translate(-165, 0) rotate(${-angle})">
            <line x1="0" y1="0" x2="-48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <path d="M-36,76 C-44,44 -26,24 -12,24 L12,24 C26,24 44,44 36,76 Z" fill="#fef3c7" stroke="#b45309" stroke-width="2" />
            <text y="53" text-anchor="middle" font-size="13" font-weight="900" fill="#78350f">${leftWord}</text>
            <path d="M-56,78 Q0,96 56,78 Z" fill="#d97706" />
          </g>
          <g transform="translate(165, 0) rotate(${-angle})">
            <line x1="0" y1="0" x2="-48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="78" stroke="#d97706" stroke-width="2.5" />
            ${
              rightWord !== "???"
                ? `<path d="M-42,76 C-50,44 -30,24 -14,24 L14,24 C30,24 50,44 42,76 Z" fill="#fef3c7" stroke="${isBalanced ? "#16a34a" : "#dc2626"}" stroke-width="2.5" />
                   <text y="53" text-anchor="middle" font-size="12.5" font-weight="900" fill="${isBalanced ? "#14532d" : "#7f1d1d"}">${rightWord}</text>`
                : `<text y="64" text-anchor="middle" font-size="14" font-weight="800" fill="rgba(254,243,199,0.8)">Prázdná miska</text>`
            }
            <path d="M-56,78 Q0,96 56,78 Z" fill="#d97706" />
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
      if (idx === riddles.length - 1) completeTrainerRound(5);
    } else {
      tiltAngle = 11;
      recordMistake(`trenažér hádanka: zvolil „${opt.text}“`);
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
    state.currentHint = `Nápověda: ${r.options.find((o) => o.ok).explain}`;
    container.innerHTML = `
      <div class="scale-arena">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka ${idx + 1} z ${riddles.length} ${balanced ? "• ⚖️ VYVÁŽENO!" : ""}</div>
          <p class="scale-riddle-text">${r.question}</p>
        </div>
        ${renderSvgScale(tiltAngle, balanced, `Hádanka ${idx + 1}`, pickedWord)}
        ${
          balanced
            ? `<div class="scale-answer-panel">
                <div class="scale-answer-msg">✅ ${lastExplanation}</div>
                ${idx < riddles.length - 1 ? `<button class="btn-primary" onclick="window._scaleNext()">Další hádanka (${idx + 2}/${riddles.length}) ➡</button>` : ""}
              </div>`
            : `<div class="scale-sacks-row">
                ${r.options.map((o, i) => `<button class="flour-sack-btn" onclick="window._scalePick(${i})"><span class="sack-icon">🌾</span><span>${o.text}</span></button>`).join("")}
              </div>`
        }
      </div>
    `;
  }

  window._scalePick = pickSack;
  window._scaleNext = nextRiddle;
  draw();
}

/* === DIPLOM A ULOŽENÍ VÝSLEDKŮ DO TABULKY === */
function finishTrainer() {
  sendResultsToSheets();

  const vodnikWidget = document.getElementById("vodnik-widget");
  if (vodnikWidget) vodnikWidget.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");

  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").innerHTML = `
    ⭐ Celkem splněných sad: <strong>${totalStars()}</strong>
    (Zrcadla: ${state.starsByStation[1]}⭐ • Truhličky: ${state.starsByStation[2]}⭐ • Bludiště: ${state.starsByStation[3]}⭐ • Kniha: ${state.starsByStation[4]}⭐ • Váha: ${state.starsByStation[5]}⭐)<br/>
    ${state.mistakes === 0 ? "🌟 Perfektní výkon bez jediné chyby!" : `Opravených zádrhelů během tréninku: ${state.mistakes}`}
  `;
  playSuccess();
}

function backToTrainerMap() {
  document.getElementById("screen-victory").classList.add("hidden");
  showMap();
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

/* === PROPOJENÍ S GOOGLE TABULKOU === */
async function verifyAndStartGame() {
  if (IS_DEMO) {
    const nameInput = document.getElementById("player-name");
    state.accessCode = "DEMO";
    state.studentName = (nameInput && nameInput.value.trim()) || "Demo hráč";
    state.startTime = Date.now();
    startGame();
    return;
  }
  const codeInput = document.getElementById("class-code");
  const nameInput = document.getElementById("player-name");
  const errBox = document.getElementById("login-error");
  const code = codeInput.value.trim().toUpperCase();

  if (!code) {
    errBox.textContent = "Zadej prosím přístupový kód.";
    errBox.classList.remove("hidden");
    return;
  }

  errBox.classList.add("hidden");
  const btn = document.querySelector("#screen-intro .btn-primary");
  const origText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "⏳ Ověřuji kód...";

  try {
    const res = await fetch(
      `${SHEETS_API_URL}?action=check&code=${encodeURIComponent(code)}`,
    );
    const data = await res.json();

    if (data.valid) {
      state.accessCode = code;
      if (!nameInput.value.trim() && data.name) nameInput.value = data.name;
      state.studentName = nameInput.value.trim() || "Mladý mlynář";
      state.startTime = Date.now();
      startGame();
    } else {
      errBox.textContent = data.message || "Neplatný přístupový kód.";
      errBox.classList.remove("hidden");
    }
  } catch (e) {
    errBox.textContent =
      "Nepodařilo se spojit s tabulkou. Zkontroluj připojení k internetu.";
    errBox.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = origText;
  }
}

function recordMistake(detail) {
  state.mistakes++;
  if (state.currentStation) {
    state.mistakesByStation[state.currentStation] =
      (state.mistakesByStation[state.currentStation] || 0) + 1;
  }
  if (detail)
    state.mistakeDetails.push(`[Trenažér ${state.currentStation}] ${detail}`);
}

async function sendResultsToSheets() {
  if (!state.accessCode) return;

  const elapsedSec = Math.floor(
    (Date.now() - (state.startTime || Date.now())) / 1000,
  );
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;

  const hintsSummary =
    state.hintsUsed === 0
      ? "0× (bez nápovědy)"
      : `${state.hintsUsed}× (${state.hintDetails.join(", ")})`;

  const payload = {
    code: state.accessCode,
    name: `${state.studentName} [${GAME_LEVEL_LABEL} – ${totalStars()}⭐]`,
    timeFormatted: `${mins} min ${secs} s`,
    totalMistakes: state.mistakes,
    mistakesByStation: state.mistakesByStation,
    mistakeDetails: state.mistakeDetails.join("; "),
    hintsUsed: state.hintsUsed,
    hintsSummary: hintsSummary,
  };

  try {
    await fetch(SHEETS_API_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    console.error("Chba při ukládání výsledků:", e);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  if (IS_DEMO) {
    const floatingHubBtn = document.getElementById("hub-floating-btn");
    if (floatingHubBtn) floatingHubBtn.href = "index.html?demo=1";
  }
});

/* === POTVRZENÍ ODCHODU ZE HRY NA VÝBĚR HRY === */
function confirmLeaveGame(event) {
  const introScreen = document.getElementById("screen-intro");
  // Pokud hra ještě nezačala (jsme na úvodní obrazovce), pustíme žáka hned bez dotazu
  if (introScreen && !introScreen.classList.contains("hidden")) {
    return true;
  }

  // Pokud je hra rozehraná, zastavíme okamžitý odchod a otevřeme potvrzovací okno
  if (event) event.preventDefault();
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.remove("hidden");
  return false;
}

function closeLeaveModal() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.add("hidden");
}

function goToHubNow() {
  const btn = document.getElementById("hub-floating-btn");
  window.location.href = btn ? btn.href : "index.html";
}
