// Tryb nauki: pytanie, krok po kroku, budowanie maszyny i samoocena.

const COMPLEXITIES = ["Θ(1)", "Θ(log n)", "Θ(n)", "Θ(n log n)", "Θ(n²)", "Θ(n³)", "Θ(2ⁿ)"];

let queue; // [{ machine, question, repeated }]
let position;
let sessionRatings;
let solved; // czy pokazano wzorcową maszynę zadania "zbuduj"
let history; // [{ config, transition }], pierwszy wpis to konfiguracja startowa

const card = () => queue[position];
const isBuilding = () => card().question.type === "build" && !solved;
// Maszyna na ekranie: w zadaniu "zbuduj" ta użytkownika, dopóki nie odsłoni rozwiązania.
const shownMachine = () => (isBuilding() ? buildForm.runnable() : card().machine);
const ratingButtons = () => document.querySelectorAll("[data-rating]");

function startSession(cards) {
  queue = cards;
  position = 0;
  sessionRatings = {};
  showScreen("study");
  showCard();
}

// --- Pytanie i odpowiedź ---

// Warianty do wyboru albo null, gdy odpowiedź wpisuje się tekstem i ocenia samemu.
function choicesFor({ machine, question }) {
  if (question.type === "state") return states(machine);
  if (question.type === "deterministic") return ["TAK", "NIE"];
  if (question.type === "complexity") return [...new Set([...COMPLEXITIES, question.answer])];
  return null;
}

function showCard() {
  const { machine, question, repeated } = card();
  solved = false;
  $("question").textContent = question.question;
  $("progress").textContent = `${repeated ? "powtórka · " : ""}${position + 1}/${queue.length}`;
  $("feedback").replaceChildren();
  $("feedback").className = "";

  const variants = choicesFor(card());
  if (question.type === "build") $("answer").replaceChildren();
  else if (variants) {
    $("answer").replaceChildren(
      ...variants.map((value) => {
        const option = document.createElement("label");
        const radio = document.createElement("input");
        Object.assign(radio, { type: "radio", name: "answer", value });
        option.append(radio, value);
        return option;
      }),
    );
  } else {
    const text = document.createElement("textarea");
    Object.assign(text, { name: "answer", rows: machine ? 2 : 6, placeholder: "Twoja odpowiedź" });
    $("answer").replaceChildren(text);
  }
  setChecked(false);

  $("build").hidden = $("show-solution").hidden = question.type !== "build";
  $("graph").parentElement.hidden = $("show-steps").hidden = !machine;
  $("no-graph").hidden = Boolean(machine);
  $("tape").hidden = true;
  $("empty").textContent = machine ? "Uruchom maszynę krok po kroku albo zajrzyj do podpowiedzi." : "";
  $("show-hint").hidden = !question.hint;
  $("hint").textContent = question.hint ?? "";
  $("input").value = question.input ?? "";
  showPanel(null);
  buildForm.open(question.type === "build" ? (drafts[question.id] ?? emptyMachine(machine.blank)) : null);
  resetRun();
}

function setChecked(checked) {
  for (const element of $("answer-form").elements) element.disabled = checked;
  for (const button of ratingButtons()) button.disabled = !checked;
}

$("answer-form").onsubmit = (event) => {
  event.preventDefault();
  if (isBuilding()) {
    checkBuild();
    return;
  }
  const given = new FormData(event.target).get("answer") ?? "";
  const { answer } = card().question;
  const graded = choicesFor(card()) && given;
  const verdict = !graded ? "" : given === answer ? "Dobrze! " : "Źle. ";
  $("feedback").className = !graded ? "" : given === answer ? "right" : "wrong";
  $("feedback").textContent = `${verdict}Poprawna odpowiedź: ${answer}`;
  setChecked(true);
};

for (const button of ratingButtons()) {
  button.onclick = () => {
    const { question, repeated } = card();
    const rating = button.dataset.rating;
    ratings[question.id] = sessionRatings[question.id] = rating;
    save("ratings", ratings);
    delete drafts[question.id];
    save("drafts", drafts);
    if (rating === "hard" && !repeated) queue.push({ ...card(), repeated: true });
    position++;
    if (position < queue.length) showCard();
    else showSummary();
  };
}

function showSummary() {
  const count = (rating) => Object.values(sessionRatings).filter((r) => r === rating).length;
  $("summary-text").textContent = `Łatwe: ${count("easy")}, średnie: ${count("medium")}, trudne: ${count("hard")}`;
  showScreen("summary");
}

$("restart").onclick = () => startSession(queue.filter((c) => !c.repeated));
for (const button of document.querySelectorAll(".to-home")) button.onclick = showHome;

// --- Budowanie maszyny ---

const emptyMachine = (blank) => ({ blank, start: "q0", accept: ["qk"], transitions: [], nodes: { q0: [0, 0], qk: [450, 0] } });

const buildForm = createMachineForm($("build"), $("graph"), {
  draw: (machine, view) => ($("steps").hidden ? drawGraph($("graph"), machine, view) : drawRun(view.keepView)),
  onChange: () => {
    drafts[card().question.id] = buildForm.machine();
    save("drafts", drafts);
    $("feedback").replaceChildren();
    resetRun();
  },
});

