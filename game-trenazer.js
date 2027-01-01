/* ==========================================================================
   TAJEMSTVÍ STARÉHO VODNÍHO MLÝNA – DOMÁCÍ TRENAŽÉR (Vyjmenovaná slova po L)
   5 stanovišť × 6 jedinečných sad (po 6 úkolech) + 7. sada 🎲 Náhodný výběr
   Stejný systém jako u B (včetně výběrového třídění místo truhliček)
   + ukládání do Google Sheets, Vodník Klapač a diplom
   ========================================================================== */

const SHEETS_API_URL =
  "https://script.google.com/macros/s/AKfycbzY0j5uu8l4lt_9fe27_0h5uXV-FxHE_HVaiBjB13b5CFvBn99YKmDzfSET6CEPd-Qcrw/exec";
const IS_DEMO = new URLSearchParams(window.location.search).get("demo") === "1";
const GAME_LEVEL_LABEL = "Po L – Domácí trenažér";

const TOTAL_FIXED_SETS = 6; // Sady 1–6 jsou jedinečné
const RANDOM_SET_IDX = 6; // Index 6 = 7. sada (🎲 Náhodný výběr)
const TASKS_PER_SET = 6;

/* === STAV TRENAŽÉRU === */
const state = {
  accessCode: "",
  studentName: "",
  startTime: null,
  currentStation: 0,
  currentSetIdx: 0,
  starsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  completedSets: { 1: [], 2: [], 3: [], 4: [], 5: [] },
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
  tasks: [],
  idx: 0,
  answered: false,
};

