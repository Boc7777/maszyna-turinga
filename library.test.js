const test = require("node:test");
const assert = require("node:assert");
const { parseImport, compareMachines, testWords, mergeImport, updateQuestion, removeQuestion, exportJson, allQuestions, EXAMPLE, CHAT_PROMPT } = require("./library.js");
const STARTER = require("./starter.js");

const copy = (change = () => {}) => {
  const entry = structuredClone(EXAMPLE);
  change(entry);
  return entry;
};
const ids = (entries) => allQuestions(entries).map((q) => q.id);
const base = () => mergeImport([], [copy()]).entries; // ID 1-4
const only = (entry, index, changes) => ({ ...entry, questions: [{ ...entry.questions[index], ...changes }] });

test("zestaw startowy i przykład z instrukcji dla czatu są poprawne", () => {
  assert.deepEqual(parseImport(JSON.stringify(STARTER)), STARTER);
  const example = CHAT_PROMPT.slice(CHAT_PROMPT.indexOf("Przykład:") + 9);
  assert.deepEqual(parseImport(example), [EXAMPLE]);
});

test("pojedynczy obiekt i blok ```json z czatu", () => {
  assert.equal(parseImport(JSON.stringify(EXAMPLE)).length, 1);
  assert.equal(parseImport("Proszę:\n```json\n" + JSON.stringify([EXAMPLE]) + "\n```\nGotowe").length, 1);
});

test("błędny import mówi, co poprawić", () => {
  const fails = (change, pattern) => assert.throws(() => parseImport(JSON.stringify(copy(change))), pattern);
  assert.throws(() => parseImport("{"), /JSON/);
  assert.throws(() => parseImport("[]"), /żadnych zadań/);
  assert.throws(() => parseImport("[null]"), /Maszyna 1: to nie jest obiekt/);
  fails((e) => delete e.questions, /questions/);
  fails((e) => (e.machine.transitions[1].move = "P"), /przejście 2/);
  fails((e) => (e.machine.transitions[0].read = "01"), /przejście 1/);
  fails((e) => (e.machine.nodes.q0 = [1]), /nodes/);
  fails((e) => (e.questions[1].type = "inne"), /pytanie 2.*type/);
  fails((e) => (e.questions[1].type = "toString"), /pytanie 2.*type/);
  fails((e) => (e.questions[0].id = "1"), /id/);
  fails((e) => (e.questions[0].answer = "q0"), /wychodzi "qk"/);
  fails((e) => (e.questions[0].steps = 4), /maszyna już stoi/);
  fails((e) => (e.questions[3].answer = "NIE"), /wychodzi "TAK"/);
});

test("brak ID: program nadaje kolejne", () => {
  assert.deepEqual(ids(base()), [1, 2, 3, 4]);
  const report = mergeImport(STARTER, [copy()]);
  assert.equal(report.added, 4);
  assert.equal(new Set(ids(report.entries)).size, ids(STARTER).length + 4);
});

test("to samo zadanie jest pomijane, nawet z innym ID i kolejnością przejść", () => {
  const again = copy((e) => {
    e.machine.transitions.reverse();
    e.questions.forEach((q, i) => (q.id = 50 + i));
  });
  const { added, skipped, entries } = mergeImport(base(), [again]);
  assert.deepEqual([added, skipped, entries.length], [0, 4, 1]);
});

test("nowe pytanie do znanej maszyny korzysta z tego samego grafu", () => {
  const { entries } = mergeImport(base(), [only(copy(), 1, { question: "Jaki język akceptuje?" })]);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].questions.length, 5);
});

test("zajęte ID z inną treścią: pomiń, zastąp albo dodaj jako nowe", () => {
  const changed = [only(copy(), 1, { id: 2, answer: "Neguje bity." })];
  const answer = (entries, id) => allQuestions(entries).find((q) => q.id === id).answer;

  const skip = mergeImport(base(), changed);
  assert.deepEqual([skip.conflicts, skip.skipped, answer(skip.entries, 2)], [1, 1, EXAMPLE.questions[1].answer]);
  const replace = mergeImport(base(), changed, "replace");
  assert.deepEqual([replace.replaced, replace.added, ids(replace.entries).length, answer(replace.entries, 2)], [1, 0, 4, "Neguje bity."]);
  const asNew = mergeImport(base(), changed, "new");
  assert.deepEqual([asNew.added, ids(asNew.entries).length, answer(asNew.entries, 5)], [1, 5, "Neguje bity."]);
});

test("zastąpienie z innym grafem nie rusza pozostałych pytań starej maszyny", () => {
  const other = only(copy((e) => (e.machine.transitions[0].write = "0")), 1, { id: 2 });
  const { entries } = mergeImport(base(), [other], "replace");
  assert.deepEqual(entries.map((e) => ids([e])), [[1, 3, 4], [2]]);
});

test("powtórzone ID wewnątrz pliku niczego nie kasuje", () => {
  const file = [copy((e) => e.questions.forEach((q) => (q.id = 1)))];
  for (const choice of ["skip", "replace", "new"]) {
    const { entries, conflicts } = mergeImport([], file, choice);
    assert.equal(conflicts, 0);
    assert.equal(new Set(ids(entries)).size, 4);
  }
});

test("import nie zmienia dotychczasowej listy", () => {
  const before = base();
  const snapshot = structuredClone(before);
  mergeImport(before, [only(copy(), 1, { id: 2, answer: "x" })], "replace");
  assert.deepEqual(before, snapshot);
});

