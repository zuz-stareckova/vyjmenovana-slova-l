/* === STAV HRY === */
const state = {
  playerName: "Mlynářský učeň",
  classCode: "",
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint: "Klikni na kterékoliv ze 5 stanovišť na mapě mlýna a získej všechny číslice kódu k truhle!",
  soundOn: true,
  mistakes: 0
};

/* === KÓDY STANOVIŠŤ === */
const stationCodes = { 1: "6", 2: "2", 3: "8", 4: "5", 5: "1" };

/* === ZVUKOVÉ EFETY (Web Audio API) === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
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

/* === NAVIGACE MEZI OBRAZOVKAMI === */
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

function showMap() {
  state.currentStation = 0;
  state.currentHint = "Klikni na kterékoliv ze 5 stanovišť na mapě mlýna. Za každé splněné stanoviště se ti nahoře odemkne jedna číslice kódu k truhle!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  const backBtn = document.getElementById("btn-back-map");
    if (backBtn) backBtn.classList.add("hidden");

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
    if (hintEl) hintEl.textContent = "Hurá! Máš všech 5 číslic kódu (6-2-8-5-1). Klikni na truhlu s pokladem a odemkni ji!";
  } else {
    if (chestLabel) chestLabel.textContent = `🔒 Truhla s pokladem (${count}/5)`;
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
  showFeedback(`Výborně! Získal jsi číslici ${stationCodes[id]} do kódu. Vracíme se na mapu...`, true);
  setTimeout(showMap, 1600);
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
    bg: "mlyn_zrcadla.jpg"
  },
  2: {
    title: "2. Truhličky pokladů",
    desc: "Přetáhni každou kartičku se slovem myší (nebo prstem) do správné truhličky!",
    bg: "mlyn_pytle.jpg"
  },
  3: {
    title: "3. Bludiště mezi pytli mouky",
    desc: "Vyber správné písmeno (I/Í nebo Y/Ý) na rozcestí a doveď mlynáře k východu!",
    bg: "mlyn_puda.jpg"
  },
  4: {
    title: "4. Mlynářova účetní kniha",
    desc: "V zápisu jsou 4 pravopisné chyby. Klikni přímo na chybně napsaná slova a oprav je!",
    bg: "mlyn_stul.jpg"
  },
  5: {
    title: "5. Moučná váha",
    desc: "Vyvaž misku správným závažím podle hádanky.",
    bg: "mlyn_vaha.jpg"
  }
};

function openStation(id) {
  const backBtn = document.getElementById("btn-back-map");
    if (backBtn) backBtn.classList.remove("hidden");
  state.currentStation = id;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
  document.getElementById("station-bg").style.backgroundImage = `url('${cfg.bg}')`;

  const body = document.getElementById("station-body");
  body.innerHTML = "";

  if (id === 1) renderMirrors(body);
  if (id === 2) renderChests(body);
  if (id === 3) renderMaze(body);
  if (id === 4) renderBook(body);
  if (id === 5) renderScale(body);
}

