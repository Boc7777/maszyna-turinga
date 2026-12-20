// Edycja i dodawanie zadań. Tabelkę przejść i graf obsługuje machine-form.js.

const form = $("task-form");
const fields = form.elements;

let draft; // { id, machine, question }, kopia robocza, oryginał zmienia się dopiero przy zapisie
let original; // stan po otwarciu, do wykrycia niezapisanych zmian

const machineForm = createMachineForm($("edit-machine"), $("edit-graph"), {
  draw: (machine, view) => drawGraph($("edit-graph"), machine, view),
  onChange: refresh,
});

const EMPTY_TASK = {
  machine: { blank: "B", start: "q0", accept: ["qk"], transitions: [{ from: "q0", to: "qk", read: "B", write: "B", move: "N" }] },
  question: { type: "language", title: "", question: "Jaki język akceptuje ta maszyna?", answer: "", hint: "" },
};

const isChanged = () => !$("editor").hidden && JSON.stringify(draft) !== original;

function openEditor(id) {
  const found = cards().find(({ question }) => question.id === id);
  const { question, machine = structuredClone(EMPTY_TASK.machine) } = structuredClone(found ?? EMPTY_TASK);
  draft = { id, machine, question };

  showScreen("editor");
  fields.type.disabled = Boolean(found && !found.machine); // zadanie bez grafu zostaje opisowe
  $("editor-title").textContent = found ? "Edycja zadania" : "Nowe zadanie";
  const uses = entries.find((e) => e.questions.some((q) => q.id === id))?.questions.length ?? 1;
  $("shared-graph").textContent = uses > 1 && found.machine ? `Ten graf jest używany w ${uses} zadaniach. Zmiana dotyczy wszystkich.` : "";
  for (const name of ["title", "question", "type", "input", "steps", "hint", "alphabet", "pattern"]) fields[name].value = question[name] ?? "";
  fields.check.value = question.check ?? "accept";
  form.scrollTop = 0;
  drawAnswer();
  machineForm.open(machine);
  refresh();
  original = JSON.stringify(draft);
}

// --- Pola zadania ---

form.addEventListener("input", (event) => {
  const { name, value } = event.target;
  if (name === "steps") draft.question.steps = value === "" ? undefined : Number(value);
  else if (name === "type") {
    draft.question.type = value;
    draft.question.answer = "";
    drawAnswer();
  } else if (["title", "question", "input", "answer", "hint", "alphabet", "check", "pattern"].includes(name)) draft.question[name] = value;
  refresh();
});

// Opis słowny może istnieć bez maszyny: nowy nigdy jej nie ma, a istniejący zachowuje swoją.
const hasMachine = () =>
  draft.question.type !== "text" || Boolean(cards().find(({ question }) => question.id === draft.id)?.machine);

function drawAnswer() {
  const { type, answer } = draft.question;
  const isState = type === "state";
  $("state-fields").hidden = $("state-fields").disabled = !isState;
  $("build-fields").hidden = $("build-fields").disabled = type !== "build";
  for (const id of ["machine-heading", "shared-graph", "edit-machine"]) $(id).hidden = !hasMachine();
  for (const control of $("edit-machine").querySelectorAll("input, select")) control.disabled = !hasMachine();
  $("edit-graph").parentElement.style.visibility = hasMachine() ? "" : "hidden";
  if (isState || type === "deterministic") $("edit-answer").replaceChildren(element("output", { name: "computed" }));
  else if (type === "complexity") {
    const options = [...new Set(["", ...COMPLEXITIES, answer])].map((value) => new Option(value || "wybierz", value));
    const select = element("select", { name: "answer", required: true }, ...options);
    select.value = answer;
    $("edit-answer").replaceChildren(select);
  } else $("edit-answer").replaceChildren(element("textarea", { name: "answer", rows: 2, required: true, value: answer }));
}

// --- Sprawdzanie i zapis ---

function refresh() {
  const { machine, question } = draft;
  const broken = hasMachine() ? machineProblems(machine) : [];
  const computed = broken.length ? {} : computeAnswer(machine, question);
  if (fields.computed) {
    question.answer = computed.answer ?? "";
    fields.computed.value = computed.answer ? `${computed.answer} (liczy program)` : "program policzy ją sam";
  }
  const problems = computed.problem ? [...broken, computed.problem] : broken;
  $("notes").replaceChildren(
    ...problems.map((text) => element("li", { className: "problem" }, text)),
    ...(broken.length || !hasMachine() ? [] : hints(machine)).map((text) => element("li", {}, text)),
  );
  return problems;
}

// Rzeczy podejrzane, ale dozwolone.
function hints(machine) {
  const found = [];
  if (!machine.accept.length) found.push("Nie ma stanu końcowego, więc maszyna niczego nie zaakceptuje.");
  const reached = new Set([machine.start]);
  for (const state of reached) {
    for (const t of machine.transitions) if (t.from === state) reached.add(t.to);
  }
  const lost = states(machine).filter((state) => !reached.has(state));
  if (lost.length) found.push(`Nie da się dojść ze startu do: ${lost.join(", ")}.`);
  if (!isDeterministic(machine)) found.push("Maszyna jest niedeterministyczna.");
  return found;
}

form.onsubmit = (event) => {
  event.preventDefault();
  if (refresh().length) return;
  const { id } = draft;
  const machine = hasMachine() ? draft.machine : undefined;
  const question = { ...draft.question };
  for (const key of ["title", "question", "answer"]) question[key] = question[key].trim();
  if (!question.hint?.trim()) delete question.hint;
  if (question.type !== "state") delete question.steps;
  if (question.type !== "build" || !question.pattern) delete question.pattern;
  if (question.type !== "build") for (const key of ["alphabet", "check", "samples"]) delete question[key];
  if (machine) machine.nodes = Object.fromEntries(states(machine).map((state) => [state, machine.nodes[state]]));

  const problems = questionProblems(machine, question);
  if (problems.length) {
    $("notes").replaceChildren(...problems.map((text) => element("li", { className: "problem" }, text)));
    return;
  }

  let message = "Zapisano.";
  if (id === null) {
    const report = mergeImport(entries, [{ machine, questions: [question] }]);
    if (report.skipped) {
      $("notes").replaceChildren(element("li", { className: "problem" }, "Masz już zadanie z taką maszyną i takim poleceniem."));
      return;
    }
    const known = new Set(allQuestions(entries).map((q) => q.id));
    entries = report.entries;
    opened = allQuestions(entries).find((q) => !known.has(q.id)).id;
  } else {
    const result = updateQuestion(entries, machine, question);
    entries = result.entries;
    opened = id;
    if (result.corrected.length) message += ` Poprawiono też odpowiedzi: ${result.corrected.join(", ")}.`;
    if (result.broken.length) message += ` Te pytania nie mają już jednej odpowiedzi, popraw je: ${result.broken.join(", ")}.`;
  }
  showHome();
  showToast(message);
  saveAll();
};

$("cancel-edit").onclick = () => {
  if (!isChanged() || confirm("Porzucić niezapisane zmiany?")) showHome();
};

window.addEventListener("beforeunload", (event) => {
  if (isChanged()) event.preventDefault();
});