function feedback(text, look) {
  $("feedback").textContent = text;
  $("feedback").className = look;
}

function checkBuild() {
  const { machine, question } = card();
  const problems = machineProblems(buildForm.machine());
  if (problems.length) {
    feedback(problems.join("\n"), "wrong");
    return;
  }
  const { count, word, message } = compareMachines(machine, buildForm.machine(), question);
  if (message) {
    feedback(`${message} Prześledź to krok po kroku.`, "wrong");
    $("input").value = word;
    resetRun();
    return;
  }
  feedback(`Dobrze! Działa tak samo jak wzorcowa na wszystkich ${count} sprawdzonych słowach.\nWzorcowe rozwiązanie: ${question.answer}`, "right");
  finish();
}

function finish() {
  setChecked(true);
  $("show-solution").disabled = false;
}

$("show-solution").onclick = () => {
  solved = true;
  $("build").hidden = $("show-solution").hidden = true;
  buildForm.open(null);
  if ($("feedback").className !== "right") feedback(`Wzorcowe rozwiązanie: ${card().question.answer}`, "");
  finish();
  resetRun();
};

// --- Krok po kroku ---

function showPanel(panel) {
  $("steps").hidden = panel !== "steps";
  $("hint").hidden = panel !== "hint";
  $("empty").hidden = panel !== null;
  $("show-steps").setAttribute("aria-pressed", panel === "steps");
  $("show-hint").setAttribute("aria-pressed", panel === "hint");
}

$("show-steps").onclick = () => {
  showPanel("steps");
  drawRun();
};
$("show-hint").onclick = () => {
  showPanel("hint");
  drawRun();
};

function resetRun() {
  if (!card().machine) return;
  history = [{ config: start(shownMachine(), $("input").value) }];
  drawRun();
}

$("input").oninput = resetRun;

function take(transition) {
  history.push({ config: step(shownMachine(), history.at(-1).config, transition), transition });
  drawRun();
}

$("back").onclick = () => {
  history.pop();
  drawRun();
};

function drawRun(keepView = false) {
  const machine = shownMachine();
  if (!machine) return;
  const { config } = history.at(-1);
  const running = !$("steps").hidden;
  const available = options(machine, config);

  $("tape").hidden = !running;
  if (!running) {
    if (isBuilding()) buildForm.redraw(keepView);
    else drawGraph($("graph"), machine);
    return;
  }
  drawGraph($("graph"), machine, { current: config.state, active: available, onPick: take, keepView });

  drawTape(machine, config);
  $("history").replaceChildren(
    ...history.slice(1).map(({ transition: t }) => {
      const item = document.createElement("li");
      item.textContent = `${t.from} → ${t.to}   ${label(t)}`;
      return item;
    }),
  );
  $("output").textContent = output(machine, config);
  $("status").textContent = describe(machine, config);
  $("status").className = status(machine, config);
  $("back").disabled = history.length === 1;
  $("choices").replaceChildren(
    ...available.map((t, i) => {
      const button = document.createElement("button");
      button.className = "primary";
      button.textContent = available.length === 1 ? "Dalej" : `${i + 1}. ${label(t)} → ${t.to}`;
      button.onclick = () => take(t);
      return button;
    }),
  );
  // Dopiero teraz, bo liczba guzików zmienia wysokość historii.
  $("history").scrollTop = $("history").scrollHeight;
}

function describe(machine, config) {
  const steps = `Krok ${history.length - 1}, stan ${config.state}.`;
  const result = status(machine, config);
  if (result === "accept") return `${steps} Maszyna akceptuje słowo.`;
  if (result === "running") return steps;
  return isDeterministic(machine)
    ? `${steps} Brak przejścia, słowo odrzucone.`
    : `${steps} Ta ścieżka nie akceptuje. Cofnij się i sprawdź inną.`;
}

function drawTape(machine, config) {
  const used = [config.head, ...Object.keys(config.tape).map(Number)];
  const first = Math.min(...used) - 2;
  const last = Math.max(...used) + 2;
  const cells = [];
  for (let i = first; i <= last; i++) {
    const cell = document.createElement("span");
    cell.textContent = config.tape[i] ?? machine.blank;
    if (!(i in config.tape)) cell.className = "blank";
    if (i === config.head) cell.classList.add("head");
    cells.push(cell);
  }
  $("tape").replaceChildren(...cells);
  const head = $("tape").querySelector(".head");
  $("tape").scrollLeft = head.offsetLeft - $("tape").clientWidth / 2;
}

// Klawisze 1-9 wybierają przejście, o ile użytkownik nie pisze w polu tekstowym.
document.addEventListener("keydown", (event) => {
  if (event.target.matches("input:not([type=radio]), textarea") || event.ctrlKey || event.altKey || event.metaKey) return;
  if ($("steps").hidden || $("study").hidden || !/^[1-9]$/.test(event.key)) return;
  $("choices").children[event.key - 1]?.click();
});