/* === MINIHRA 1: ZRCADLOVÁ SÍŇ (10 VĚT) === */
function renderMirrors(container) {
  const questions = [
    {
      sentence: "Na podzim začalo ze stromů opadávat ___.",
      options: ["listí", "lystí"],
      correct: "listí",
      hint: "Slovo „listí“ (od slova list) není vyjmenované slovo po L, proto píšeme měkké I."
    },
    {
      sentence: "Mlynář začal v mlýnici ___ čerstvé obilí.",
      options: ["mlít", "mlýt"],
      correct: "mlít",
      hint: "Pozor na chyták! Stavba je „mlýn“ (tvrdé Ý), ale činnost „mlít“ obilí se píše s měkkým Í!"
    },
    {
      sentence: "Na obloze se během bouřky silně ___.",
      options: ["blýská", "blíská"],
      correct: "blýská",
      hint: "Slovo „blýskat se“ patří mezi vyjmenovaná slova po L, proto píšeme tvrdé Ý."
    },
    {
      sentence: "V zimě jsme sjížděli kopec na nových ___.",
      options: ["lyžích", "ližích"],
      correct: "lyžích",
      hint: "Slovo „lyže“ je vyjmenované slovo po L, proto ve slově „lyžích“ píšeme tvrdé Y."
    },
    {
      sentence: "V neděli jsme navštívili sousední ___ vesnici.",
      options: ["blízkou", "blýzkou"],
      correct: "blízkou",
      hint: "„Blízká“ znamená nedaleko (od slova blízko) – není to vyjmenované slovo, píšeme měkké Í."
    },
    {
      sentence: "Včely na rozkvetlé louce sbírají sladký ___.",
      options: ["pyl", "pil"],
      correct: "pyl",
      hint: "Květový „pyl“ je vyjmenované slovo po L (tvrdé Y), zatímco „pil“ je od slova pít vodu (měkké I)."
    },
    {
      sentence: "Žíznivý poutník u studánky rychle ___ čistou vodu.",
      options: ["pyl", "pil"],
      correct: "pil",
      hint: "Poutník vodu „pil“ (od slova pít) – píšeme měkké I, květový „pyl“ se píše s tvrdým Y."
    },
    {
      sentence: "Na zahradě jsme na podzim vytáhli dřevěný ___ na jablka.",
      options: ["lys", "lis"],
      correct: "lis",
      hint: "Zařízení na lisování ovoce je „lis“ (měkké I). Tvrdé Y píšeme jen ve slově „lysý“ (holý, bez vlasů)."
    },
    {
      sentence: "Starý mlynář má na hlavě už velkou ___ pleš.",
      options: ["lysou", "lisou"],
      correct: "lysou",
      hint: "„Lysý“ (holý, bez vlasů nebo listí) je vyjmenované slovo po L, proto píšeme tvrdé Y."
    },
    {
      sentence: "Z dálky bylo v lese ___ veselé zpívání ptáků.",
      options: ["slíšet", "slyšet"],
      correct: "slyšet",
      hint: "„Slyšet“ je hned první vyjmenované slovo po L, proto píšeme tvrdé Y."
    }
  ];
  let idx = 0;

  function draw() {
    const q = questions[idx];
    state.currentHint = `Slovo ${idx + 1} z ${questions.length}: ${q.hint}`;
    container.innerHTML = `
      <div class="mirror-sentence-box">
        <div class="step-counter">Slovo ${idx + 1} z ${questions.length}</div>
        <div>${q.sentence}</div>
      </div>
      <div class="mirrors-row">
        ${q.options.map(opt => `<button class="oval-mirror" data-val="${opt}">${opt}</button>`).join("")}
      </div>
    `;
    container.querySelectorAll(".oval-mirror").forEach(btn => {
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
          state.mistakes++;
          playError();
          showFeedback("Tohle zrcadlo klame! Zkus druhé zrcadlo (nebo mrkni na nápovědu nahoře).", false);
        }
      };
    });
  }
  draw();
}

