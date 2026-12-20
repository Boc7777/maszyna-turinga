// Zbiór zadań: sprawdzanie importu, łączenie z tym, co już jest, i eksport. Bez interfejsu.
// Wpis to { machine, questions }, jedna maszyna może mieć wiele pytań. Zadania opisowe mogą nie mieć maszyny.

if (typeof module !== "undefined") Object.assign(globalThis, require("./engine.js"));

const TYPES = {
  state: "stan",
  language: "język",
  complexity: "złożoność",
  deterministic: "determinizm",
  build: "zbuduj maszynę",
  text: "opis słowny",
};
const CHECKS = ["accept", "output", "tape"];
const RATINGS = { easy: "łatwe", medium: "średnie", hard: "trudne" };
const MAX_STEPS = 10000;

const isText = (value) => typeof value === "string" && value.trim() !== "";
const isSymbol = (value) => typeof value === "string" && [...value].length === 1;
const isPoint = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

// Zwraca listę wpisów albo rzuca błąd z opisem wszystkiego, co trzeba poprawić.
function parseImport(text) {
  // Czat często otacza JSON znacznikami ```json.
  const json = text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? text;
  let data;
  try {
    data = JSON.parse(json);
  } catch (error) {
    throw new Error(`To nie jest poprawny JSON: ${error.message}`);
  }
  const entries = Array.isArray(data) ? data : [data];
  if (!entries.length) throw new Error("Plik nie zawiera żadnych zadań.");

  const problems = entries.flatMap((entry, i) => {
    const where = `Maszyna ${i + 1}`;
    if (!isObject(entry)) return [`${where}: to nie jest obiekt.`];
    const onlyText = Array.isArray(entry.questions) && entry.questions.every((q) => q?.type === "text");
    if (!isObject(entry.machine) && !(onlyText && entry.machine === undefined)) return [`${where}: brakuje pola "machine".`];
    if (entry.machine) entry.machine.blank ??= "B";
    const found = entry.machine ? machineProblems(entry.machine) : [];
    if (!Array.isArray(entry.questions) || !entry.questions.length) found.push('brakuje listy "questions".');
    else if (!found.length) {
      entry.questions.forEach((question, j) => {
        found.push(...questionProblems(entry.machine, question).map((p) => `pytanie ${j + 1}: ${p}`));
      });
    }
    return found.map((problem) => `${where}: ${problem}`);
  });
  if (problems.length) throw new Error(problems.join("\n"));
  return entries;
}

function machineProblems({ blank, start, accept, transitions, nodes = {}, edges = [] }) {
  const problems = [];
  if (!isSymbol(blank)) problems.push('"blank" musi być jednym znakiem.');
  if (!isText(start)) problems.push('brakuje stanu początkowego "start".');
  if (!Array.isArray(accept) || !accept.every(isText)) problems.push('"accept" musi być listą stanów.');
  if (!Array.isArray(transitions) || !transitions.length) problems.push('brakuje przejść ("transitions").');
  else {
    transitions.forEach((t, i) => {
      const ok =
        isObject(t) && isText(t.from) && isText(t.to) && isSymbol(t.read) && isSymbol(t.write) && ["L", "R", "N"].includes(t.move);
      if (!ok) problems.push(`przejście ${i + 1}: potrzebne są oba stany (from, to), po jednym znaku (read, write) i ruch (move): L, R albo N.`);
    });
  }
  if (!isObject(nodes) || !Object.values(nodes).every(isPoint)) problems.push('"nodes" musi mieć postać { "q0": [x, y] }.');
  const edgeOk = (e) =>
    isObject(e) &&
    (e.bend === undefined || Number.isFinite(e.bend)) &&
    (e.label === undefined || isPoint(e.label)) &&
    (e.loop === undefined || ["top", "bottom", "left", "right"].includes(e.loop));
  if (!Array.isArray(edges) || !edges.every(edgeOk)) problems.push('"edges" ma błędny wpis.');
  return problems;
}

