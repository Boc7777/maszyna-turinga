// Rysuje maszynę jako SVG. Położenia węzłów i strzałek pochodzą z machine.nodes i machine.edges.

const RADIUS = 24;

function svg(tag, attributes, parent, text) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const name in attributes) element.setAttribute(name, attributes[name]);
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}

const states = (machine) => [
  ...new Set([machine.start, ...machine.transitions.flatMap((t) => [t.from, t.to]), ...machine.accept]),
];

const label = (t) => `${t.read}|${t.write},${t.move}`;

// shortcut: bez położeń stany stoją w okręgu, zamienić na prawdziwy układ, gdy to będzie nieczytelne.
function positions(machine) {
  const all = states(machine);
  const radius = all.length * 30;
  return Object.fromEntries(
    all.map((state, i) => {
      const angle = (2 * Math.PI * i) / all.length - Math.PI;
      return [state, machine.nodes?.[state] ?? [radius * Math.cos(angle), radius * Math.sin(angle)]];
    }),
  );
}

const towards = ([x1, y1], [x2, y2], distance) => {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  return [x1 + ((x2 - x1) / length) * distance, y1 + ((y2 - y1) / length) * distance];
};

const LOOPS = { top: -90, bottom: 90, left: 180, right: 0 };

function loopShape([x, y], side = "top", lines) {
  const angle = (LOOPS[side] * Math.PI) / 180;
  const at = (turn, distance) => [x + distance * Math.cos(angle + turn), y + distance * Math.sin(angle + turn)];
  const height = (lines * 16) / 2;
  const distance = side === "left" || side === "right" ? RADIUS + 64 : RADIUS + 42 + height;
  return {
    path: `M${at(-0.45, RADIUS)}C${at(-0.6, RADIUS + 46)} ${at(0.6, RADIUS + 46)} ${at(0.45, RADIUS + 2)}`,
    text: at(0, distance),
  };
}

function edgeShape(a, b, bend, offset, lines, endRadius) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const normal = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
  const middle = (k) => [(a[0] + b[0]) / 2 + normal[0] * k, (a[1] + b[1]) / 2 + normal[1] * k];
  const control = middle(bend);
  const [x, y] = middle(bend / 2);
  const gap = (Math.abs(normal[0]) * 30 + Math.abs(normal[1]) * (8 + 8 * lines)) * (bend < 0 ? -1 : 1);
  return {
    path: `M${towards(a, control, RADIUS)}Q${control} ${towards(b, control, endRadius)}`,
    text: offset ? [x + offset[0], y + offset[1]] : [x + normal[0] * gap, y + normal[1] * gap],
  };
}

// current: wyróżniony stan, active: wyróżnione przejścia, pickable: przejścia, które można kliknąć,
// keepView: nie dopasowuj widoku (podczas przeciągania graf uciekałby spod kursora)
function drawGraph(root, machine, { current, active = [], pickable = active, onPick, keepView } = {}) {
  root.replaceChildren();
  const at = positions(machine);

  const groups = new Map();
  for (const t of machine.transitions) {
    const key = JSON.stringify([t.from, t.to]);
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const texts = [];
  for (const group of groups.values()) {
    const { from, to } = group[0];
    const look = machine.edges?.find((e) => e.from === from && e.to === to) ?? {};
    const twoWay = groups.has(JSON.stringify([to, from]));
    const endRadius = RADIUS + (machine.accept.includes(to) ? 6 : 2);
    const { path, text } =
      from === to
        ? loopShape(at[from], look.loop, group.length)
        : edgeShape(at[from], at[to], look.bend ?? (twoWay ? 28 : 0), look.label, group.length, endRadius);

    const usable = group.filter((t) => pickable.includes(t));
    svg("path", { d: path, class: group.some((t) => active.includes(t)) ? "edge active" : "edge" }, root);
    // Jedno przejście można wybrać, klikając strzałkę, a przy kilku trzeba wskazać etykietę.
    if (usable.length === 1) {
      svg("path", { d: path, class: "edge-hit" }, root).onclick = () => onPick(usable[0]);
    }
    texts.push([group, text]);
  }

  const [startX, startY] = at[machine.start];
  svg("path", { d: `M${startX - 52} ${startY - 34}L${startX - 22} ${startY - 14}`, class: "edge" }, root);

  for (const [state, [x, y]] of Object.entries(at)) {
    const node = svg("g", { class: state === current ? "node current" : "node" }, root);
    node.dataset.state = state;
    if (machine.accept.includes(state)) svg("circle", { cx: x, cy: y, r: RADIUS + 4 }, node);
    svg("circle", { cx: x, cy: y, r: RADIUS }, node);
    svg("text", { x, y: y + 5 }, node, state);
  }

  for (const [group, [x, y]] of texts) {
    group.forEach((t, i) => {
      const line = y + 5 + (i - (group.length - 1) / 2) * 16;
      const text = svg("text", { x, y: line, class: active.includes(t) ? "label active" : "label" }, root, label(t));
      if (pickable.includes(t)) {
        text.classList.add("pickable");
        text.onclick = () => onPick(t);
      }
    });
  }

  if (keepView) return;
  const box = root.getBBox();
  root.setAttribute("viewBox", `${box.x - 12} ${box.y - 12} ${box.width + 24} ${box.height + 24}`);
}