/* === MINIHRA 2: TRUHLIČKY POKLADŮ (FYZICKÉ PŘETAHOVÁNÍ DRAG & DROP + DOTYK) === */
function renderChests(container) {
  const words = [
    { text: "blýská se", type: "Y", hint: "„blýská se“ je vyjmenované slovo po L → patří do truhličky Y / Ý." },
    { text: "lízátko", type: "I", hint: "„lízátko“ (od slova lízat) není vyjmenované slovo → patří do truhličky I / Í." },
    { text: "polykat", type: "Y", hint: "„polykat“ je vyjmenované slovo po L → patří do truhličky Y / Ý." },
    { text: "malina", type: "I", hint: "„malina“ není vyjmenované slovo po L → patří do truhličky I / Í." },
    { text: "pelyněk", type: "Y", hint: "„pelyněk“ (hořká bylina) je vyjmenované slovo po L → patří do truhličky Y / Ý." },
    { text: "lípa", type: "I", hint: "„lípa“ (strom) není vyjmenované slovo po L → patří do truhličky I / Í." }
  ];
  const chestY = [];
  const chestI = [];

  function updateHint() {
    const nextWord = words.find(w => !w.done);
    if (nextWord) {
      state.currentHint = `Přetáhni kartičku „${nextWord.text}“ do správné truhličky. ${nextWord.hint}`;
    }
  }

  function handleDrop(wordIdx, targetType) {
    const word = words[wordIdx];
    if (!word || word.done) return;
    if (word.type === targetType) {
      word.done = true;
      if (targetType === "Y") chestY.push(word.text);
      else chestI.push(word.text);
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      if (words.every(w => w.done)) {
        draw();
        completeStation(2);
      } else {
        draw();
      }
    } else {
      state.mistakes++;
      playError();
      showFeedback(`Slovo „${word.text}“ do této truhličky nepatří! Zkus druhou truhličku.`, false);
    }
  }

  function draw() {
    updateHint();
    container.innerHTML = `
      <div class="drag-words-pool" id="words-pool">
        ${words.map((w, i) => w.done ? "" : `<div class="drag-card" draggable="true" data-i="${i}">🪵 ${w.text}</div>`).join("")}
      </div>
      <div class="chests-grid">
        <div class="chest-dropzone" id="drop-y" data-type="Y">
          <img src="truhla_y.jpg" alt="Truhlička Y / Ý" class="chest-img" />
          <h3>Truhlička Y / Ý</h3>
          <p class="chest-sub">Vyjmenovaná a příbuzná slova</p>
          <div class="chest-items">${chestY.map(t => `<span class="sorted-badge">${t}</span>`).join("")}</div>
        </div>
        <div class="chest-dropzone" id="drop-i" data-type="I">
          <img src="truhla_i.jpg" alt="Truhlička I / Í" class="chest-img" />
          <h3>Truhlička I / Í</h3>
          <p class="chest-sub">Ostatní slova s měkkým I / Í</p>
          <div class="chest-items">${chestI.map(t => `<span class="sorted-badge">${t}</span>`).join("")}</div>
        </div>
      </div>
    `;

    container.querySelectorAll(".drag-card").forEach(card => {
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", card.dataset.i);
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));

      let activeTouch = false;
      card.addEventListener("touchstart", () => {
        activeTouch = true;
        card.classList.add("dragging");
      }, { passive: true });
      card.addEventListener("touchend", (e) => {
        if (!activeTouch) return;
        activeTouch = false;
        card.classList.remove("dragging");
        const touch = e.changedTouches[0];
        const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
        const zone = targetEl ? targetEl.closest(".chest-dropzone") : null;
        if (zone) handleDrop(Number(card.dataset.i), zone.dataset.type);
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach(zone => {
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        const idx = Number(e.dataTransfer.getData("text/plain"));
        handleDrop(idx, zone.dataset.type);
      });
    });
  }
  draw();
}

