# Maszyna Turinga

**Ucz się maszyn Turinga, klikając, a nie rysując na kartce.** Uruchamiasz graf krok po kroku, odpowiadasz na pytania jak na kolokwium i budujesz własne maszyny.

![Nagranie z używania aplikacji](docs/demo.gif)

## Uruchomienie

1. **Code → Download ZIP**, rozpakuj.
2. Otwórz dwuklikiem `index.html`.

To wszystko: bez instalacji, konta i internetu. Na start masz 89 zadań.

## Co potrafi

### Krok po kroku na dowolnym słowie
Widzisz obecny stan, taśmę i historię. Przy niedeterminizmie sam wybierasz drogę i możesz się cofać.

![Maszyna uruchomiona krok po kroku](docs/steps.png)

### Budowanie własnych maszyn
Układasz przejścia, graf rysuje się sam, a program sprawdza maszynę na setkach słów i pokazuje, na którym się myli.

![Zadanie: zbuduj maszynę](docs/build.png)

### Powtórki w Twoim tempie
Oceniasz zadania jako łatwe, średnie albo trudne, a potem filtrujesz i wracasz do tych, które sprawiają kłopot.

![Lista zadań z podglądem](docs/home.png)

## Własne zadania ze zdjęcia

1. **Import → Kopiuj instrukcję dla czatu**.
2. Wklej ją do dowolnego czatu AI razem ze zdjęciem zadania.
3. Odpowiedź wklej w oknie importu. Porównaj graf ze zdjęciem, bo czat może źle odczytać pismo.

Zadania możesz też edytować w aplikacji. Opis pliku: [format JSON](docs/format.md).

> Zadania i oceny są tylko w Twojej przeglądarce. Co jakiś czas zrób **Eksport** z zaznaczonym „Dołącz oceny”.

<details>
<summary><b>Dla programistów</b></summary>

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

</details>

Licencja [MIT](LICENSE)
