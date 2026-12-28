"use strict";
const $ = (id) => document.getElementById(id);
const KEY = "words:settings";
const CHECKS = ["caps", "digit", "symbol", "t1", "t2", "t3", "n", "v", "a", "r"];
const VALUES = ["sep", "min", "max", "batch"];
const DEFAULTS = { caps: true, digit: false, symbol: false, t1: true, t2: true, t3: false, n: true, v: true, a: true, r: false, sep: "-", min: "4", max: "8", batch: "12" };
const SYMBOLS = "!?*#@%&";

// Unbiased random integer in [0, n), from the browser's cryptographic generator.
function rand(n) {
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}

function sample(list, count, skip = []) {
  const taken = new Set(skip);
  const free = list.filter((w) => !taken.has(w));
  for (let i = 0; i < Math.min(count, free.length); i++) {
    const j = i + rand(free.length - i);
    [free[i], free[j]] = [free[j], free[i]];
  }
  return free.slice(0, count);
}

const groups = Object.entries(window.WORDS).map(([key, words]) => ({ tier: key[0], kinds: [...key.slice(1)], words: words.split(" ") }));
let pool = [];
let shown = [];
let liked = []; // the list, in the order words were tapped
let picked = []; // words from the list used in the password, in order
let digits = 10 + rand(90);
let symbol = SYMBOLS[rand(SYMBOLS.length)];

function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* storage off or damaged: use defaults */ }
  const s = { ...DEFAULTS, ...saved };
  for (const id of CHECKS) $(id).checked = s[id];
  for (const id of VALUES) $(id).value = s[id];
}

function saveSettings() {
  const s = {};
  for (const id of CHECKS) s[id] = $(id).checked;
  for (const id of VALUES) s[id] = $(id).value;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage off: settings last for this visit */ }
}

function buildPool() {
  const min = +$("min").value, max = +$("max").value;
  pool = groups
    .filter((g) => $("t" + g.tier).checked && g.kinds.some((k) => $(k).checked))
    .flatMap((g) => g.words.filter((w) => w.length >= min && w.length <= max));
  $("pool").textContent = pool.length
    ? `Choosing from ${pool.length.toLocaleString()} words.`
    : "No words match. Turn on at least one box in each group.";
  $("more").disabled = !pool.length;
}

function password() {
  if (!picked.length) return "";
  const words = $("caps").checked ? picked.map((w) => w[0].toUpperCase() + w.slice(1)) : picked;
  const parts = $("digit").checked ? [...words, digits] : words;
  return parts.join($("sep").value) + ($("symbol").checked ? symbol : "");
}

function renderPassword() {
  $("password").textContent = password();
  $("copy").textContent = "Copy";
  $("builder").hidden = !picked.length;
}

function button(text, pressed, onClick) {
  const b = document.createElement("button");
  b.textContent = text;
  if (pressed !== null) b.setAttribute("aria-pressed", pressed);
  b.addEventListener("click", onClick);
  return b;
}

function toggle(list, word) {
  return list.includes(word) ? list.filter((w) => w !== word) : [...list, word];
}

function renderList() {
  $("list-h").textContent = liked.length ? `Your list (${liked.length})` : "Your list";
  $("hint").textContent = liked.length ? "Tap words here, in order, to build a password." : "Words you tap above collect here.";
  $("clear").hidden = !liked.length;
  $("list").replaceChildren(...liked.map((word) => {
    const li = document.createElement("li");
    const use = button(word, picked.includes(word), () => {
      picked = toggle(picked, word);
      use.setAttribute("aria-pressed", picked.includes(word));
      renderPassword();
    });
    const remove = button("\u00d7", null, () => like(word));
    remove.setAttribute("aria-label", `Remove ${word}`);
    li.append(use, remove);
    return li;
  }));
  renderPassword();
}

function renderWords() {
  $("words").replaceChildren(...shown.map((word) => {
    const b = button(word, liked.includes(word), () => like(word));
    b.dataset.word = word;
    return b;
  }));
}

// Add a word to the list, or take it back off.
function like(word) {
  liked = toggle(liked, word);
  picked = picked.filter((w) => liked.includes(w));
  for (const b of $("words").children) b.setAttribute("aria-pressed", liked.includes(b.dataset.word));
  renderList();
}

function newWords() {
  shown = sample(pool, +$("batch").value, liked);
  renderWords();
}

for (let i = 3; i <= 14; i++) for (const id of ["min", "max"]) $(id).add(new Option(i));
loadSettings();
buildPool();
renderList();
newWords();

$("more").addEventListener("click", newWords);
$("clear").addEventListener("click", () => {
  liked = [];
  picked = [];
  renderWords();
  renderList();
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(password());
    $("copy").textContent = "Copied";
  } catch {
    getSelection().selectAllChildren($("password"));
    $("copy").textContent = "Selected, now copy it";
  }
});
$("practice-clear").addEventListener("click", () => {
  $("practice").value = "";
  $("practice").focus();
});
$("digit").addEventListener("change", () => { digits = 10 + rand(90); });
$("symbol").addEventListener("change", () => { symbol = SYMBOLS[rand(SYMBOLS.length)]; });
for (const id of ["caps", "digit", "symbol", "sep"]) $(id).addEventListener("change", () => { saveSettings(); renderPassword(); });
for (const id of ["t1", "t2", "t3", "n", "v", "a", "r", "min", "max", "batch"]) {
  $(id).addEventListener("change", () => {
    // Keep the range valid by moving the other end along.
    if (+$("min").value > +$("max").value) $(id === "min" ? "max" : "min").value = $(id).value;
    const batch = Math.round(+$("batch").value) || +DEFAULTS.batch;
    $("batch").value = Math.min(200, Math.max(1, batch));
    saveSettings();
    buildPool();
    newWords();
  });
}