/* === MINIHRA 3: MODERNÍ KLIKACÍ BLUDIŠTĚ MEZI PYTLI MOUKY === */
function renderMaze(container) {
  const steps = [
    {
      word: "ml_nář",
      choices: ["i", "y"],
      correct: "y",
      hint: "Slovo „mlynář“ je příbuzné ke slovu „mlýn“, proto píšeme tvrdé Y."
    },
    {
      word: "pl_nout",
      choices: ["i", "y"],
      correct: "y",
      hint: "„Plynout“ (např. voda plyne) je vyjmenované slovo po L → píšeme tvrdé Y."
    },
    {
      word: "l_skový oříšek",
      choices: ["í", "ý"],
      correct: "í",
      hint: "Pozor na chyták! Keř je „líska“ (měkké Í), nikoli „lysý“ (bez vlasů, tvrdé Y)."
    },
    {
      word: "sl_šet",
      choices: ["i", "y"],
      correct: "y",
      hint: "„Slyšet“ je hned první vyjmenované slovo po L → píšeme tvrdé Y."
    },
    {
      word: "p_l z květů",
      choices: ["i", "y"],
      correct: "y",
      hint: "Květový „pyl“ je vyjmenované slovo po L → píšeme tvrdé Y."
    }
  ];

  const waypoints = [
    { x: 10, y: 76 },
    { x: 28, y: 34 },
    { x: 48, y: 68 },
    { x: 66, y: 28 },
    { x: 82, y: 62 },
    { x: 92, y: 24 }
  ];

  let stepIdx = 0;

  function draw() {
    const pos = waypoints[stepIdx];
    const current = steps[stepIdx];
    if (current) {
      state.currentHint = `Krok ${stepIdx + 1}/${steps.length} (${current.word}): ${current.hint}`;
    }

    container.innerHTML = `
      <div class="modern-maze-card">
        <div class="maze-board">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="maze-svg-path">
            <polyline points="10,76 28,34 48,68 66,28 82,62 92,24"
              fill="none" stroke="#fef3c7" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
            <polyline points="10,76 28,34 48,68 66,28 82,62 92,24"
              fill="none" stroke="#d97706" stroke-width="1.5" stroke-dasharray="3,3" stroke-linecap="round" />
          </svg>

          <span class="sack-deco" style="top:18%; left:14%;">🌾</span>
          <span class="sack-deco" style="top:64%; left:26%;">🌾</span>
          <span class="sack-deco" style="top:24%; left:46%;">🌾</span>
          <span class="sack-deco" style="top:72%; left:64%;">🌾</span>
          <span class="sack-deco" style="top:22%; left:78%;">🌾</span>

          <div class="maze-goal" style="left: 92%; top: 24%;">🚪</div>
          <div class="maze-miller" style="left: ${pos.x}%; top: ${pos.y}%;">🧑‍🌾</div>
        </div>

        ${current ? `
          <div class="maze-question-panel">
            <div class="maze-progress">Úsek cesty: <strong>${stepIdx + 1} / ${steps.length}</strong></div>
            <div class="maze-word-prompt">${current.word}</div>
            <div class="maze-choice-buttons">
              ${current.choices.map(ch => `<button class="maze-choice-btn" data-ch="${ch}">${ch.toUpperCase()}</button>`).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;

    container.querySelectorAll(".maze-choice-btn").forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.ch === current.correct) {
          playSuccess();
          document.getElementById("station-feedback").classList.add("hidden");
          stepIdx++;
          draw();
          if (stepIdx >= steps.length) {
            completeStation(3);
          }
        } else {
          state.mistakes++;
          playError();
          if (stepIdx > 0) stepIdx--;
          showFeedback("Tudy cesta nevede! Mlynář se vrátil o krok zpět. Zkus druhé písmeno.", false);
          draw();
        }
      };
    });
  }
  draw();
}

/* === MINIHRA 4: MLYNÁŘOVA ÚČETNÍ KNIHA === */
function renderBook(container) {
  const words = [
    { text: "Dnes", bad: false },
    { text: "ráno", bad: false },
    { text: "jsme", bad: false },
    { text: "vyčistili", bad: false },
    { text: "starý", bad: false },
    { text: "mlin.", fix: "mlýn.", bad: true, hint: "„mlýn“ je vyjmenované slovo po L (píšeme tvrdé Ý)." },
    { text: "Vodník", bad: false },
    { text: "Klapač", bad: false },
    { text: "seděl", bad: false },
    { text: "na", bad: false },
    { text: "lisé", fix: "lysé", bad: true, hint: "„lysý“ (holý, bez listí) je vyjmenované slovo po L (píšeme tvrdé Y)." },
    { text: "vrbě", bad: false },
    { text: "u", bad: false },
    { text: "potoka.", bad: false },
    { text: "V", bad: false },
    { text: "trávě", bad: false },
    { text: "se", bad: false },
    { text: "blískala", fix: "blýskala", bad: true, hint: "„blýskat se“ je vyjmenované slovo po L (píšeme tvrdé Ý)." },
    { text: "ranní", bad: false },
    { text: "rosa", bad: false },
    { text: "a", bad: false },
    { text: "slunce", bad: false },
    { text: "hřálo.", bad: false },
    { text: "Plinul", fix: "Plynul", bad: true, hint: "„plynout“ je vyjmenované slovo po L (píšeme tvrdé Y)." },
    { text: "nám", bad: false },
    { text: "tak", bad: false },
    { text: "krásný", bad: false },
    { text: "den.", bad: false }
  ];

  function updateHint() {
    const remaining = words.filter(w => w.bad && !w.fixed);
    if (remaining.length > 0) {
      state.currentHint = `Zbývá najít ${remaining.length} chybná slova v textu. Nápověda k jednomu z nich: ${remaining[0].hint}`;
    }
  }

  function draw() {
    updateHint();
    const foundCount = words.filter(w => w.bad && w.fixed).length;
    container.innerHTML = `
      <div class="book-status">Nalezené chyby: <strong>${foundCount} / 4</strong></div>
      <div class="book-page">
        ${words.map((w, i) => `
          <span class="selectable-word ${w.fixed ? "fixed" : ""}" data-i="${i}">
            ${w.fixed ? w.fix : w.text}
          </span>
        `).join(" ")}
      </div>
    `;

    container.querySelectorAll(".selectable-word").forEach(el => {
      el.onclick = () => {
        const item = words[Number(el.dataset.i)];
        if (item.bad) {
          if (!item.fixed) {
            item.fixed = true;
            playSuccess();
            document.getElementById("station-feedback").classList.add("hidden");
            draw();
            if (words.filter(x => x.bad).every(x => x.fixed)) {
              completeStation(4);
            }
          }
        } else {
          state.mistakes++;
          playError();
          el.classList.add("wrong-flash");
          setTimeout(() => el.classList.remove("wrong-flash"), 450);
          showFeedback(`Slovo „${item.text.replace(".", "")}“ je napsané správně! Hledej slova po L, kde je chyba.`, false);
        }
      };
    });
  }
  draw();
}

