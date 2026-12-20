// Strona główna: lista zadań, podgląd, import i eksport. Tu też są dane trzymane w przeglądarce.

const $ = (id) => document.getElementById(id);

const load = (name, fallback) => JSON.parse(localStorage.getItem(`maszyna-turinga:${name}`)) ?? fallback;

function save(name, value) {
  try {
    localStorage.setItem(`maszyna-turinga:${name}`, JSON.stringify(value));
  } catch {
    showToast("Nie udało się zapisać zmian: przeglądarka odmawia miejsca. Wyeksportuj zadania do pliku.");
  }
}

let entries = load("entries", STARTER);
let ratings = load("ratings", {});
let unselected = new Set(load("unselected", [])); // zapisane są wyjątki, więc nowe zadania są od razu zaznaczone
let drafts = load("drafts", {}); // niedokończone maszyny z zadań "zbuduj"
let opened = null; // ID zadania w podglądzie

function saveAll() {
  save("entries", entries);
  save("ratings", ratings);
  save("unselected", [...unselected]);
}

function showScreen(name) {
  for (const screen of ["home", "study", "summary", "editor"]) $(screen).hidden = screen !== name;
  $("toast").hidden = true;
}

function showHome() {
  showScreen("home");
  drawHome();
}

const cards = () => entries.flatMap(({ machine, questions }) => questions.map((question) => ({ machine, question })));

function visibleCards() {
  const rating = $("filter-rating").value;
  const type = $("filter-type").value;
  return cards().filter(
    ({ question }) => (!rating || (ratings[question.id] ?? "none") === rating) && (!type || question.type === type),
  );
}

// Nauka i eksport biorą tylko to, co jest zaznaczone i widoczne po filtrowaniu.
const chosenCards = () => visibleCards().filter(({ question }) => !unselected.has(question.id));

function element(tag, properties, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function drawHome() {
  drawList();
  drawPreview();
}

function drawList() {
  const visible = visibleCards();
  const chosen = chosenCards().length;

  const controls = () => [...$("tiles").querySelectorAll("input, button")];
  const focused = controls().indexOf(document.activeElement);
  $("tiles").replaceChildren(...visible.map(({ question }) => tile(question)));
  controls()[focused]?.focus({ preventScroll: true });
  $("no-tiles").hidden = visible.length > 0;
  $("no-tiles").firstElementChild.textContent = cards().length
    ? "Żadne zadanie nie pasuje do filtrów."
    : "Nie masz żadnych zadań. Zaimportuj własne albo zacznij od gotowych.";
  $("load-starter").hidden = cards().length > 0;

  $("selected-count").textContent = `${chosen}/${visible.length}`;
  $("select-all").checked = chosen > 0 && chosen === visible.length;
  $("select-all").indeterminate = chosen > 0 && chosen < visible.length;
  $("start-study").textContent = `Zacznij naukę (${chosen})`;
  for (const id of ["start-study", "open-export"]) $(id).disabled = chosen === 0;
}

function tile({ id, title }) {
  const rating = ratings[id];
  const checkbox = element("input", { type: "checkbox", checked: !unselected.has(id), ariaLabel: `Zaznacz: ${title}` });
  checkbox.onchange = () => select([id], checkbox.checked);
  const open = element("button", { className: "open" }, title, element("small", {}, RATINGS[rating] ?? ""));
  open.setAttribute("aria-current", id === opened);
  open.onclick = () => {
    opened = id;
    drawHome();
  };
  const edit = element("button", { ariaLabel: `Edytuj: ${title}`, onclick: () => openEditor(id) }, "Edytuj");
  const remove = element("button", { title: "Usuń", ariaLabel: `Usuń: ${title}`, onclick: () => removeTask(id, title) }, "✕");
  return element("li", { className: rating ?? "" }, checkbox, open, edit, remove);
}

function drawPreview() {
  const found = cards().find(({ question }) => question.id === opened);
  if (!found) {
    $("preview").replaceChildren(element("p", {}, "Kliknij zadanie, żeby zobaczyć podgląd."));
    return;
  }
  const { machine, question } = found;
  const graph = machine ? document.createElementNS("http://www.w3.org/2000/svg", "svg") : "";
  const reveal = (name, text) => element("details", {}, element("summary", {}, `Pokaż ${name}`), text);
  const isBuild = question.type === "build"; // tu graf jest rozwiązaniem
  const answer = reveal("odpowiedź", question.answer);
  $("preview").replaceChildren(
    element("h1", {}, question.question),
    isBuild ? "" : graph,
    ...(question.hint ? [reveal("podpowiedź", question.hint)] : []),
    answer,
  );
  if (isBuild) {
    answer.append(graph);
    answer.ontoggle = () => answer.open && drawGraph(graph, machine); // ukrytego grafu nie da się zmierzyć
  } else if (machine) drawGraph(graph, machine);
}

function select(ids, on) {
  for (const id of ids) on ? unselected.delete(id) : unselected.add(id);
  save("unselected", [...unselected]);
  drawList();
}

$("select-all").onchange = (event) => select(visibleCards().map(({ question }) => question.id), event.target.checked);
$("filter-rating").onchange = drawList;
$("filter-type").onchange = drawList;
$("add-task").onclick = () => openEditor(null);
$("start-study").onclick = () => startSession(chosenCards());

// --- Usuwanie z możliwością cofnięcia ---

function removeTask(id, title) {
  const before = { entries, ratings, unselected };
  delete drafts[id];
  save("drafts", drafts);
  entries = removeQuestion(entries, id);
  ratings = { ...ratings };
  delete ratings[id];
  unselected = new Set(unselected);
  unselected.delete(id);
  saveAll();
  drawHome();
  showToast(`Usunięto: ${title}`, () => {
    ({ entries, ratings, unselected } = before);
    saveAll();
    drawHome();
  });
}

let toastTimer;

function showToast(text, undo) {
  const [message, button] = $("toast").children;
  message.textContent = text;
  button.hidden = !undo;
  button.onclick = () => {
    $("toast").hidden = true;
    undo();
  };
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 8000);
}