function questionProblems(machine, question) {
  if (!isObject(question)) return ["to nie jest obiekt."];
  const { id, type, title, hint, input, steps, answer, rating } = question;
  const problems = [];
  if (id !== undefined && !(Number.isSafeInteger(id) && id > 0)) problems.push('"id" musi być liczbą całkowitą większą od 0.');
  if (!Object.hasOwn(TYPES, type)) problems.push(`"type" musi być jednym z: ${Object.keys(TYPES).join(", ")}.`);
  if (!isText(title)) problems.push('brakuje "title".');
  if (!isText(question.question)) problems.push('brakuje "question".');
  if (!isText(answer)) problems.push('brakuje "answer".');
  if (hint !== undefined && typeof hint !== "string") problems.push('"hint" musi być tekstem.');
  if (input !== undefined && typeof input !== "string") problems.push('"input" musi być tekstem.');
  if (rating !== undefined && !Object.hasOwn(RATINGS, rating)) problems.push('"rating" musi być: easy, medium albo hard.');
  if (type === "build") problems.push(...buildProblems(question));
  if (problems.length) return problems;

  // Od razu wyłapuje pomyłki w grafie albo w odpowiedzi.
  const computed = computeAnswer(machine, question);
  if (computed.problem) return [computed.problem];
  if (computed.answer && computed.answer !== answer) {
    return [`odpowiedź to "${answer}", a z maszyny wychodzi "${computed.answer}".`];
  }
  return [];
}

function buildProblems({ alphabet, check = "accept", pattern = "", samples = [] }) {
  const problems = [];
  if (!isText(alphabet)) problems.push('zadanie "build" potrzebuje "alphabet", np. "ab".');
  if (!CHECKS.includes(check)) problems.push(`"check" musi być jednym z: ${CHECKS.join(", ")}.`);
  if (!Array.isArray(samples) || !samples.every((w) => typeof w === "string")) problems.push('"samples" musi być listą słów.');
  try {
    if (typeof pattern !== "string") throw new Error("to nie jest tekst");
    new RegExp(pattern);
  } catch (error) {
    problems.push(`"pattern" nie jest poprawnym wyrażeniem regularnym: ${error.message}`);
  }
  return problems;
}

// Wszystkie krótkie słowa nad alfabetem pasujące do wzorca i dodatkowe próbki.
function testWords({ alphabet, pattern = "", samples = [] }) {
  const fits = new RegExp(pattern);
  const symbols = [...new Set(alphabet)];
  const words = [];
  let layer = [""];
  for (let length = 0; length <= 20; length++) {
    words.push(...layer.filter((w) => fits.test(w)));
    if (words.length > 1000 || layer.length * symbols.length > 20000) break;
    layer = layer.flatMap((w) => symbols.map((s) => w + s));
  }
  return [...new Set([...words, ...samples])];
}

// Porównuje maszynę użytkownika z wzorcową: { count } albo { word, message } z pierwszym słowem, na którym się różnią.
// shortcut: sprawdza tylko krótkie słowa, więc bardzo nietypowy błąd może się prześlizgnąć, wtedy dopisz go do "samples".
function compareMachines(reference, own, question) {
  const words = testWords(question);
  const check = question.check ?? "accept";
  for (const word of words) {
    const expected = run(reference, word);
    const got = run(own, word, 3000); // słowa są krótkie, a większy limit zawieszałby stronę na kilka sekund
    const name = word === "" ? "słowa pustego" : `słowa ${word}`;
    if (expected.result === "limit") continue;
    if (got.result === "limit") return { word, message: `Dla ${name} maszyna nie zatrzymała się po 3000 sprawdzonych krokach.` };
    if (got.result !== expected.result) {
      const [should, does] = expected.result === "accept" ? ["zaakceptować", "nie akceptuje"] : ["nie akceptować", "akceptuje"];
      return { word, message: `Dla ${name} maszyna powinna ${should}, a ${does}.` };
    }
    if (check === "accept" || expected.result !== "accept") continue;
    const [right, wrong] = [output(reference, expected.config), output(own, got.config)];
    if (right !== wrong) return { word, message: `Dla ${name} output to "${wrong}", a powinien być "${right}".` };
    if (check === "output") continue;
    const first = ({ tape }) => Math.min(...Object.keys(tape).map(Number));
    if (first(got.config) !== first(expected.config)) return { word, message: `Dla ${name} wynik jest dobry, ale stoi w złym miejscu taśmy.` };
    if (got.config.head !== expected.config.head) return { word, message: `Dla ${name} wynik jest dobry, ale głowica kończy w złym miejscu.` };
  }
  return { count: words.length };
}

