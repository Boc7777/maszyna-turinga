// Silnik maszyny Turinga. Nic nie wie o interfejsie.
// Konfiguracja to { state, head, tape }, gdzie tape to { pozycja: znak } bez pustych pól.
// Każdy krok zwraca nową konfigurację, więc cofanie to powrót do poprzedniej.

const MOVES = { L: -1, R: 1, N: 0 };

function start(machine, input) {
  const tape = {};
  [...input].forEach((symbol, i) => {
    if (symbol !== machine.blank) tape[i] = symbol;
  });
  return { state: machine.start, head: 0, tape };
}

// Przejścia możliwe w tej chwili. Więcej niż jedno oznacza wybór użytkownika.
function options(machine, config) {
  if (machine.accept.includes(config.state)) return [];
  const symbol = config.tape[config.head] ?? machine.blank;
  return machine.transitions.filter((t) => t.from === config.state && t.read === symbol);
}

function step(machine, config, transition) {
  const tape = { ...config.tape };
  if (transition.write === machine.blank) delete tape[config.head];
  else tape[config.head] = transition.write;
  return { state: transition.to, head: config.head + MOVES[transition.move], tape };
}

// "stuck" dotyczy tylko tej ścieżki: w maszynie niedeterministycznej inna może akceptować.
function status(machine, config) {
  if (machine.accept.includes(config.state)) return "accept";
  return options(machine, config).length ? "running" : "stuck";
}

// Taśma od pierwszego do ostatniego niepustego pola.
function output(machine, config) {
  const used = Object.keys(config.tape).map(Number);
  if (!used.length) return "";
  const first = Math.min(...used);
  const length = Math.max(...used) - first + 1;
  return Array.from({ length }, (_, i) => config.tape[first + i] ?? machine.blank).join("");
}

function isDeterministic(machine) {
  const keys = machine.transitions.map((t) => JSON.stringify([t.from, t.read]));
  return new Set(keys).size === keys.length;
}

// Sprawdza wszystkie ścieżki naraz. Limit jest potrzebny, bo maszyna może się nigdy nie zatrzymać.
function run(machine, input, limit = 10000) {
  const queue = [start(machine, input)];
  const seen = new Set();
  for (const config of queue) {
    if (status(machine, config) === "accept") return { result: "accept", config };
    const key = JSON.stringify(config);
    if (seen.has(key)) continue;
    if (seen.size === limit) return { result: "limit" };
    seen.add(key);
    for (const t of options(machine, config)) queue.push(step(machine, config, t));
  }
  return { result: "reject" };
}

if (typeof module !== "undefined") {
  module.exports = { start, options, step, status, output, isDeterministic, run };
}