function totalStars() {
  return Object.values(state.starsByStation).reduce((a, b) => a + b, 0);
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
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

/* ==========================================================================
   BANKA ÚLOH PO L – 6 JEDINEČNÝCH SAD PO 6 ÚKOLECH NA STANOVIŠTĚ (36 / st.)
   ========================================================================== */
const BANK = {
  /* ---------------- 1. ZRCADLOVÁ SÍŇ (výběr správného slova) ---------------- */
  1: [
    // Sada 1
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
      hint: "„blízká“ (nedaleko, od blízko) → měkké Í.",
    },
    {
      sentence: "Po ostříhání vlasů měl na hlavě velkou ___.",
      options: ["lysinu", "lisinu"],
      correct: "lysinu",
      hint: "„Lysina“ souvisí se slovem LYSÝ – píšeme tvrdé Y.",
    },
    // Sada 2
    {
      sentence:
        "Na podzim dozrávají na keři ___ drobné oříšky a padají na zem.",
      options: ["lísky", "lýsky"],
      correct: "lísky",
      hint: "„Líska“ není vyjmenované slovo po L – píšeme měkké I.",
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
    // Sada 3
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
      hint: "Část nohy „lýtko“ je vyjmenované slovo po L → tvrdé Ý.",
    },
    // Sada 4
    {
      sentence: "U rybníka plavala černá vodní ___.",
      options: ["lyska", "líska"],
      correct: "lyska",
      hint: "Pták „lyska“ má lysinu na čele → tvrdé Y.",
    },
    {
      sentence: "U plotu roste keř zvaný ___.",
      options: ["lyska", "líska"],
      correct: "líska",
      hint: "Keř s oříšky „líska“ → měkké Í.",
    },
    {
      sentence: "Starý vodní ___ stojí u velkého splavu.",
      options: ["mlýn", "mlín"],
      correct: "mlýn",
      hint: "Stavba „mlýn“ → tvrdé Ý.",
    },
    {
      sentence: "Mlynář musí každé ráno ___ obilí na mouku.",
      options: ["mlít", "mlít", "mlýt"],
      correct: "mlít",
      hint: "„Mlít“ je vyjmenované slovo po L – píšeme tvrdé Y.",
    },
    {
      sentence: "Na nebi se objevila prudká ___.",
      options: ["blýskavice", "blískavice"],
      correct: "blýskavice",
      hint: "„blýskavice“ (od blýskat se) → tvrdé Ý.",
    },
    {
      sentence: "Na podzim sbíráme v sadu ___ oříšky.",
      options: ["lískové", "lýskové"],
      correct: "lískové",
      hint: "Od keře „líska“ → měkké Í.",
    },
    // Sada 5
    {
      sentence: "Voda v řece teče ___ a klidně.",
      options: ["plynule", "plinule"],
      correct: "plynule",
      hint: "Od „plynout“ → tvrdé Y.",
    },
    {
      sentence: "Můj bratr je výborný horský ___.",
      options: ["lyžař", "ližař"],
      correct: "lyžař",
      hint: "Od „lyže“ → tvrdé Y.",
    },
    {
      sentence: "Sousedka má na dvorku starý ___ kámen.",
      options: ["mlýnský", "mlínský"],
      correct: "mlýnský",
      hint: "Od „mlýn“ → tvrdé Ý.",
    },
    {
      sentence: "Po běhu mě bolela obě ___.",
      options: ["lýtka", "lítka"],
      correct: "lýtka",
      hint: "Od „lýtko“ → tvrdé Ý.",
    },
    {
      sentence: "Při dešti se nad lesem často ___.",
      options: ["zablýsklo", "zablísklo"],
      correct: "zablýsklo",
      hint: "Od „blýskat se“ → tvrdé Ý.",
    },
    {
      sentence: "Tatínek celé odpoledne ___ ovocný mošt.",
      options: ["lisoval", "lysoval"],
      correct: "lisoval",
      hint: "Od „lis“ → měkké I.",
    },
    // Sada 6
    {
      sentence: "Šli jsme ___ k babiččině chalupě.",
      options: ["blíž", "blýž"],
      correct: "blíž",
      hint: "Od „blízko“ → měkké Í.",
    },
    {
      sentence: "Rodiče mě učí, abych nikdy ___ jídlem.",
      options: ["neplýtval", "neplítval"],
      correct: "neplýtval",
      hint: "Od „plýtvat“ → tvrdé Ý.",
    },
    {
      sentence: "Byl jsem moc rád, že tě zase ___.",
      options: ["slyším", "sliším"],
      correct: "slyším",
      hint: "Od „slyšet“ → tvrdé Y.",
    },
    {
      sentence: "Na čele se mu objevila malá ___.",
      options: ["lysina", "lisina"],
      correct: "lysina",
      hint: "Od „lysý“ → tvrdé Y.",
    },
    {
      sentence: "Prázdniny na táboře vždy rychle ___.",
      options: ["uplynou", "uplinou"],
      correct: "uplynou",
      hint: "Od „plynout“ → tvrdé Y.",
    },
    {
      sentence: "Kuchařka bude na koláč ___ mák.",
      options: ["mlít", "mlýt"],
      correct: "mlít",
      hint: "Činnost „mlít“ má měkké Í!",
    },
  ],

  /* ---------------- 2. TŘÍDĚNÍ SLOV (stejný systém jako u B!) ---------------- */
  2: [
    // Sada 1
    {
      word: "mlynář",
      options: ["MLÝN", "BLÝSKAT SE", "SLYŠET", "🚫 Chyták (I/Í)"],
      correct: "MLÝN",
      hint: "„mlynář“ pracuje ve mlýně → MLÝN.",
    },
    {
      word: "mlýnice",
      options: ["MLÝN", "PLYNOUT", "LYŽE", "🚫 Chyták (I/Í)"],
      correct: "MLÝN",
      hint: "„mlýnice“ je místnost ve mlýně → MLÝN.",
    },
    {
      word: "mlít (obilí)",
      options: ["MLÝN", "PLÝTVAT", "LYSÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Činnost „mlít“ má měkké Í.",
    },
    {
      word: "blýskavice",
      options: ["BLÝSKAT SE", "SLYŠET", "LÝKO", "🚫 Chyták (I/Í)"],
      correct: "BLÝSKAT SE",
      hint: "„blýskavice“ patří ke slovu BLÝSKAT SE.",
    },
    {
      word: "blesk",
      options: ["BLÝSKAT SE", "MLÝN", "VZLYKAT", "🚫 Chyták (I/Í)"],
      correct: "BLÝSKAT SE",
      hint: "„blesk“ je příbuzný ke slovu BLÝSKAT SE.",
    },
    {
      word: "blízký",
      options: ["BLÝSKAT SE", "SLYŠET", "LYSÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! „blízký“ (od blízko) má měkké Í.",
    },
    // Sada 2
    {
      word: "sluch",
      options: ["SLYŠET", "MLÝN", "PLYNOUT", "🚫 Chyták (I/Í)"],
      correct: "SLYŠET",
      hint: "„sluch“ souvisí se slovem SLYŠET.",
    },
    {
      word: "neslyšící",
      options: ["SLYŠET", "VZLYKAT", "LYŽE", "🚫 Chyták (I/Í)"],
      correct: "SLYŠET",
      hint: "„neslyšící“ je od slova SLYŠET.",
    },
    {
      word: "listí",
      options: ["SLYŠET", "LYSÝ", "LÝKO", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! „listí“ (od list) má měkké I.",
    },
    {
      word: "plynulý",
      options: ["PLYNOUT", "PLÝTVAT", "MLÝN", "🚫 Chyták (I/Í)"],
      correct: "PLYNOUT",
      hint: "„plynulý“ patří ke slovu PLYNOUT.",
    },
    {
      word: "uplynout",
      options: ["PLYNOUT", "BLÝSKAT SE", "LÝTKO", "🚫 Chyták (I/Í)"],
      correct: "PLYNOUT",
      hint: "„uplynout“ je od slova PLYNOUT.",
    },
    {
      word: "plyš (hračka)",
      options: ["plyšový", "plynout", "plýtvat", "🚫 Chyták (Y/Ý)"],
      correct: "plyšový",
      hint: "„Plyšový“ je slovo příbuzné ke slovu PLYŠ – píšeme tvrdé Y.",
    },
    // Sada 3
    {
      word: "lysina",
      options: ["LYSÝ", "LÝTKO", "LYŽE", "🚫 Chyták (I/Í)"],
      correct: "LYSÝ",
      hint: "„lysina“ patří ke slovu LYSÝ.",
    },
    {
      word: "lyska (pták)",
      options: ["LYSÝ", "SLYŠET", "MLÝN", "🚫 Chyták (I/Í)"],
      correct: "LYSÝ",
      hint: "Vodní pták „lyska“ má lysinu na čele → LYSÝ.",
    },
    {
      word: "líska (keř)",
      options: ["LYSÝ", "LYŽE", "LÝKO", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Keř „líska“ s oříšky má měkké Í.",
    },
    {
      word: "blýskat se",
      options: ["zablýsknout se", "plynout", "pelyněk", "🚫 Chyták (I/Y)"],
      correct: "zablýsknout se",
      hint: "„Zablýsknout se“ je příbuzné slovo k vyjmenovanému slovu BLÝSKAT SE.",
    },
    {
      word: "lýtkový sval",
      options: ["LÝTKO", "MLÝN", "PLÝTVAT", "🚫 Chyták (I/Í)"],
      correct: "LÝTKO",
      hint: "„lýtko“ píšeme s tvrdým Y po L.",
    },
    {
      word: "lysina na hlavě",
      options: ["LYSÝ", "LÝTKO", "MLÝN", "🚫 Chyták (I/Í)"],
      correct: "LYSÝ",
      hint: "„lysina“ je příbuzné slovo ke slovu LYSÝ.",
    },
    // Sada 4
    {
      word: "lyžař",
      options: ["LYŽE", "LÝTKO", "LYSÝ", "🚫 Chyták (I/Í)"],
      correct: "LYŽE",
      hint: "„lyžař“ jezdí na lyžích → LYŽE.",
    },
    {
      word: "lyžování",
      options: ["LYŽE", "MLÝN", "BLÝSKAT SE", "🚫 Chyták (I/Í)"],
      correct: "LYŽE",
      hint: "„lyžování“ je od slova LYŽE.",
    },
    {
      word: "líže (smetanu)",
      options: ["LYŽE", "LÝTKO", "SLYŠET", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! „líže“ (od lízat) má měkké Í.",
    },
    {
      word: "vzlykot",
      options: ["VZLYKAT", "SLYŠET", "PLYNOUT", "🚫 Chyták (I/Í)"],
      correct: "VZLYKAT",
      hint: "„vzlykot“ je od slova VZLYKAT.",
    },
    {
      word: "rozvzlykat se",
      options: ["VZLYKAT", "PLÝTVAT", "LYSÝ", "🚫 Chyták (I/Í)"],
      correct: "VZLYKAT",
      hint: "„rozvzlykat se“ je od slova VZLYKAT.",
    },
    {
      word: "lízátko",
      options: ["LYŽE", "VZLYKAT", "LÝTKO", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! „lízátko“ (od lízat) má měkké Í.",
    },
    // Sada 5
    {
      word: "lýtkový",
      options: ["LÝTKO", "LYŽE", "LYSÝ", "🚫 Chyták (I/Í)"],
      correct: "LÝTKO",
      hint: "„lýtkový“ je od slova LÝTKO.",
    },
    {
      word: "plýtvání",
      options: ["PLÝTVAT", "PLYNOUT", "MLÝN", "🚫 Chyták (I/Í)"],
      correct: "PLÝTVAT",
      hint: "„plýtvání“ je od slova PLÝTVAT.",
    },
    {
      word: "plít (plevel)",
      options: ["PLÝTVAT", "PLYNOUT", "SLYŠET", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Činnost „plít“ záhonek má měkké Í.",
    },
    {
      word: "pelyňkový",
      options: ["PELYNĚK", "LÝTKO", "MLÝN", "🚫 Chyták (I/Í)"],
      correct: "PELYNĚK",
      hint: "„pelyňkový“ čaj je od slova PELYNĚK.",
    },
    {
      word: "neplýtvej",
      options: ["PLÝTVAT", "PLYNOUT", "VZLYKAT", "🚫 Chyták (I/Í)"],
      correct: "PLÝTVAT",
      hint: "„neplýtvej“ je od slova PLÝTVAT.",
    },
    {
      word: "lis (na ovoce)",
      options: ["LYSÝ", "MLÝN", "LYŽE", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Zařízení „lis“ má měkké I.",
    },
    // Sada 6
    {
      word: "mlýnský",
      options: ["MLÝN", "PLYNOUT", "LYSÝ", "🚫 Chyták (I/Í)"],
      correct: "MLÝN",
      hint: "„mlýnský“ kámen → MLÝN.",
    },
    {
      word: "zablýsklo se",
      options: ["BLÝSKAT SE", "SLYŠET", "VZLYKAT", "🚫 Chyták (I/Í)"],
      correct: "BLÝSKAT SE",
      hint: "„zablýsklo se“ → BLÝSKAT SE.",
    },
    {
      word: "lípa",
      options: ["PELYNĚK", "LYSÝ", "LÝTKO", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Strom „lípa“ má měkké Í.",
    },
    {
      word: "slyšitelný",
      options: ["SLYŠET", "VZLYKAT", "PLYNOUT", "🚫 Chyták (I/Í)"],
      correct: "SLYŠET",
      hint: "„slyšitelný“ → SLYŠET.",
    },
    {
      word: "rozplynout se",
      options: ["PLYNOUT", "PLÝTVAT", "LÝKO", "🚫 Chyták (I/Í)"],
      correct: "PLYNOUT",
      hint: "„rozplynout se“ → PLYNOUT.",
    },
    {
      word: "blíž",
      options: ["BLÝSKAT SE", "MLÝN", "LYŽE", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! „blíž“ (od blízko) má měkké Í.",
    },
  ],

  /* ---------------- 3. BLUDIŠTĚ MEZI PYTLI (36 unikátních dvojic) ---------------- */
  3: [
    // Sada 1
    {
      good: "Ve staré mlýnici hlasitě klape dřevěné kolo.",
      bad: "Mlynář vynesl z mlína těžký pytel mouky.",
      hint: "„mlýnici“ i „mlýna“ (od MLÝN) mají tvrdé Ý.",
    },
    {
      good: "Na návsi rozkvetla vysoká košatá lípa.",
      bad: "Pod starou lýpou stojí dřevěná lavička.",
      hint: "Strom „lípa“ má měkké Í.",
    },
    {
      good: "V noci nás probudila prudká blýskavice.",
      bad: "Na obloze se nebezpečně zablísklo.",
      hint: "„blýskavice“ i „zablýsklo“ mají tvrdé Ý.",
    },
    {
      good: "Babička bydlí v blízké vesnici za lesem.",
      bad: "Náš kamarád přišel blýž k vodnímu kolu.",
      hint: "„blízké“ i „blíž“ (od blízko) mají měkké Í.",
    },
    {
      good: "Vystoupali jsme až na větrnou Lysou horu.",
      bad: "Na louce se objevila velká hlinitá lisina.",
      hint: "„Lysou“ i „lysina“ (od LYSÝ) mají tvrdé Y.",
    },
    {
      good: "Dědeček vylisoval sladkou jablečnou šťávu.",
      bad: "V sadu jsme nasbírali plný košík lýskových oříšků.",
      hint: "„vylisoval“ i „lískových“ mají měkké I/Í.",
    },
    // Sada 2
    {
      good: "Na obloze se zablýsklo a začalo pršet.",
      bad: "Na obloze se zablesklo a začalo pršet.",
      hint: "Slovo „zablýsklo“ je příbuzné k vyjmenovanému slovu BLÝSKAT SE – píšeme tvrdé Y.",
    },
    {
      good: "V zimě si rádi užíváme jízdu na lyžích.",
      bad: "Na výlet jsme si vzali nové liže.",
      hint: "„lyže“ je vyjmenované slovo po L – píšeme tvrdé Y.",
    },
    {
      good: "Nikdy zbytečně neplýtvej pitnou vodou.",
      bad: "Dnes nesmíme vůbec plítvat chlebem.",
      hint: "„neplýtvej“ i „plýtvat“ mají tvrdé Ý.",
    },
    {
      good: "Z dálky jsme slyšeli tichý dětský vzlykot.",
      bad: "U potoka se najednou rozvzlýkalo malé kotě.",
      hint: "„slyšeli“ i „vzlykot“ mají krátké tvrdé Y.",
    },
    {
      good: "V potoce za mlýnem klidně plyne čistá voda.",
      bad: "Čas na prázdninách vždy rychle upline.",
      hint: "„plyne“ i „uplyne“ (od PLYNOUT) mají tvrdé Y.",
    },
    {
      good: "Malé kotě si vesele líže tlapku.",
      bad: "Na horách jsme si zapůjčili nové liže.",
      hint: "„líže“ (od lízat) má Í, „lyže“ mají Y.",
    },
    // Sada 3
    {
      good: "Babička šla na zahradu vyplít plevel.",
      bad: "Ráno musíme vyplýt celý záhon mrkve.",
      hint: "Činnost „vyplít“ (plevel) má měkké Í.",
    },
    {
      good: "Bylinný čaj z pelyňku je hodně hořký.",
      bad: "Na louce jsme nasbírali čerstvý peliněk.",
      hint: "„pelyněk“ je vyjmenované slovo → tvrdé Y.",
    },
    {
      good: "Při běhu mě začalo bolet pravé lýtko.",
      bad: "Fotbalista si při zápase narazil lítko.",
      hint: "Část nohy „lýtko“ → tvrdé Ý.",
    },
    {
      good: "U rybníka plave černá vodní lyska.",
      bad: "Z rákosí vyrazila malá vodní liska.",
      hint: "Vodní pták „lyska“ má tvrdé Y.",
    },
    {
      good: "Mlynář začal v mlýnici mlít nové obilí.",
      bad: "Ve mlýně se celé ráno musí mlýt mouka.",
      hint: "Činnost „mlít“ obilí má měkké Í!",
    },
    {
      good: "Děti se učí, jak šetřit a neplýtvat papírem.",
      bad: "Když si hrajeme, nesmíme slíšet ani hlásku.",
      hint: "„slyšet“ je vyjmenované slovo → tvrdé Y.",
    },
    // Sada 4
    {
      good: "Na podzim opadává ze stromů barevné listí.",
      bad: "V parku jsme sbírali suché lystí.",
      hint: "„listí“ (od list) má měkké I.",
    },
    {
      good: "Na horách se konal velký lyžařský závod.",
      bad: "Můj strýc je velmi dobrý ližař.",
      hint: "„lyžařský“ i „lyžař“ (od LYŽE) mají tvrdé Y.",
    },
    {
      good: "Mraky se nad údolím pomalu rozplynuly.",
      bad: "Hustá mlha se nad řekou rychle rozplinula.",
      hint: "„rozplynout se“ (od PLYNOUT) má tvrdé Y.",
    },
    {
      good: "Při práci na zahradě používal tatínek lis.",
      bad: "Na moštování jablek jsme připravili dřevěný lys.",
      hint: "Zařízení „lis“ má měkké I.",
    },
    {
      good: "Chlapec hlasitě vzlykal nad rozbitou hračkou.",
      bad: "Děvčátko v koutku tiše vzlikalo.",
      hint: "„vzlykat“ má tvrdé Y.",
    },
    {
      good: "Na čele se koni objevila bílá lysinka.",
      bad: "Starý pán měl na hlavě malou lisinu.",
      hint: "„lysina“ (od LYSÝ) má tvrdé Y.",
    },
    // Sada 5
    {
      good: "Maminka pověsila prádlo na vysokou lípu.",
      bad: "V lese jsme zahlédli malou lyšku.",
      hint: "„lípa“ píšeme s měkkým I, protože nepatří mezi vyjmenovaná slova po L.",
    },
    {
      good: "Podél cesty rostou vysoké lískové keře.",
      bad: "V košíku jsme měli sladké lýskové oříšky.",
      hint: "Keř „líska“ má měkké Í.",
    },
    {
      good: "Z kůry stromů se získává lýko.",
      bad: "Z kůry stromů se získává líko.",
      hint: "„lýko“ je vyjmenované slovo po L – píšeme tvrdé Y.",
    },
    {
      good: "Ve mlýně se točilo velké mlýnské kolo.",
      bad: "Z okna jsme viděli starý mlínský náhon.",
      hint: "„mlýnský“ (od MLÝN) má tvrdé Ý.",
    },
    {
      good: "Malá sestra ráda líže jahodové lízátko.",
      bad: "Chlapec si na pouti koupil velké lýzátko.",
      hint: "„lízat“ i „lízátko“ mají měkké Í.",
    },
    {
      good: "Z dálky se ozval dobře slyšitelný křik.",
      bad: "Naše volání nebylo vůbec slišitelné.",
      hint: "„slyšitelný“ (od SLYŠET) má tvrdé Y.",
    },
    // Sada 6
    {
      good: "Po tréninku jsem si protahoval lýtkový sval.",
      bad: "Při běhání mě píchalo v pravém lítkovém svalu.",
      hint: "„lýtkový“ (od LÝTKO) má tvrdé Ý.",
    },
    {
      good: "Na bouřkovém nebi se co chvíli zablýskne.",
      bad: "Po setmění se nad kopcem silně zablísklo.",
      hint: "„zablýsknout se“ má tvrdé Ý.",
    },
    {
      good: "V lékárně prodávají hořký pelyňkový čaj.",
      bad: "Babička si doma sušila léčivý peliňkový květ.",
      hint: "„pelyňkový“ (od PELYNĚK) má tvrdé Y.",
    },
    {
      good: "Plynulá jízda na kole mě moc baví.",
      bad: "Doprava ve městě dnes nebyla plinulá.",
      hint: "„plynulý“ (od PLYNOUT) má tvrdé Y.",
    },
    {
      good: "Bydlíme v blízkém sousedství obecního úřadu.",
      bad: "Přijď prosím trochu blýž k tabuli.",
      hint: "„blízký“ i „blíž“ mají měkké Í.",
    },
    {
      good: "Košík byl upletený z pevného lýka.",
      bad: "Košík byl upletený z pevného líka.",
      hint: "„lýko“ je vyjmenované slovo po L – píšeme tvrdé Y.",
    },
  ],

  /* ---------------- 4. MLYNÁŘOVA KNIHA (lovec chyb ve větě) ---------------- */
  4: [
    // Sada 1
    {
      tokens: ["Náš", "starý", "vodní", "mlín", "stojí", "u", "potoka."],
      errIdx: 3,
      fix: "mlýn",
      hint: "Stavba „mlýn“ má tvrdé Ý.",
    },
    {
      tokens: ["Voda", "klidně", "nepline,", "kolo", "se", "netočí."],
      errIdx: 2,
      fix: "neplyne,",
      hint: "Od „plynout“ píšeme tvrdé Y.",
    },
    {
      tokens: ["Na", "půdě", "leží", "staré", "dřevěné", "líže."],
      errIdx: 5,
      fix: "lyže.",
      hint: "„lyže“ jsou vyjmenované slovo po L.",
    },
    {
      tokens: ["Nad", "lesem", "se", "už", "prudce", "blíská."],
      errIdx: 5,
      fix: "blýská.",
      hint: "„blýskat se“ má tvrdé Ý.",
    },
    {
      tokens: ["Z", "kopce", "je", "slíšet", "silné", "hřmění."],
      errIdx: 3,
      fix: "slyšet",
      hint: "„slyšet“ má tvrdé Y.",
    },
    {
      tokens: ["Na", "kmeni", "stromu", "se", "objevilo", "líko."],
      errIdx: 5,
      fix: "lýko.",
      hint: "„Lýko“ je vyjmenované slovo po L – píšeme tvrdé Y.",
    },
    // Sada 2
    {
      tokens: ["Včera", "jsme", "vystoupali", "na", "Lisou", "horu."],
      errIdx: 4,
      fix: "Lysou",
      hint: "Od „lysý“ píšeme tvrdé Y.",
    },
    {
      tokens: ["Malý", "chlapec", "hlasitě", "vzlíká."],
      errIdx: 3,
      fix: "vzlyká.",
      hint: "„vzlykat“ má tvrdé Y.",
    },
    {
      tokens: ["U", "rybníka", "plave", "černá", "liska."],
      errIdx: 4,
      fix: "lyska.",
      hint: "Vodní pták „lyska“ má tvrdé Y.",
    },
    {
      tokens: ["Uvař", "si", "hořký", "peliněk."],
      errIdx: 3,
      fix: "pelyněk.",
      hint: "„pelyněk“ má tvrdé Y.",
    },
    {
      tokens: ["Bylinkami", "nikdy", "zbytečně", "neplítvej!"],
      errIdx: 3,
      fix: "neplýtvej!",
      hint: "„plýtvat“ má tvrdé Ý.",
    },
    {
      tokens: ["Při", "běhu", "jsem", "si", "odřel", "lítko."],
      errIdx: 5,
      fix: "lýtko.",
      hint: "Část nohy „lýtko“ má tvrdé Ý.",
    },
    // Sada 3
    {
      tokens: ["Roztomilý", "medvídek", "byl", "vyrobený", "z", "pliše."],
      errIdx: 5,
      fix: "plyše.",
      hint: "„Plyš“ píšeme s tvrdým Y.",
    },
    {
      tokens: ["Večer", "přijde", "prudká", "blískavice."],
      errIdx: 3,
      fix: "blýskavice.",
      hint: "Od „blýskat se“ píšeme tvrdé Ý.",
    },
    {
      tokens: ["Na", "horách", "je", "letos", "mnoho", "ližařů."],
      errIdx: 5,
      fix: "lyžařů.",
      hint: "Od „lyže“ píšeme tvrdé Y.",
    },
    {
      tokens: ["V", "chatě", "chtěli", "mlýt", "čerstvou", "kávu."],
      errIdx: 3,
      fix: "mlít",
      hint: "Činnost „mlít“ má měkké Í.",
    },
    {
      tokens: ["Po", "výletě", "mě", "bolí", "obě", "lítka."],
      errIdx: 5,
      fix: "lýtka.",
      hint: "Od „lýtko“ píšeme tvrdé Ý.",
    },
    {
      tokens: ["Šli", "jsme", "vyplýt", "záhonek", "mrkve."],
      errIdx: 2,
      fix: "vyplít",
      hint: "Činnost „plít“ (plevel) má měkké Í.",
    },
    // Sada 4
    {
      tokens: ["Vedle", "rostou", "velké", "lýskové", "keře."],
      errIdx: 3,
      fix: "lískové",
      hint: "Keř „líska“ má měkké Í.",
    },
    {
      tokens: ["Zastavte", "to", "zbytečné", "plítvání", "vodou."],
      errIdx: 3,
      fix: "plýtvání",
      hint: "Od „plýtvat“ píšeme tvrdé Ý.",
    },
    {
      tokens: ["Náš", "vážený", "mlinář", "opravil", "kolo."],
      errIdx: 2,
      fix: "mlynář",
      hint: "Od „mlýn“ píšeme tvrdé Y.",
    },
    {
      tokens: ["Než", "upline", "léto,", "střecha", "bude."],
      errIdx: 1,
      fix: "uplyne",
      hint: "Od „plynout“ píšeme tvrdé Y.",
    },
    {
      tokens: ["Na", "kopci", "je", "vidět", "velká", "lisina."],
      errIdx: 5,
      fix: "lysina.",
      hint: "Od „lysý“ píšeme tvrdé Y.",
    },
    {
      tokens: ["Starý", "kocour", "je", "téměř", "neslišící."],
      errIdx: 4,
      fix: "neslyšící.",
      hint: "Od „slyšet“ píšeme tvrdé Y.",
    },
    // Sada 5
    {
      tokens: ["V", "křoví", "se", "ozval", "tichý", "vzlikot."],
      errIdx: 5,
      fix: "vzlykot.",
      hint: "Od „vzlykat“ píšeme tvrdé Y.",
    },
    {
      tokens: ["Kocourek", "začal", "kotě", "pomalu", "lýzat."],
      errIdx: 4,
      fix: "lízat.",
      hint: "Od „lízat“ píšeme měkké Í.",
    },
    {
      tokens: ["Z", "otevřené", "mlínice", "voní", "mouka."],
      errIdx: 2,
      fix: "mlýnice",
      hint: "Od „mlýn“ píšeme tvrdé Ý.",
    },
    {
      tokens: ["Do", "blýzké", "vesnice", "jsme", "nesli", "chléb."],
      errIdx: 1,
      fix: "blízké",
      hint: "Od „blízko“ píšeme měkké Í.",
    },
    {
      tokens: ["Koupili", "jsme", "hořký", "peliňkový", "čaj."],
      errIdx: 3,
      fix: "pelyňkový",
      hint: "Od „pelyněk“ píšeme tvrdé Y.",
    },
    {
      tokens: ["Na", "louce", "stojí", "dřevěný", "lys."],
      errIdx: 4,
      fix: "lis.",
      hint: "Zařízení „lis“ má měkké I.",
    },
    // Sada 6
    {
      tokens: ["Na", "jaře", "vyroste", "zelené", "lystí."],
      errIdx: 4,
      fix: "listí.",
      hint: "Od „list“ píšeme měkké I.",
    },
    {
      tokens: ["Naše", "děti", "mají", "rády", "lýzátka."],
      errIdx: 4,
      fix: "lízátka.",
      hint: "Od „lízat“ píšeme měkké Í.",
    },
    {
      tokens: ["Pod", "košatou", "lýpou", "stojí", "lavička."],
      errIdx: 2,
      fix: "lípou",
      hint: "Strom „lípa“ má měkké Í.",
    },
    {
      tokens: ["Na", "posteli", "leží", "měkký", "plišový", "medvídek."],
      errIdx: 4,
      fix: "plyšový",
      hint: "„Plyšový“ píšeme s tvrdým Y po P.",
    },
    {
      tokens: ["V", "potoku", "jsme", "viděli", "blýž", "rybu."],
      errIdx: 4,
      fix: "blíž",
      hint: "Od „blízko“ píšeme měkké Í.",
    },
    {
      tokens: ["Ve", "mlýně", "je", "těžký", "mlínský", "kámen."],
      errIdx: 4,
      fix: "mlýnský",
      hint: "Od „mlýn“ píšeme tvrdé Ý.",
    },
  ],

  /* ---------------- 5. MOUČNÁ VÁHA (hádanky se SVG vahou) ---------------- */
  5: [
    // Sada 1
    {
      question: "Jak se říká prudké bouřce s blesky?",
      options: ["blýskavice", "blískavice", "blízko"],
      correct: "blýskavice",
      hint: "„blýskavice“ (od BLÝSKAT SE) → tvrdé Ý.",
    },
    {
      question: "Hořká léčivá bylina na žaludek:",
      options: ["pelyněk", "peliněk", "lípa"],
      correct: "pelyněk",
      hint: "„pelyněk“ je vyjmenované slovo po L.",
    },
    {
      question: "Černý vodní pták s bílou skvrnou na čele:",
      options: ["lyska", "líska", "liska"],
      correct: "lyska",
      hint: "Vodní pták „lyska“ (od LYSÝ) → tvrdé Y.",
    },
    {
      question: "Těžký kruhový kámen ve mlýně:",
      options: ["mlýnský kámen", "mlínský kámen", "mletý kámen"],
      correct: "mlýnský kámen",
      hint: "„mlýnský“ (od MLÝN) → tvrdé Ý.",
    },
    {
      question: "Tiché přerušované vzlykání při pláči:",
      options: ["vzlykot", "vzlikot", "sluch"],
      correct: "vzlykot",
      hint: "„vzlykot“ (od VZLYKAT) → tvrdé Y.",
    },
    {
      question: "Z jaké látky bývají vyrobení měkoučcí medvídci a hračky?",
      options: ["z plyše", "z pliše", "z plíše"],
      correct: "z plyše",
      hint: "„Plyš“ píšeme s tvrdým Y po P.",
    },
    // Sada 2
    {
      question: "Sportovní náčiní na jízdu ze zasněženého svahu:",
      options: ["lyže", "liže", "lípa"],
      correct: "lyže",
      hint: "„lyže“ → tvrdé Y.",
    },
    {
      question: "Zadní svalnatá část nohy pod kolenem:",
      options: ["lýtko", "lítko", "lysina"],
      correct: "lýtko",
      hint: "„lýtko“ → tvrdé Ý.",
    },
    {
      question: "Řemeslník, který pracuje ve mlýně:",
      options: ["mlynář", "mlinář", "lyžař"],
      correct: "mlynář",
      hint: "„mlynář“ (od MLÝN) → tvrdé Y.",
    },
    {
      question: "Náš národní strom se srdčitými listy:",
      options: ["lípa", "lýpa", "pelyněk"],
      correct: "lípa",
      hint: "„lípa“ není vyjmenované slovo → měkké Í.",
    },
    {
      question: "Člověk, který jezdí na lyžích:",
      options: ["lyžař", "ližař", "mlynář"],
      correct: "lyžař",
      hint: "„lyžař“ (od LYŽE) → tvrdé Y.",
    },
    {
      question: "Zařízení na vymačkávání šťávy z ovoce:",
      options: ["lis", "lys", "mlýn"],
      correct: "lis",
      hint: "„lis“ → měkké I.",
    },
    // Sada 3
    {
      question: "Místnost ve mlýně, kde se mele obilí:",
      options: ["mlýnice", "mlínice", "lysina"],
      correct: "mlýnice",
      hint: "„mlýnice“ (od MLÝN) → tvrdé Ý.",
    },
    {
      question: "Člověk, který neslyší:",
      options: ["neslyšící", "neslišící", "blízký"],
      correct: "neslyšící",
      hint: "„neslyšící“ (od SLYŠET) → tvrdé Y.",
    },
    {
      question: "Keř, na kterém rostou jedlé oříšky:",
      options: ["líska", "lyska", "liska"],
      correct: "líska",
      hint: "Keř „líska“ → měkké Í.",
    },
    {
      question: "Vytrhávat nepotřebný plevel ze záhonku:",
      options: ["plít", "plýt", "plýtvat"],
      correct: "plít",
      hint: "Činnost „plít“ záhonek → měkké Í.",
    },
    {
      question: "Holé místo na hlavě bez vlasů:",
      options: ["lysina", "lisina", "lýtko"],
      correct: "lysina",
      hint: "„lysina“ (od LYSÝ) → tvrdé Y.",
    },
    {
      question: "Zbytečné vyhazování jídla nebo vody:",
      options: ["plýtvání", "plítvání", "lisování"],
      correct: "plýtvání",
      hint: "„plýtvání“ (od PLÝTVAT) → tvrdé Ý.",
    },
    // Sada 4
    {
      question: "Smysl, kterým vnímáme zvuky a hudbu:",
      options: ["sluch", "slich", "vzlykot"],
      correct: "sluch",
      hint: "„sluch“ souvisí se slovem SLYŠET.",
    },
    {
      question: "Sladký cukr na špejli:",
      options: ["lízátko", "lýzátko", "lyže"],
      correct: "lízátko",
      hint: "„lízátko“ (od lízat) → měkké Í.",
    },
    {
      question: "Známá hora v Beskydech s holým vrcholem:",
      options: ["Lysá hora", "Lisá hora", "Blízká hora"],
      correct: "Lysá hora",
      hint: "„Lysá“ (od LYSÝ) → tvrdé Y.",
    },
    {
      question:
        "Jak se nazývá část rostliny, která se nachází pod kůrou stromu?",
      options: ["lýko", "líko", "lýkožrout"],
      correct: "lýko",
      hint: "„Lýko“ je vyjmenované slovo po L – píšeme tvrdé Y.",
    },
    ,
    {
      question: "Činnost, kdy z obilí vzniká mouka:",
      options: ["mlít", "mlýt", "plít"],
      correct: "mlít",
      hint: "Činnost „mlít“ obilí → měkké Í!",
    },
    {
      question: "Opak slova „daleký“:",
      options: ["blízký", "blýzký", "lysý"],
      correct: "blízký",
      hint: "„blízký“ (od blízko) → měkké Í.",
    },
    // Sada 5
    {
      question: "Něco, co teče hladce a bez přerušení:",
      options: ["plynulý", "plinulý", "pilný"],
      correct: "plynulý",
      hint: "„plynulý“ (od PLYNOUT) → tvrdé Y.",
    },
    {
      question: "Na čem se v zimě sjíždí zasněžený svah?",
      options: ["na lyžích", "na ližích", "na lýžích"],
      correct: "na lyžích",
      hint: "„Lyže“ jsou vyjmenované slovo po L – píšeme tvrdé Y.",
    },
    {
      question: "Hořký nálev z byliny na trávení:",
      options: ["pelyňkový čaj", "peliňkový čaj", "lipový čaj"],
      correct: "pelyňkový čaj",
      hint: "„pelyňkový“ (od PELYNĚK) → tvrdé Y.",
    },
    {
      question: "Zářivé světlo na obloze při bouřce:",
      options: ["blesk", "blysk", "list"],
      correct: "blesk",
      hint: "„blesk“ souvisí s BLÝSKAT SE.",
    },
    {
      question:
        "Co znamená zbytečně utrácet peníze nebo nešetrně zacházet s něčím?",
      options: ["plýtvat", "plítvat", "plýskat"],
      correct: "plýtvat",
      hint: "„Plýtvat“ je vyjmenované slovo po L – píšeme tvrdé Y.",
    },
    {
      question: "Sval na zadní straně dolní části nohy:",
      options: ["lýtkový sval", "lítkový sval", "mlýnský sval"],
      correct: "lýtkový sval",
      hint: "„lýtkový“ (od LÝTKO) → tvrdé Ý.",
    },
    // Sada 6
    {
      question: "Co na podzim opadává ze stromů?",
      options: ["listí", "lystí", "lísky"],
      correct: "listí",
      hint: "„listí“ (od list) → měkké I.",
    },
    {
      question: "Stavba u řeky, jejíž kolo pohání voda:",
      options: ["vodní mlýn", "vodní mlín", "vodní lis"],
      correct: "vodní mlýn",
      hint: "Stavba „mlýn“ → tvrdé Ý.",
    },
    {
      question: "Když máme k někomu kratší vzdálenost:",
      options: ["blíž", "blýž", "výš"],
      correct: "blíž",
      hint: "„blíž“ (od blízko) → měkké Í.",
    },
    {
      question: "Když se mraky na obloze pomalu ztratí:",
      options: ["rozplynou se", "rozplinou se", "zablýsknou se"],
      correct: "rozplynou se",
      hint: "„rozplynou se“ (od PLYNOUT) → tvrdé Y.",
    },
    {
      question: "Co dělá kočka jazykem se smetanou?",
      options: ["líže", "lýže", "lyže"],
      correct: "líže",
      hint: "„líže“ (od lízat) → měkké Í.",
    },
    {
      question: "Sportovní výcvik dětí na zasněženém svahu:",
      options: ["lyžařský kurz", "ližařský kurz", "pelyňkový kurz"],
      correct: "lyžařský kurz",
      hint: "„lyžařský“ (od LYŽE) → tvrdé Y.",
    },
  ],
};

/* === NAVIGACE A MAPA === */
function updateTopStars() {
  const el = document.getElementById("stars-count");
  if (el) el.textContent = `${totalStars()} ⭐`;
}

function showMap() {
  state.currentStation = 0;
  state.currentHint =
    "Vyber si libovolné stanoviště na mapě mlýna. V každém na tebe čeká 6 jedinečných sad + náhodný mix!";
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
    2: "2. Třídění slov",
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

/* === KONFIGURACE STANOVIŠŤ === */
const stationConfigs = {
  1: {
    title: "1. Zrcadlová síň",
    desc: "Vyber správně napsané slovo do věty.",
    bg: "mlyn_zrcadla.jpg",
  },
  2: {
    title: "2. Třídění slov po L",
    desc: "Urči, ke kterému vyjmenovanému slovu slovo patří, nebo zda jde o chyták.",
    bg: "mlyn_pytle.jpg",
  },
  3: {
    title: "3. Bludiště mezi pytli",
    desc: "Vyber pravopisně správnou větu a doveď mlynáře k pokladu!",
    bg: "mlyn_puda.jpg",
  },
  4: {
    title: "4. Mlynářova účetní kniha",
    desc: "Klikni na 1 chybně napsané slovo ve větě.",
    bg: "mlyn_stul.jpg",
  },
  5: {
    title: "5. Moučná váha",
    desc: "Vyvaž misku správným pytlem mouky podle hádanky.",
    bg: "mlyn_vaha.jpg",
  },
};

function renderSetSelector(stationId) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  const doneList = state.completedSets[stationId] || [];
  let html = "";
  for (let i = 0; i < TOTAL_FIXED_SETS; i++) {
    const active = state.currentSetIdx === i ? "active" : "";
    const done = doneList.includes(i) ? "completed" : "";
    html += `<button type="button" class="set-btn ${active} ${done}" onclick="openStation(${stationId}, ${i})">Sada ${i + 1}</button>`;
  }
  const randActive = state.currentSetIdx === RANDOM_SET_IDX ? "active" : "";
  html += `<button type="button" class="set-btn set-btn-random ${randActive}" onclick="openStation(${stationId}, ${RANDOM_SET_IDX})">🎲 Náhodný výběr</button>`;
  el.innerHTML = html;
}

function buildTaskPool(stationId, setIdx) {
  const list = BANK[stationId] || [];
  if (setIdx === RANDOM_SET_IDX) {
    return shuffle(list).slice(0, TASKS_PER_SET);
  }
  const start = setIdx * TASKS_PER_SET;
  return shuffle(list.slice(start, start + TASKS_PER_SET));
}

function openStation(id, setIdx = 0) {
  state.currentStation = id;
  state.currentSetIdx = setIdx;
  state.tasks = buildTaskPool(id, setIdx);
  state.idx = 0;
  state.answered = false;

  const backBtn = document.getElementById("btn-back-map");
  if (backBtn) backBtn.classList.remove("invisible-slot");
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

  renderSetSelector(id);
  renderCurrentTask();
}

function openMixMode() {
  state.currentStation = "mix";
  state.currentSetIdx = RANDOM_SET_IDX;

  // Vezme po 1–2 náhodných úlohách z každého z 5 stanovišť (celkem 6 úloh)
  const pool = [];
  for (let st = 1; st <= 5; st++) {
    const items = (BANK[st] || []).map((task) => ({ ...task, _station: st }));
    pool.push(...shuffle(items).slice(0, 2));
  }
  state.tasks = shuffle(pool).slice(0, TASKS_PER_SET);
  state.idx = 0;
  state.answered = false;

  const backBtn = document.getElementById("btn-back-map");
  if (backBtn) backBtn.classList.remove("invisible-slot");
  const bubble = document.getElementById("vodnik-bubble");
  if (bubble) bubble.classList.add("hidden");

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = "🎲 Velký mix po L";
  document.getElementById("station-desc").textContent =
    "Náhodné úkoly ze všech 5 stanovišť mlýna!";
  document.getElementById("station-bg").style.backgroundImage =
    "url('mlyn_mapa.jpg')";

  const sel = document.getElementById("set-selector");
  if (sel) sel.innerHTML = "";

  renderCurrentTask();
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.textContent = text;
  box.className = "feedback-box " + (isOk ? "ok" : "err");
  box.classList.remove("hidden");
}

function completeTrainerRound(id) {
  if (id === "mix") {
    playSuccess();
    const box = document.getElementById("station-feedback");
    if (box) {
      box.innerHTML = `
        <div>🎉 Skvěle! Zvládl jsi celý Velký mix ze všech stanovišť!</div>
        <div style="margin-top: 12px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
          <button class="btn-wood" onclick="showMap()">🗺️ Zpět na mapu mlýna</button>
          <button class="btn-primary" onclick="openMixMode()">🎲 Další Velký mix</button>
        </div>
      `;
      box.className = "feedback-box ok";
      box.classList.remove("hidden");
    }
    return;
  }

  state.starsByStation[id] = (state.starsByStation[id] || 0) + 1;
  if (
    state.currentSetIdx < TOTAL_FIXED_SETS &&
    !state.completedSets[id].includes(state.currentSetIdx)
  ) {
    state.completedSets[id].push(state.currentSetIdx);
  }
  updateTopStars();
  renderSetSelector(id);
  playSuccess();

  const isRand = state.currentSetIdx === RANDOM_SET_IDX;
  const nextSet = (state.currentSetIdx + 1) % TOTAL_FIXED_SETS;
  const nextBtn = isRand
    ? `<button class="btn-primary" onclick="openStation(${id}, ${RANDOM_SET_IDX})">🎲 Další náhodný mix</button>`
    : `<button class="btn-primary" onclick="openStation(${id}, ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`;

  const box = document.getElementById("station-feedback");
  if (box) {
    box.innerHTML = `
      <div>⭐ Skvěle! Získal jsi hvězdičku (celkem už máš <strong>${totalStars()} ⭐</strong>)!</div>
      <div style="margin-top: 12px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
        <button class="btn-wood" onclick="showMap()">🗺️ Zpět na mapu mlýna</button>
        ${nextBtn}
      </div>
    `;
    box.className = "feedback-box ok";
    box.classList.remove("hidden");
  }
}

/* === SVG BLUDIŠTĚ PRO 3. STANOVIŠTĚ === */
function renderSvgMaze(currentStep, totalSteps) {
  const pathCoords = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
    [3, 2],
    [3, 3],
  ].slice(0, totalSteps + 1);
  const cell = 64,
    pad = 14,
    w = 4 * cell + pad * 2,
    h = 4 * cell + pad * 2;
  const isPath = (c, r) => pathCoords.some(([pc, pr]) => pc === c && pr === r);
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
  const cur = pathCoords[Math.min(currentStep, pathCoords.length - 1)];
  return `
    <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
      <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="20" fill="rgba(34,22,12,0.82)" stroke="#d97706" stroke-width="4" />
      ${cellsSvg}
      <g transform="translate(${pad + goal[0] * cell + cell / 2}, ${pad + goal[1] * cell + cell / 2})">
        <circle r="22" fill="#fef08a" /><text y="8" text-anchor="middle" font-size="25">🏆</text>
      </g>
      <g transform="translate(${pad + cur[0] * cell + cell / 2}, ${pad + cur[1] * cell + cell / 2})">
        <circle r="22" fill="#fffbeb" stroke="#d97706" stroke-width="3" />
        <text y="8" text-anchor="middle" font-size="24">🌾</text>
      </g>
    </svg>`;
}

/* === SVG VÁHA PRO 5. STANOVIŠTĚ === */
function renderSvgScale(angle, isBalanced, rightWord) {
  return `
    <svg viewBox="0 0 560 225" class="modern-scale-svg" style="width:100%;max-width:520px;margin:0 auto;display:block;">
      <rect x="165" y="192" width="230" height="20" rx="10" fill="#5c361a" stroke="#fbbf24" stroke-width="2" />
      <rect x="271" y="48" width="18" height="144" rx="8" fill="#d97706" stroke="#78350f" stroke-width="1.5" />
      <polygon points="280,16 273,28 287,28" fill="${isBalanced ? "#22c55e" : "#f59e0b"}" />
      <g id="tr-l-beam" transform="translate(280, 60) rotate(${angle})" style="transition: transform 0.5s ease;">
        <rect x="-185" y="-6" width="370" height="12" rx="6" fill="#d97706" stroke="#78350f" stroke-width="1.5" />
        <g id="tr-l-left" transform="translate(-165, 0) rotate(${-angle})" style="transition: transform 0.5s ease;">
          <line x1="0" y1="0" x2="-48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <line x1="0" y1="0" x2="48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <path d="M-36,70 C-44,40 -26,20 -12,20 L12,20 C26,20 44,40 36,70 Z" fill="#fef3c7" stroke="#b45309" stroke-width="2" />
          <text y="49" text-anchor="middle" font-size="13" font-weight="900" fill="#78350f">Hádanka</text>
          <path d="M-56,72 Q0,88 56,72 Z" fill="#d97706" />
        </g>
        <g id="tr-l-right" transform="translate(165, 0) rotate(${-angle})" style="transition: transform 0.5s ease;">
          <line x1="0" y1="0" x2="-48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <line x1="0" y1="0" x2="48" y2="72" stroke="#d97706" stroke-width="2.5" />
          <text id="tr-l-right-text" y="54" text-anchor="middle" font-size="13.5" font-weight="800" fill="#78350f">${rightWord}</text>
          <path d="M-56,72 Q0,88 56,72 Z" fill="#d97706" />
        </g>
      </g>
    </svg>`;
}

/* === VYKRESLENÍ AKTUÁLNÍ ÚLOHY === */
function renderCurrentTask() {
  state.answered = false;
  const task = state.tasks[state.idx];
  const st = task._station || state.currentStation;
  const body = document.getElementById("station-body");
  document.getElementById("station-feedback").classList.add("hidden");
  state.currentHint = task.hint || "";

  const setLabel =
    state.currentSetIdx === RANDOM_SET_IDX
      ? "🎲 Náhodný výběr"
      : `Sada ${state.currentSetIdx + 1}`;
  const stepText = `${setLabel} • Úkol ${state.idx + 1} z ${state.tasks.length}`;

  if (st === 1) {
    const opts = shuffle(task.options);
    body.innerHTML = `
      <div class="mirror-sentence-box">
        <div class="step-counter">${stepText}</div>
        <div>${task.sentence}</div>
      </div>
      <div class="mirrors-row">
        ${opts.map((opt) => `<button class="oval-mirror" data-val="${opt}" onclick="handleChoice(this, '${opt}')">${opt}</button>`).join("")}
      </div>`;
  } else if (st === 2) {
    const opts = shuffle(task.options);
    body.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom:14px;">
        <div class="step-counter">${stepText} • Kam patří toto slovo?</div>
        <div style="font-size:1.7rem;color:#78350f;">📦 ${task.word}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;max-width:860px;margin:0 auto;">
        ${opts
          .map(
            (opt) => `
          <button class="maze-sign-btn" style="text-align:center;justify-content:center;padding:12px 8px;font-size:0.95rem;" data-val="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt.startsWith("🚫") ? opt : "🧺 " + opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (st === 3) {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    body.innerHTML = `
      <div class="maze-layout">
        ${renderSvgMaze(state.idx, state.tasks.length)}
        <div class="maze-controls-card">
          <div class="step-counter">${stepText}</div>
          <p class="maze-prompt">Vyber pravopisně správnou větu:</p>
          <div class="maze-signs-col">
            ${pair
              .map(
                (p) => `
              <button class="maze-sign-btn" data-ok="${p.ok}" onclick="handleSentenceChoice(this, ${p.ok})">
                🪧 ${p.text}
              </button>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  } else if (st === 4) {
    body.innerHTML = `
      <div style="text-align:center;margin-bottom:10px;">
        <span class="step-counter">${stepText} • Klikni na 1 chybně napsané slovo ve větě</span>
      </div>
      <div class="book-page" style="text-align:center;font-size:1.4rem;">
        ${task.tokens
          .map(
            (tok, i) =>
              `<span class="book-word" id="book-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>`,
          )
          .join(" ")}
      </div>`;
  } else if (st === 5) {
    const opts = shuffle(task.options);
    body.innerHTML = `
      <div class="scale-arena" style="text-align:center;">
        <div class="scale-riddle-card" style="margin-bottom:12px;">
          <div class="step-counter">${stepText}</div>
          <p class="scale-riddle-text">${task.question}</p>
        </div>
        ${renderSvgScale(-11, false, "???")}
        <div class="scale-sacks-row" style="margin-top:14px;">
          ${opts
            .map(
              (opt) => `
            <button class="flour-sack-btn" data-val="${opt}" onclick="handleScaleChoice(this, '${opt}')">
              <span class="sack-icon">🌾</span><span>${opt}</span>
            </button>`,
            )
            .join("")}
        </div>
      </div>`;
  }
}

function advanceAfterStep(isOk, msg) {
  state.answered = true;
  if (isOk) {
    playSuccess();
    state.idx++;
    if (state.idx >= state.tasks.length) {
      completeTrainerRound(state.currentStation);
    } else {
      const box = document.getElementById("station-feedback");
      box.innerHTML = `<div>✅ Správně! ${msg}</div>
        <div style="margin-top:10px;"><button class="btn-primary" onclick="renderCurrentTask()">Další úkol ➡</button></div>`;
      box.className = "feedback-box ok";
      box.classList.remove("hidden");
    }
  } else {
    playError();
    const box = document.getElementById("station-feedback");
    box.innerHTML = `<div>❌ ${msg}</div>
      <div style="margin-top:10px;"><button class="btn-primary" onclick="nextAfterError()">Další úkol ➡</button></div>`;
    box.className = "feedback-box err";
    box.classList.remove("hidden");
  }
}

function nextAfterError() {
  state.idx++;
  if (state.idx >= state.tasks.length) {
    completeTrainerRound(state.currentStation);
  } else {
    renderCurrentTask();
  }
}

function handleChoice(btnEl, picked) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  const isOk = picked === task.correct;
  document
    .querySelectorAll("#station-body button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.style.borderColor = "#16a34a";
    btnEl.style.background = "#dcfce7";
  } else {
    recordMistake(`zvolil „${picked}“ místo „${task.correct}“`);
    btnEl.style.borderColor = "#dc2626";
    btnEl.style.background = "#fee2e2";
    document.querySelectorAll("#station-body button").forEach((b) => {
      if (b.dataset.val === task.correct) {
        b.style.borderColor = "#16a34a";
        b.style.background = "#dcfce7";
      }
    });
  }
  advanceAfterStep(isOk, task.hint);
}

function handleSentenceChoice(btnEl, isOk) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  document
    .querySelectorAll("#station-body button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.style.borderColor = "#16a34a";
    btnEl.style.background = "#dcfce7";
  } else {
    recordMistake(`chybná věta: „${task.bad}“`);
    btnEl.style.borderColor = "#dc2626";
    btnEl.style.background = "#fee2e2";
    document.querySelectorAll("#station-body button").forEach((b) => {
      if (b.dataset.ok === "true") {
        b.style.borderColor = "#16a34a";
        b.style.background = "#dcfce7";
      }
    });
  }
  advanceAfterStep(isOk, task.hint);
}

function handleSpotClick(clickedIdx) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  const isOk = clickedIdx === task.errIdx;
  const rightEl = document.getElementById(`book-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("fixed");
    rightEl.textContent = task.fix;
  }
  if (!isOk) {
    recordMistake(`kniha: hledal chybu u „${task.fix}“`);
    const wrongEl = document.getElementById(`book-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }
  advanceAfterStep(isOk, task.hint);
}

function handleScaleChoice(btnEl, picked) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  const isOk = picked === task.correct;
  const angle = isOk ? 0 : 11;

  const beam = document.getElementById("tr-l-beam");
  const leftPan = document.getElementById("tr-l-left");
  const rightPan = document.getElementById("tr-l-right");
  const rightText = document.getElementById("tr-l-right-text");
  if (beam)
    beam.setAttribute("transform", `translate(280, 60) rotate(${angle})`);
  if (leftPan)
    leftPan.setAttribute("transform", `translate(-165, 0) rotate(${-angle})`);
  if (rightPan)
    rightPan.setAttribute("transform", `translate(165, 0) rotate(${-angle})`);
  if (rightText) {
    rightText.textContent = picked;
    rightText.setAttribute("fill", isOk ? "#15803d" : "#dc2626");
  }

  document
    .querySelectorAll("#station-body button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.style.borderColor = "#16a34a";
    btnEl.style.background = "#dcfce7";
  } else {
    recordMistake(`váha: zvolil „${picked}“`);
    btnEl.style.borderColor = "#dc2626";
    btnEl.style.background = "#fee2e2";
  }
  advanceAfterStep(isOk, task.hint);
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
    (Zrcadla: ${state.starsByStation[1]}⭐ • Třídění: ${state.starsByStation[2]}⭐ • Bludiště: ${state.starsByStation[3]}⭐ • Kniha: ${state.starsByStation[4]}⭐ • Váha: ${state.starsByStation[5]}⭐)<br/>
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
    state.hintDetails.push(st === 0 ? "Mapa" : `St.${st}`);
  }

  if (hintEl && state.currentHint) hintEl.textContent = state.currentHint;
  bubble.classList.toggle("hidden");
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
    console.error("Chyba při ukládání výsledků:", e);
  }
}

/* === AUTOMATICKÉ SPUŠTĚNÍ Z ROZCESTNÍKU === */
document.addEventListener("DOMContentLoaded", () => {
  if (IS_DEMO) {
    const floatingHubBtn = document.getElementById("hub-floating-btn");
    if (floatingHubBtn) floatingHubBtn.href = "index.html?demo=1";
    state.accessCode = "DEMO";
    state.classCode = "DEMO";
    state.studentName = "Demo hráč";
    state.playerName = "Demo hráč";
    state.startTime = Date.now();
    updatePlayerBadge();
    showMap();
    return;
  }

  const saved = sessionStorage.getItem("mlyn_auth");
  if (!saved) {
    window.location.href = "index.html";
    return;
  }
  try {
    const parsed = JSON.parse(saved);
    if (!parsed || !parsed.classCode) {
      window.location.href = "index.html";
      return;
    }
    state.accessCode = parsed.classCode;
    state.classCode = parsed.classCode;
    state.studentName = parsed.playerName || "Mlynářský učeň";
    state.playerName = parsed.playerName || "Mlynářský učeň";
    state.startTime = Date.now();
    updatePlayerBadge();
    showMap();
  } catch (_) {
    window.location.href = "index.html";
  }
});

function updatePlayerBadge() {
  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = state.classCode
      ? `${state.playerName} (${state.classCode})`
      : state.playerName;
  }
}

function confirmLeaveGame(event) {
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
