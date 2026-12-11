# Warty Metin2

Grafik wart i dostępności drużyny: każdy zaznacza, kiedy może grać, a aplikacja sama układa,
kto prowadzi Yodasza, Stanowskiego, Bieluch i Czamucha, pilnuje limitu 3 urządzeń na konto
i 24-godzinnej blokady po zmianie urządzenia. Zmiany widać u wszystkich na żywo.

## Uruchomienie lokalnie

```
npm install
ACCESS_KEY=haslo npm start
```
Strona: http://localhost:3000

## Railway

1. Wrzuć ten folder do nowego repozytorium na GitHubie.
2. Railway → New Project → Deploy from GitHub repo → wybierz repozytorium.
3. Zapis danych – jedna z opcji:
   - **Postgres (zalecane):** w projekcie „+ New” → Database → PostgreSQL. W usłudze aplikacji,
     w Variables dodaj `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`.
   - **Volume:** w usłudze aplikacji dodaj Volume z punktem montowania `/data` i zmienną `DATA_DIR=/data`.
   Bez żadnej z nich dane znikną przy każdym wdrożeniu.
4. Variables → `ACCESS_KEY` = hasło drużyny (bez niego każdy z linkiem może edytować).
5. Settings → Networking → Generate Domain. Ten adres wysyłasz drużynie.

Zmienne:
| Zmienna | Opis |
|---|---|
| `ACCESS_KEY` | hasło drużyny, pytane raz w przeglądarce |
| `DATABASE_URL` | Postgres; tabela `docs` tworzy się sama |
| `PGSSL=1` | tylko gdy łączysz się z Postgresem przez publiczny adres |
| `DATA_DIR` | katalog na `db.json`, gdy nie ma Postgresa |

Przy pierwszym uruchomieniu na pustej bazie wgrywa się `seed.json` (postacie, gracze i dotychczasowa dostępność).
Stan bazy: `/health`.