// Stan i determinizm program liczy sam: { answer } albo { problem }. Dla języka i złożoności zwraca {}.
function computeAnswer(machine, { type, input, steps }) {
  if (type === "deterministic") return { answer: isDeterministic(machine) ? "TAK" : "NIE" };
  if (type !== "state") return {};
  if (!isText(input) || !Number.isInteger(steps) || steps < 0 || steps > MAX_STEPS) {
    return { problem: `pytanie o stan potrzebuje słowa (input) i liczby kroków (steps) od 0 do ${MAX_STEPS}.` };
  }
  let config = start(machine, input);
  for (let i = 0; i < steps; i++) {
    const available = options(machine, config);
    if (available.length !== 1) {
      const reason = available.length ? "jest kilka możliwych przejść" : "maszyna już stoi";
      return { problem: `w kroku ${i + 1} dla słowa ${input} ${reason}, więc nie ma jednej odpowiedzi.` };
    }
    config = step(machine, config, available[0]);
  }
  return { answer: config.state };
}

const machineKey = (m) =>
  m &&
  JSON.stringify([
    m.blank,
    m.start,
    [...m.accept].sort(),
    m.transitions.map((t) => JSON.stringify([t.from, t.read, t.write, t.move, t.to])).sort(),
  ]);

const allQuestions = (entries) => entries.flatMap((entry) => entry.questions);

// onConflict decyduje, co zrobić, gdy ID jest zajęte przez inne zadanie: "skip", "replace" albo "new".
// Wynik jest nową listą, więc można najpierw sprawdzić liczbę konfliktów i dopiero zapytać użytkownika.
function mergeImport(entries, incoming, onConflict = "skip") {
  let result = structuredClone(entries);
  const used = new Set(allQuestions(result).map((q) => q.id));
  const taken = new Set(used); // ID sprzed importu, powtórki wewnątrz pliku to nie konflikt
  let nextId = Math.max(0, ...used, ...allQuestions(incoming).map((q) => q.id ?? 0)) + 1;
  const report = { ratings: {}, added: 0, replaced: 0, skipped: 0, conflicts: 0 };

  for (const { machine, questions } of structuredClone(incoming)) {
    const key = machineKey(machine);
    for (const { rating, ...question } of questions) {
      let owner = result.find((entry) => machineKey(entry.machine) === key);
      const twin = owner?.questions.find(
        (q) => q.type === question.type && q.question === question.question && (q.input ?? "") === (question.input ?? ""),
      );
      const unchanged = twin && ["title", "answer", "hint"].every((field) => (twin[field] ?? "") === (question[field] ?? ""));
      if (twin && (unchanged || twin.id !== question.id)) {
        report.skipped++;
        if (rating) report.ratings[twin.id] = rating;
        continue;
      }

      const conflict = taken.has(question.id);
      if (conflict) report.conflicts++;
      if (conflict && onConflict === "skip") {
        report.skipped++;
        continue;
      }
      if (conflict && onConflict === "replace") {
        result = removeQuestion(result, question.id);
        taken.delete(question.id);
        used.delete(question.id);
        owner = result.find((entry) => machineKey(entry.machine) === key);
        report.replaced++;
      } else report.added++;

      if (question.id === undefined || used.has(question.id)) question.id = nextId++;
      used.add(question.id);
      if (rating) report.ratings[question.id] = rating;
      if (!owner) result.push((owner = { machine, questions: [] }));
      owner.questions.push(question);
    }
  }
  return { ...report, entries: result };
}

const keepQuestions = (entries, keep) =>
  entries
    .map(({ machine, questions }) => ({ machine, questions: questions.filter(keep) }))
    .filter((entry) => entry.questions.length);

const removeQuestion = (entries, id) => keepQuestions(entries, (q) => q.id !== id);

// Zapisuje zmienione zadanie. Graf jest wspólny, więc odpowiedzi policzalne w pozostałych pytaniach też się poprawiają.
function updateQuestion(entries, machine, question) {
  const corrected = [];
  const broken = [];
  const result = entries.map((entry) => {
    if (!entry.questions.some((q) => q.id === question.id)) return entry;
    const questions = entry.questions.map((q) => {
      if (q.id === question.id) return question;
      const { answer = q.answer, problem } = computeAnswer(machine, q);
      if (problem) broken.push(q.title);
      if (answer !== q.answer) corrected.push(q.title);
      return { ...q, answer };
    });
    return { machine, questions };
  });
  return { entries: result, corrected, broken };
}

