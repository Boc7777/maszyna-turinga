// Uruchom: node --test
const test = require("node:test");
const assert = require("node:assert");
const { start, options, step, status, output, isDeterministic, run } = require("./engine.js");
const STARTER = require("./starter.js");

const MACHINES = STARTER.flatMap((entry) => entry.machine ?? []);
const machine = (id) => MACHINES.find((m) => m.id === id);
const count = (word, symbol) => word.split(symbol).length - 1;

function words(alphabet, maxLength) {
  let layer = [""];
  const all = [""];
  for (let i = 0; i < maxLength; i++) {
    layer = layer.flatMap((w) => [...alphabet].map((s) => w + s));
    all.push(...layer);
  }
  return all;
}

function checkLanguage(id, inputs, belongs) {
  for (const w of inputs) {
    assert.equal(run(machine(id), w).result, belongs(w) ? "accept" : "reject", `maszyna ${id}, słowo "${w}"`);
  }
}

function checkOutput(id, inputs, expected) {
  for (const w of inputs) {
    const { result, config } = run(machine(id), w);
    assert.equal(result, "accept", `maszyna ${id}, słowo "${w}"`);
    assert.equal(output(machine(id), config), expected(w), `maszyna ${id}, słowo "${w}"`);
  }
}

const evenPalindrome = (w) => w.length % 2 === 0 && w === [...w].reverse().join("");
const nonEmpty = (inputs) => inputs.filter(Boolean);

test("1: b zawiera n jedynek pod rząd", () => {
  const inputs = [0, 1, 2, 3].flatMap((n) => words("01", 6).map((b) => "1".repeat(n) + "X" + b));
  checkLanguage(1, inputs, (w) => w.split("X")[1].includes(w.split("X")[0]));
});

test("2: palindromy od końców", () => checkLanguage(2, words("01", 8), evenPalindrome));

test("3: liczba + 1, głowica na początku", () => {
  const inputs = nonEmpty(words("01", 8));
  checkOutput(3, inputs, (w) => (parseInt(w, 2) + 1).toString(2).padStart(w.length, "0"));
  for (const w of inputs) {
    const { config } = run(machine(3), w);
    assert.equal(config.head, Math.min(...Object.keys(config.tape).map(Number)), w);
  }
});

test("4: liczba mod 8, także krótsza niż 3 znaki", () => {
  checkOutput(4, nonEmpty(words("01", 8)), (w) => w.slice(-3));
});

test("5: pierwszy blok jedynek powtarza się", () => {
  checkLanguage(5, words("1#", 9), (w) => {
    const blocks = w.split("#");
    return blocks[0] !== "" && blocks.slice(1, -1).includes(blocks[0]);
  });
});

test("6: palindromy od środka, bez słowa pustego", () => {
  checkLanguage(6, words("01", 8), (w) => w !== "" && evenPalindrome(w));
});

test("7: 2110 na 0000", () => checkOutput(7, words("012", 6), (w) => w.replaceAll("2110", "0000")));

test("8: długości bloków jedynek", () => {
  for (const w of words("01", 9)) {
    const { result, config } = run(machine(8), w);
    assert.equal(result, "accept", w);
    const expected = w.replace(/0+/g, "0").replace(/1+/g, (ones) => Math.min(ones.length, 4));
    assert.equal(output(machine(8), config).replaceAll("B", ""), expected, w);
  }
});

test("9: tyle samo zer co jedynek", () => {
  checkLanguage(9, words("01", 9), (w) => w !== "" && count(w, "0") === count(w, "1"));
});

test("10: a^2n b^n", () => {
  checkLanguage(10, words("ab", 9), (w) => /^a+b+$/.test(w) && count(w, "a") === 2 * count(w, "b"));
});

test("11: a*(bb)+", () => checkLanguage(11, words("ab", 8), (w) => /^a*(bb)+$/.test(w)));

test("12, 13: a^n b^n", () => {
  for (const id of [12, 13]) checkLanguage(id, words("ab", 8), (w) => /^a*b*$/.test(w) && count(w, "a") === count(w, "b"));
});

test("14: w każdym początku słowa co najmniej tyle b, co a", () => {
  const prefixes = (w) => [...w].map((_, i) => w.slice(0, i + 1));
  checkLanguage(14, words("ab", 8), (w) => prefixes(w).every((p) => count(p, "b") >= count(p, "a")));
});

test("15: liczba zer to potęga dwójki", () => checkLanguage(15, words("0", 33), (w) => [1, 2, 4, 8, 16, 32].includes(w.length)));

test("16: odliczanie zostawia same jedynki", () => checkOutput(16, words("01", 7), (w) => "1".repeat(w.length)));

