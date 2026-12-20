// Tabelka przejść i graf na żywo. Używa jej edycja i zadania "zbuduj maszynę".

const isComplete = (t) => t.from && t.to && isSymbol(t.read) && isSymbol(t.write);

// Nowy stan dostaje pierwsze wolne miejsce na siatce.
function placeNewNodes(machine) {
  for (const state of states(machine)) {
    if (machine.nodes[state]) continue;
    const taken = states(machine).flatMap((s) => (machine.nodes[s] ? [machine.nodes[s]] : []));
    const left = Math.min(0, ...taken.map(([x]) => x));
    const top = Math.min(0, ...taken.map(([, y]) => y));
    for (let i = 0; ; i++) {
      const spot = [left + (i % 5) * 150, top + Math.floor(i / 5) * 150];
      if (taken.every(([x, y]) => Math.hypot(x - spot[0], y - spot[1]) >= 110)) {
        machine.nodes[state] = spot;
        break;
      }
    }
  }
}

// draw(maszyna, widok) rysuje graf w elemencie graph, onChange() informuje o zmianie maszyny.
function createMachineForm(root, graph, { draw, onChange }) {
  root.append($("machine-form").content.cloneNode(true));
  const field = (name) => root.querySelector(`[name="${name}"]`);
  const rows = root.querySelector("tbody");
  let machine = null;
  let selected = null; // przejście zaznaczone w tabelce i na grafie

  function open(next) {
    machine = next;
    selected = null;
    if (!machine) return;
    machine.nodes ??= positions(machine);
    field("start").value = machine.start;
    field("accept").value = machine.accept.join(", ");
    field("blank").value = machine.blank;
    drawRows();
    redraw();
  }

  // Maszyna bez niedokończonych wierszy, gotowa do narysowania i uruchomienia.
  const runnable = () => ({ ...machine, transitions: machine.transitions.filter(isComplete) });

  function redraw(keepView = false) {
    [...rows.children].forEach((line, i) => line.classList.toggle("selected", machine.transitions[i] === selected));
    const current = runnable();
    if (!current.start) return;
    placeNewNodes(current);
    draw(current, {
      active: current.transitions.filter((t) => t === selected),
      pickable: current.transitions,
      onPick: (t) => rows.children[machine.transitions.indexOf(t)].querySelector("input").focus(),
      keepView,
    });
  }

  function changed() {
    redraw();
    onChange();
  }

  function drawRows() {
    rows.replaceChildren(...machine.transitions.map(row));
  }

  function row(transition) {
    const input = (key, description, properties) =>
      element("input", { value: transition[key], required: true, autocomplete: "off", spellcheck: false, ariaLabel: description, ...properties });
    // Nazwy stanów dopiero po wyjściu z pola, inaczej wpisywanie "q12" tworzyłoby po drodze stany "q" i "q1".
    const stateField = (key, description) => {
      const node = input(key, description);
      node.onchange = () => (transition[key] = node.value.trim());
      return node;
    };
    const symbolField = (key, description) => {
      const node = input(key, description, { maxLength: 1 });
      node.oninput = () => (transition[key] = node.value);
      return node;
    };
    const move = element("select", { ariaLabel: "Ruch" }, new Option("L", "L"), new Option("R", "R"), new Option("N", "N"));
    move.value = transition.move;
    move.oninput = () => (transition.move = move.value);
    const remove = element("button", { type: "button", ariaLabel: "Usuń przejście" }, "✕");
    remove.onclick = () => {
      machine.transitions = machine.transitions.filter((t) => t !== transition);
      drawRows();
      changed();
    };

    const cells = [stateField("from", "Ze stanu"), symbolField("read", "Czyta"), symbolField("write", "Pisze"), move, stateField("to", "Do stanu"), remove];
    const line = element("tr", {}, ...cells.map((cell) => element("td", {}, cell)));
    line.addEventListener("focusin", () => {
      if (selected === transition) return;
      selected = transition;
      redraw();
    });
    return line;
  }

  root.querySelector(".add-row").onclick = () => {
    const from = machine.transitions.at(-1)?.from ?? machine.start;
    machine.transitions.push({ from, to: from, read: "", write: "", move: "R" });
    drawRows();
    rows.lastElementChild.querySelectorAll("input")[1].focus();
    changed();
  };

  root.addEventListener("input", (event) => {
    if (event.target === field("blank")) machine.blank = event.target.value;
    changed();
  });
  root.addEventListener("change", (event) => {
    const { value } = event.target;
    if (event.target === field("start")) machine.start = value.trim();
    if (event.target === field("accept")) machine.accept = value.split(",").map((s) => s.trim()).filter(Boolean);
    changed();
  });

  graph.addEventListener("pointerdown", (event) => {
    const state = event.target.closest(".node")?.dataset.state;
    if (!machine || !state) return;
    const toGraph = graph.getScreenCTM().inverse();
    const at = ({ clientX, clientY }) => new DOMPoint(clientX, clientY).matrixTransform(toGraph);
    const grab = at(event);
    const [x, y] = machine.nodes[state];
    let moved = false;
    graph.setPointerCapture(event.pointerId);
    graph.onpointermove = (move) => {
      const point = at(move);
      moved = true;
      machine.nodes[state] = [Math.round(x + point.x - grab.x), Math.round(y + point.y - grab.y)];
      redraw(true);
    };
    graph.onlostpointercapture = () => {
      graph.onpointermove = null;
      if (moved) changed();
    };
  });

  return { open, runnable, redraw, machine: () => machine };
}