// Bez ocen, gdy ratings nie podano.
function exportJson(entries, ids, ratings = {}) {
  const chosen = keepQuestions(entries, (q) => ids.includes(q.id)).map(({ machine, questions }) => ({
    machine,
    questions: questions.map((q) => (ratings[q.id] ? { ...q, rating: ratings[q.id] } : q)),
  }));
  return JSON.stringify(chosen, null, 2);
}

const EXAMPLE = {
  machine: {
    blank: "B",
    start: "q0",
    accept: ["qk"],
    transitions: [
      { from: "q0", to: "q0", read: "0", write: "1", move: "R" },
      { from: "q0", to: "q0", read: "1", write: "0", move: "R" },
      { from: "q0", to: "qk", read: "B", write: "B", move: "N" },
    ],
    nodes: { q0: [100, 150], qk: [300, 150] },
    edges: [{ from: "q0", to: "q0", loop: "top" }],
  },
  questions: [
    {
      type: "state",
      title: "Negacja bitów · stan (01)",
      question: "W jakim stanie będzie maszyna po 3 krokach dla słowa 01?",
      input: "01",
      steps: 3,
      answer: "qk",
      hint: "Pierwszy ruch to krok 1.",
    },
    { type: "language", title: "Negacja bitów · działanie", question: "Co robi ta maszyna?", answer: "Zamienia zera na jedynki i odwrotnie.", hint: "Uruchom ją dla 01." },
    { type: "complexity", title: "Negacja bitów · złożoność", question: "Jaka jest złożoność czasowa tej maszyny?", answer: "Θ(n)", hint: "Ile razy głowica przechodzi przez słowo?" },
    { type: "deterministic", title: "Negacja bitów · determinizm", question: "Czy ta maszyna jest deterministyczna?", answer: "TAK", hint: "Szukaj dwóch przejść z tego samego stanu dla tego samego znaku." },
  ],
};

const CHAT_PROMPT = `Przepisz maszynę Turinga, którą podam (zdjęcie albo opis), do formatu JSON opisanego niżej. Odpowiedz samym JSON-em.

Zasady:
- Wynik to lista obiektów { "machine", "questions" }, po jednym na maszynę.
- "blank" to znak pustego pola. "read" i "write" to zawsze jeden znak. "move": "L" (lewo), "R" (prawo) albo "N" (w miejscu).
- Jeśli strzałka ma kilka etykiet, zrób z każdej osobny wpis w "transitions".
- "nodes" to położenia stanów w pikselach [x, y], y rośnie w dół. Odtwórz układ z rysunku, zachowaj co najmniej 150 pikseli między stanami i ułóż je tak, żeby strzałki nie przechodziły przez inne stany.
- "edges" jest opcjonalne: "bend" wygina strzałkę w pikselach, "loop" ustala stronę pętli: "top", "bottom", "left" albo "right".
- "type" pytania: "state" (stan po "steps" krokach dla słowa "input"), "language" (język lub działanie), "complexity" (np. "Θ(n)", "Θ(n²)") albo "deterministic" (odpowiedź "TAK" lub "NIE").
- Jeśli zadanie każe zbudować maszynę, zaprojektuj ją sam i użyj "type": "build". "machine" to wtedy rozwiązanie wzorcowe, "answer" to jego opis słowny, a dodatkowo: "alphabet" (np. "ab"), "check": "accept" (liczy się akceptacja), "output" (też zawartość taśmy) albo "tape" (też położenie wyniku i głowicy) oraz opcjonalny "pattern", czyli wyrażenie regularne opisujące poprawne wejścia (np. "^[ab]+$").
- Jeśli zadanie wymaga tylko opisu słownego albo maszyny wielotaśmowej, użyj "type": "text" i pomiń "machine".
- "title" to krótki skrót widoczny na liście, nie może zdradzać odpowiedzi. "hint" naprowadza, ale nie podaje odpowiedzi.
- Nie dodawaj pola "id", program nada je sam.
- Jeśli jakiś znak na zdjęciu jest nieczytelny, zapytaj mnie, zamiast zgadywać.

Przykład:
${JSON.stringify([EXAMPLE], null, 2)}
`;

if (typeof module !== "undefined") {
  module.exports = { parseImport, compareMachines, testWords, mergeImport, updateQuestion, removeQuestion, exportJson, allQuestions, EXAMPLE, CHAT_PROMPT };
}