/* === MINIHRA 5: MOUČNÁ VÁHA === */
function renderScale(container) {
  const riddles = [
    {
      q: "Část nohy pod kolenem zezadu:",
      options: ["lítko", "lýtko", "lytko"],
      correct: "lýtko",
      hint: "„Lýtko“ je vyjmenované slovo po L, proto píšeme tvrdé Ý."
    },
    {
      q: "Vodní pták s bílou skvrnou na čele:",
      options: ["líska", "lyska", "liška"],
      correct: "lyska",
      hint: "Vodní pták je „lyska“ (příbuzné ke slovu lysý – má bílou lysinu na čele, píšeme tvrdé Y)."
    },
    {
      q: "Hořká léčivá bylina rostoucí na stráních:",
      options: ["pelinek", "pelyněk", "pelikán"],
      correct: "pelyněk",
      hint: "„Pelyněk“ je vyjmenované slovo po L, proto píšeme tvrdé Y."
    }
  ];
  let idx = 0;
  let balanced = false;

  function draw() {
    const r = riddles[idx];
    state.currentHint = `Hádanka ${idx + 1}/3: ${r.hint}`;
    const tiltAngle = balanced ? 0 : -11;

    container.innerHTML = `
      <div class="scale-layout">
        <div class="riddle-card">Hádanka ${idx + 1}/3: <strong>${r.q}</strong></div>

        <svg width="340" height="175" viewBox="0 0 340 175" class="fancy-scale-svg">
          <defs>
            <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="50%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#b45309"/>
            </linearGradient>
            <linearGradient id="woodGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#451a03"/>
              <stop offset="50%" stop-color="#78350f"/>
              <stop offset="100%" stop-color="#451a03"/>
            </linearGradient>
          </defs>

          <rect x="95" y="154" width="150" height="14" rx="7" fill="url(#woodGrad)" stroke="#fbbf24" stroke-width="1.5"/>
          <rect x="115" y="143" width="110" height="12" rx="5" fill="#92400e"/>
          <rect x="162" y="34" width="16" height="112" rx="6" fill="url(#goldGrad)" stroke="#78350f" stroke-width="1.5"/>
          <circle cx="170" cy="24" r="10" fill="url(#goldGrad)" stroke="#78350f" stroke-width="2"/>

          <g style="transform: rotate(${tiltAngle}deg); transform-origin: 170px 42px; transition: transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <rect x="48" y="38" width="244" height="8" rx="4" fill="url(#goldGrad)" stroke="#78350f" stroke-width="1.5"/>
            <circle cx="170" cy="42" r="11" fill="#fde047" stroke="#78350f" stroke-width="2.5"/>

            <line x1="62" y1="44" x2="40" y2="96" stroke="#b45309" stroke-width="2"/>
            <line x1="62" y1="44" x2="84" y2="96" stroke="#b45309" stroke-width="2"/>
            <path d="M32 96 Q62 118 92 96 Z" fill="url(#goldGrad)" stroke="#78350f" stroke-width="2"/>
            <ellipse cx="62" cy="88" rx="18" ry="12" fill="#fffbeb" stroke="#d97706" stroke-width="2"/>
            <text x="62" y="92" text-anchor="middle" font-size="10" font-weight="bold" fill="#78350f">MOUKA</text>

            <line x1="278" y1="44" x2="256" y2="96" stroke="#b45309" stroke-width="2"/>
            <line x1="278" y1="44" x2="300" y2="96" stroke="#b45309" stroke-width="2"/>
            <path d="M248 96 Q278 118 308 96 Z" fill="url(#goldGrad)" stroke="#78350f" stroke-width="2"/>
            ${balanced ? `
              <rect x="262" y="76" width="32" height="20" rx="5" fill="#fbbf24" stroke="#78350f" stroke-width="2"/>
              <text x="278" y="90" text-anchor="middle" font-size="11" font-weight="bold" fill="#451a03">✔</text>
            ` : ""}
          </g>
        </svg>

        <div class="weights-row">
          ${r.options.map(w => `<button class="weight-btn" data-w="${w}">⚖️ ${w}</button>`).join("")}
        </div>
      </div>
    `;

    container.querySelectorAll(".weight-btn").forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.w === r.correct) {
          playSuccess();
          balanced = true;
          draw();
          setTimeout(() => {
            balanced = false;
            idx++;
            if (idx < riddles.length) {
              document.getElementById("station-feedback").classList.add("hidden");
              draw();
            } else {
              completeStation(5);
            }
          }, 800);
        } else {
          state.mistakes++;
          playError();
          showFeedback("Toto závaží váhu nevyrovná! Zkus jiné.", false);
        }
      };
    });
  }
  draw();
}

