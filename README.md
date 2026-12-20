# Maszyna Turinga

Aplikacja do nauki maszyn Turinga. Pokazuje graf maszyny, pozwala uruchomić ją krok po kroku na dowolnym słowie i zadaje pytania jak na kolokwium. Działa w przeglądarce, bez internetu, konta i instalacji.

## Uruchomienie

1. Pobierz repozytorium: **Code → Download ZIP** i rozpakuj.
2. Otwórz dwuklikiem `index.html`.

Na start dostajesz 89 zadań: 20 maszyn do analizy, 7 maszyn do zbudowania i 4 zadania opisowe.

## Co można robić

- **Uczyć się.** Zaznacz zadania, kliknij „Zacznij naukę”, odpowiedz i oceń, jak poszło: łatwe, średnie albo trudne. Trudne wraca raz na końcu sesji.
- **Uruchamiać maszynę krok po kroku.** Widać obecny stan, taśmę, historię i output. Gdy możliwych jest kilka przejść, wybierasz guzikiem, kliknięciem w graf albo klawiszem 1–9. Można się cofać.
- **Budować maszyny.** Dostajesz polecenie, układasz przejścia w tabelce, a program porównuje Twoją maszynę z wzorcową na wszystkich krótkich słowach. Gdy coś się nie zgadza, podaje słowo, na którym można to prześledzić.
- **Filtrować** zadania po ocenie i kategorii.
- **Dodawać i edytować** zadania: tabelka przejść i graf na żywo, stany przesuwa się myszką.
- **Importować i eksportować** zadania jako JSON.

Kategorie: stan po n krokach, język lub działanie, złożoność czasowa, determinizm, zbuduj maszynę i opis słowny (np. maszyny dwutaśmowe, których program nie uruchamia). Język i opis oceniasz sam, porównując swoją odpowiedź z wzorcową, resztę sprawdza program.

> Zadania i oceny są zapisane tylko w Twojej przeglądarce. Wyczyszczenie jej danych je skasuje, więc co jakiś czas zrób eksport z zaznaczonym „Dołącz oceny”.

## Własne zadania z pomocą czatu

1. Kliknij **Import → Kopiuj instrukcję dla czatu**.
2. Wklej ją do dowolnego czatu AI razem ze zdjęciem lub opisem maszyny.
3. Odpowiedź czatu wklej w oknie importu i kliknij **Importuj**.

Program sprawdza plik i sam przelicza odpowiedzi o stan i determinizm. Jeśli coś się nie zgadza, wypisze co, a ten komunikat możesz wkleić z powrotem do czatu. Języka, złożoności i tego, czy czat dobrze odczytał zdjęcie, program nie sprawdzi: porównaj graf z oryginałem.

## Format JSON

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

## Dla programistów

Zwykły HTML, CSS i JavaScript, bez zależności i budowania.

| Plik | Za co odpowiada |
|---|---|
| `engine.js` | silnik maszyny Turinga |
| `library.js` | sprawdzanie importu, łączenie zadań, eksport, instrukcja dla czatu |
| `graph.js` | rysowanie grafu w SVG |
| `machine-form.js` | tabelka przejść z grafem na żywo, wspólna dla nauki i edycji |
| `home.js`, `study.js`, `editor.js` | strona główna, nauka i edycja |
| `starter.js` | zestaw startowy |

Testy silnika, importu i zestawu startowego wymagają Node.js:

```
node --test
```

## Licencja

[MIT](LICENSE)