test("17: w#w", () => {
  checkLanguage(17, [...words("01#", 6), "0110#0110", "0110#0111"], (w) => {
    const [left, right, ...rest] = w.split("#");
    return left === right && !rest.length;
  });
});

test("18: trzeci znak od końca to 1", () => checkLanguage(18, words("01", 8), (w) => w.at(-3) === "1"));

test("19: liczba przeciwna w U2", () => {
  const negate = (w) => ((2 ** w.length - parseInt(w, 2)) % 2 ** w.length).toString(2).padStart(w.length, "0");
  checkOutput(19, nonEmpty(words("01", 8)), negate);
});

test("20: sortowanie bitów", () => checkOutput(20, words("01", 8), (w) => [...w].sort().join("")));

test("wzorcowe rozwiązania zadań do zbudowania", () => {
  checkOutput(21, nonEmpty(words("ab", 7)), (w) => w.slice(0, -1) + w[0]);
  checkOutput(22, nonEmpty(words("ab", 7)), (w) => w);
  assert.equal(run(machine(22), "ab").config.head, 1);
  const abc = (w) => w !== "" && w === "a".repeat(w.length / 3) + "b".repeat(w.length / 3) + "c".repeat(w.length / 3);
  checkLanguage(23, words("abc", 6), (w) => w.length % 3 === 0 && abc(w));
  const pairs = words("01#", 7).filter((w) => /^[01]+#[01]+$/.test(w)).concat("0011#0110", "0011#0101");
  checkLanguage(24, pairs, (w) => w.split("#")[1].includes(w.split("#")[0]));
  checkLanguage(25, pairs, (w) => {
    const [a, b] = w.split("#");
    return a.length === b.length && (b + b).includes(a);
  });
});

test("krok po kroku: stan i taśma po 5 krokach, bez zmiany poprzednich", () => {
  const m = machine(2);
  const history = [start(m, "10101")];
  for (let i = 0; i < 5; i++) history.push(step(m, history[i], options(m, history[i])[0]));
  assert.equal(history[5].state, "q4");
  assert.equal(output(m, history[5]), "X0101");
  assert.deepEqual(history[0], start(m, "10101"));
});

test("niedeterminizm: wybór przejścia, jedna ścieżka utyka, druga akceptuje", () => {
  const m = machine(6);
  const walk = (choices) =>
    choices.reduce((c, to) => step(m, c, options(m, c).find((t) => t.to === to)), start(m, "00"));
  assert.deepEqual(options(m, start(m, "00")).map((t) => t.to), ["q1", "q2"]);
  assert.equal(status(m, walk(["q1"])), "running");
  assert.equal(status(m, walk(["q1", "q1"])), "stuck");
  assert.equal(status(m, walk(["q1", "q2", "q3", "q3", "q7", "q7", "q7", "q6"])), "accept");
});

test("taśma jest nieskończona w lewo, a pusty znak w środku widać w wyniku", () => {
  const { config } = run(machine(3), "11");
  assert.equal(output(machine(3), config), "100");
  assert.equal(config.head, -1);
  assert.equal(output(machine(8), run(machine(8), "1101").config), "2B01");
});

test("determinizm", () => {
  assert.deepEqual(MACHINES.filter((m) => !isDeterministic(m)).map((m) => m.id), [1, 5, 6, 18, 24, 25]);
});

test("maszyna, która się nie zatrzymuje", () => {
  const t = (read, write, move) => ({ from: "q0", to: "q0", read, write, move });
  const base = { blank: "B", start: "q0", accept: [] };
  assert.equal(run({ ...base, transitions: [t("B", "B", "N")] }, "").result, "reject"); // kręci się w miejscu
  assert.equal(run({ ...base, transitions: [t("B", "1", "R")] }, "", 100).result, "limit"); // ucieka w prawo
});

test("odpowiedzi w zestawie startowym zgadzają się z maszynami", () => {
  for (const { machine: m, questions } of STARTER) {
    for (const q of questions) {
      if (q.type === "deterministic") assert.equal(q.answer, isDeterministic(m) ? "TAK" : "NIE", q.title);
      if (q.type !== "state") continue;
      let config = start(m, q.input);
      for (let i = 0; i < q.steps; i++) {
        const available = options(m, config);
        assert.equal(available.length, 1, `${q.title}: krok ${i + 1} musi być jednoznaczny`);
        config = step(m, config, available[0]);
      }
      assert.equal(q.answer, config.state, q.title);
    }
  }
  const ids = STARTER.flatMap((entry) => entry.questions.map((q) => q.id));
  assert.equal(new Set(ids).size, ids.length);
});