/* === CHYTRÁ KONTEXTOVÁ NÁPOVĚDA VODNÍKA KLAPAČE === */
function openHintModal() {
  document.getElementById("hint-modal-text").textContent = state.currentHint;
  document.getElementById("modal-hint").classList.remove("hidden");
}

function closeHintModal() {
  document.getElementById("modal-hint").classList.add("hidden");
}

/* === FINÁLNÍ TRUHLA SE ZÁMKEM === */
function openChestModal() {
  const doneCount = Object.values(state.completed).filter(Boolean).length;
  if (doneCount < 5) {
    playError();
    const hintEl = document.getElementById("klapac-hint");
    if (hintEl) {
      hintEl.textContent = `Truhla je ještě zamčená! Splň nejdříve všech 5 stanovišť (máš ${doneCount} z 5).`;
    }
    return;
  }
  document.getElementById("chest-error").classList.add("hidden");
  document.getElementById("final-code-input").value = "";
  document.getElementById("modal-chest").classList.remove("hidden");
}

function closeChestModal() {
  document.getElementById("modal-chest").classList.add("hidden");
}

function checkChestCode() {
  const val = document.getElementById("final-code-input").value.trim();
  if (val === "62851") {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    playError();
    document.getElementById("chest-error").classList.remove("hidden");
  }
}

/* === VÍTĚZSTVÍ === */
function showVictory() {
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? "🌟 Perfektní výkon bez jediné chyby!"
      : `Celkem opravených zádrhelů po cestě: ${state.mistakes}`;
  playSuccess();
}


function toggleVodnikHint() {
  const bubble = document.getElementById("vodnik-bubble");
  const hintEl = document.getElementById("klapac-hint");
  if (!bubble) return;
  if (hintEl && state && state.currentHint) {
    hintEl.textContent = state.currentHint;
  }
  bubble.classList.toggle("hidden");
}