test("eksport: tylko wybrane, oceny na życzenie, można wczytać z powrotem", () => {
  const plain = JSON.parse(exportJson(STARTER, [1, 2, 6]));
  assert.deepEqual(ids(plain), [1, 2, 6]);
  assert.ok(allQuestions(plain).every((q) => !("rating" in q)));

  const rated = parseImport(exportJson(STARTER, [1, 2], { 1: "hard", 3: "easy" }));
  const { ratings, entries } = mergeImport([], rated);
  assert.deepEqual(ratings, { 1: "hard" });
  assert.ok(allQuestions(entries).every((q) => !("rating" in q)));
  assert.deepEqual(mergeImport(STARTER, rated).ratings, { 1: "hard" }); // ocena trafia też do zadania, które już jest
});

test("usunięcie ostatniego pytania usuwa maszynę", () => {
  assert.equal([1, 2, 3].reduce(removeQuestion, base()).length, 1);
  assert.equal([1, 2, 3, 4].reduce(removeQuestion, base()).length, 0);
});

test("edycja grafu poprawia policzalne odpowiedzi w pozostałych pytaniach", () => {
  const entries = [...base(), ...STARTER.slice(1, 2).map((e) => ({ ...e, questions: [{ ...e.questions[0], id: 9 }] }))];
  const [{ machine, questions }] = structuredClone(entries);
  machine.transitions.push({ from: "q0", to: "q0", read: "B", write: "B", move: "N" }); // teraz niedeterministyczna
  const edited = { ...questions[1], answer: "Nowa odpowiedź" };

  const result = updateQuestion(entries, machine, edited);
  const [changed, untouched] = result.entries;
  assert.deepEqual(changed.questions.map((q) => q.answer), ["qk", "Nowa odpowiedź", "Θ(n)", "NIE"]);
  assert.deepEqual(result.corrected, ["Negacja bitów · determinizm"]);
  assert.deepEqual(result.broken, ["Negacja bitów · stan (01)"]); // krok 3 ma już dwie możliwości
  assert.equal(changed.machine, machine);
  assert.deepEqual(untouched, entries[1]);
  assert.deepEqual(entries[0], base()[0]);
});

test("przykład z docs/format.md da się zaimportować", () => {
  const text = require("node:fs").readFileSync(`${__dirname}/docs/format.md`, "utf8");
  assert.equal(allQuestions(parseImport(text)).length, 2);
});

test("zbuduj maszynę: inna, ale równoważna przechodzi, błędna dostaje słowo, na którym się myli", () => {
  const find = (id) => structuredClone(STARTER.find((e) => e.machine?.id === id));
  const { machine, questions } = find(21);
  const question = questions[0];
  assert.deepEqual(compareMachines(machine, machine, question), { count: testWords(question).length });

  const renamed = JSON.parse(JSON.stringify(machine).replaceAll('"qa"', '"inny"'));
  assert.ok(compareMachines(machine, renamed, question).count);

  const change = (edit) => {
    const own = structuredClone(machine);
    edit(own);
    return compareMachines(machine, own, question).message;
  };
  const move = (own, from, read, changes) => Object.assign(own.transitions.find((t) => t.from === from && t.read === read), changes);
  assert.match(change((own) => move(own, "pa", "b", { write: "b" })), /słowa ab output to "ab", a powinien być "aa"/);
  assert.match(change((own) => move(own, "qp", "B", { move: "N" })), /głowica kończy w złym miejscu/);
  assert.match(change((own) => (own.accept = [])), /powinna zaakceptować, a nie akceptuje/);
  assert.match(change((own) => move(own, "qa", "B", { to: "qa", write: "a", move: "R" })), /nie zatrzymała się/);

  const shift = find(22);
  const inPlace = { ...machine, transitions: machine.transitions.map((t) => (t.from[0] === "p" ? { ...t, write: t.read } : t)) };
  assert.match(compareMachines(shift.machine, inPlace, shift.questions[0]).message, /w złym miejscu taśmy/);
});

test("słowa testowe: pasują do wzorca i zawierają próbki", () => {
  const list = testWords({ alphabet: "ab", pattern: "^a", samples: ["bbbb"] });
  assert.ok(list.includes("bbbb") && list.filter((w) => w !== "bbbb").every((w) => w.startsWith("a")));
  assert.equal(new Set(list).size, list.length);
});

test("import zadań do zbudowania i opisowych", () => {
  const text = { type: "text", title: "Opis", question: "Opisz.", answer: "Tak." };
  assert.equal(parseImport(JSON.stringify({ questions: [text] })).length, 1);
  const { entries } = mergeImport(base(), [{ questions: [text] }]);
  assert.equal(entries.length, 2);
  assert.equal(mergeImport(entries, [{ questions: [text] }]).skipped, 1);
  assert.throws(() => parseImport(JSON.stringify({ questions: [{ ...text, type: "language" }] })), /machine/);

  const build = (changes) => JSON.stringify(only(copy(), 1, { type: "build", alphabet: "01", ...changes }));
  assert.equal(parseImport(build({ check: "output", pattern: "^[01]+$" })).length, 1);
  assert.throws(() => parseImport(build({ alphabet: undefined })), /alphabet/);
  assert.throws(() => parseImport(build({ check: "inne" })), /check/);
  assert.throws(() => parseImport(build({ pattern: "(" })), /pattern/);
});
