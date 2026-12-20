# Format JSON

Plik to lista maszyn, każda ze swoimi pytaniami. Przy samych zadaniach opisowych `machine` można pominąć. Każde pytanie jest osobnym zadaniem na liście.

```json
[
  {
    "machine": {
      "blank": "B",
      "start": "q0",
      "accept": ["qk"],
      "transitions": [
        { "from": "q0", "to": "q0", "read": "0", "write": "1", "move": "R" },
        { "from": "q0", "to": "q0", "read": "1", "write": "0", "move": "R" },
        { "from": "q0", "to": "qk", "read": "B", "write": "B", "move": "N" }
      ],
      "nodes": { "q0": [100, 150], "qk": [300, 150] },
      "edges": [{ "from": "q0", "to": "q0", "loop": "bottom" }]
    },
    "questions": [
      {
        "type": "state",
        "title": "Negacja · stan (01)",
        "question": "W jakim stanie będzie maszyna po 3 krokach dla słowa 01?",
        "input": "01",
        "steps": 3,
        "answer": "qk",
        "hint": "Pierwszy ruch to krok 1."
      },
      {
        "type": "language",
        "title": "Negacja · działanie",
        "question": "Co robi ta maszyna?",
        "answer": "Zamienia zera na jedynki i odwrotnie."
      }
    ]
  }
]
```

**Maszyna (`machine`)**

| Pole | Znaczenie |
|---|---|
| `start`, `accept` | stan początkowy i lista stanów końcowych |
| `transitions` | przejścia; `read` i `write` to po jednym znaku, `move` to `L`, `R` albo `N` (stój w miejscu) |
| `blank` | znak pustego pola, domyślnie `B` |
| `nodes` | położenia stanów `[x, y]` w pikselach, `y` rośnie w dół. Opcjonalne, ale bez nich graf ułoży się w okrąg i może być nieczytelny |
| `edges` | opcjonalne poprawki strzałek: `bend` (wygięcie w pikselach), `label` (przesunięcie etykiety `[x, y]` od środka strzałki), `loop` (strona pętli: `top`, `bottom`, `left`, `right`) |

**Pytanie (`questions`)**

| Pole | Znaczenie |
|---|---|
| `type` | `state`, `language`, `complexity`, `deterministic`, `build` (zbuduj maszynę) albo `text` (opis słowny) |
| `title` | skrót widoczny na liście |
| `question`, `answer` | treść i odpowiedź; dla `deterministic` odpowiedź to `TAK` albo `NIE` |
| `hint` | podpowiedź, opcjonalna |
| `input`, `steps` | słowo i liczba kroków, wymagane dla `state` |
| `alphabet` | znaki wejścia, np. `"ab"`, wymagane dla `build`. `machine` jest wtedy rozwiązaniem wzorcowym |
| `check` | co porównać w `build`: `accept` (akceptację, domyślnie), `output` (też zawartość taśmy) albo `tape` (też położenie wyniku i głowicy) |
| `pattern` | opcjonalne wyrażenie regularne opisujące poprawne wejścia w `build`, np. `^[ab]+$` |
| `samples` | opcjonalna lista dodatkowych słów do sprawdzenia w `build` |
| `id` | opcjonalna liczba całkowita; najlepiej ją pominąć, program nada następną wolną |
| `rating` | opcjonalna ocena: `easy`, `medium` albo `hard` |

Import pomija zadania, które już masz. Jeśli `id` jest zajęte przez inne zadanie, program zapyta, czy je zastąpić, dodać jako nowe czy pominąć. Twoich ocen nie nadpisuje.

Zestaw startowy możesz przywrócić w oknie importu przyciskiem **Wstaw zestaw startowy**.