// --- Import i eksport ---

$("open-import").onclick = () => {
  $("import").querySelector("form").reset();
  importMessage("");
  $("import").showModal();
};

function importMessage(text, conflict = false) {
  $("import-message").textContent = text;
  $("conflict").hidden = !conflict;
  $("import-run").hidden = conflict;
}

$("import-text").oninput = () => importMessage("");

$("add-starter").onclick = () => {
  $("import-text").value = JSON.stringify(STARTER, null, 2);
  importMessage("");
};

$("import-file").onchange = async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  $("import-text").value = await file.text();
  importMessage("");
};

$("copy-prompt").onclick = async (event) => {
  try {
    await navigator.clipboard.writeText(CHAT_PROMPT);
    event.target.textContent = "Skopiowano";
    setTimeout(() => (event.target.textContent = "Kopiuj instrukcję dla czatu"), 2000);
  } catch {
    $("import-text").value = CHAT_PROMPT;
    $("import-text").select();
    importMessage("Przeglądarka zablokowała schowek. Skopiuj zaznaczony tekst ręcznie (Ctrl+C).");
  }
};

function runImport(onConflict) {
  let incoming;
  try {
    incoming = parseImport($("import-text").value);
  } catch (error) {
    importMessage(error.message);
    return;
  }
  const report = mergeImport(entries, incoming, onConflict);
  if (report.conflicts && !onConflict) {
    importMessage(`Zajęte ID, ale inna treść niż w Twoich zadaniach: ${report.conflicts}. Co z nimi zrobić?`, true);
    return;
  }
  applyImport(report);
  $("import").close();
}

function applyImport(report) {
  entries = report.entries;
  ratings = { ...report.ratings, ...ratings }; // własne oceny mają pierwszeństwo
  saveAll();
  drawHome();
  showToast(`Dodano: ${report.added}, zastąpiono: ${report.replaced}, pominięto: ${report.skipped}.`);
}

$("import-run").onclick = () => runImport();
for (const button of document.querySelectorAll("[data-conflict]")) {
  button.onclick = () => runImport(button.dataset.conflict);
}
$("load-starter").onclick = () => applyImport(mergeImport(entries, STARTER));

$("open-export").onclick = () => {
  $("export-count").textContent = `Zadania w pliku: ${chosenCards().length}`;
  $("export-ratings").checked = false;
  $("export").showModal();
};

$("export-run").onclick = () => {
  const ids = chosenCards().map(({ question }) => question.id);
  const json = exportJson(entries, ids, $("export-ratings").checked ? ratings : {});
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  element("a", { href: url, download: "maszyny-turinga.json" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("export").close();
};
