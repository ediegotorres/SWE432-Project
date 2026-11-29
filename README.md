# MovieMatch

MovieMatch is a SWE 432 project built with HTML, CSS, JavaScript modules, PHP, and PostgreSQL. Browse 30 seeded movies by title and genre, create an account, and save or remove movies from your watchlist. Adding movies to your watchlist supplies the preferences used by the recommendation engine and marathon planner.

## Run locally

On Windows, with PHP and the [PostgreSQL Windows binaries](https://www.postgresql.org/download/windows/), extract the ZIP so `.local/pgsql/bin/postgres.exe` exists inside `Project`. Then run from `Project`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-local.ps1
```

The launcher initializes a local password-protected database on port 55432 and serves the app at http://127.0.0.1:8000. Local database files stay in the ignored `.local` directory.

### Use an existing database

Install PHP with `pdo_pgsql` enabled and start a PostgreSQL server with an empty database. Run these commands from the `Project` directory. Replace the example database connection string with your own.

```powershell
$env:DATABASE_URL = 'postgresql://postgres:your_password@localhost:5432/moviematch'
psql "$env:DATABASE_URL" -1 -v ON_ERROR_STOP=1 -f schema.sql -f seed.sql
php -S 127.0.0.1:8000 -t public
```

Open http://127.0.0.1:8000. The schema and seed can run again without duplicating the catalog or resetting user data.

On Windows, if the PostgreSQL driver DLL is present but disabled in your PHP configuration, use this command in place of the server command above.

```powershell
$phpExtensions = Join-Path (Split-Path (Get-Command php).Source) ext
php -d "extension_dir=$phpExtensions" -d extension=pdo_pgsql -S 127.0.0.1:8000 -t public
```

## Deploy to Render

1. In Render, create a Blueprint from the `ediegotorres/SWE432-Project` GitHub repository. Use the default `render.yaml` path at the repository root.
2. Apply the Blueprint. It supplies the database connection URL to the Docker web service. The startup script applies the schema and seed in one transaction before Apache starts.
3. Open the service URL and follow the smoke test below.

See the [Blueprint reference](https://render.com/docs/blueprint-spec).

## Algorithms

**Recommendations in PHP.** Jaccard similarity divides the number of shared genres by the total number of distinct genres across two movies. Action/Sci-Fi and Action/Sci-Fi/Thriller score 2/3. The app averages this calculation across every saved movie, excludes saved movies from the candidates, and sorts by descending score. It displays the five highest positive matches and passes all positive matches to the planner.

**Marathon planning in JavaScript.** The 0/1 knapsack algorithm compares skipping each movie against taking it once at each possible time budget. It backtracks through the dynamic programming table to recover the best lineup. The runtime and space costs are both O(n × t) for n candidates and a budget of t minutes.

## Data and request flow

- `users`, `movies`, and `genres` store accounts and catalog data. `favorites` and `movie_genres` implement the two many-to-many relationships with foreign keys and composite primary keys.
- `public/app.mjs` uses one async fetch client for the JSON API. Catalog filtering and pagination happen in PostgreSQL through `src/MovieRepository.php`.
- `public/api.php` checks the session and CSRF token before mutations. `src/account.php` hashes passwords and rotates the session ID after authentication. Database input is bound through PDO, and movie and account text is added to the DOM through text properties.

## Smoke test

- In Browse, advance a page. Search for “inter” and filter by Sci-Fi. Confirm Interstellar appears.
- Register an account, save Interstellar, and open Watchlist. Confirm it appears and is excluded from recommendations.
- With only Interstellar saved, verify that Arrival shows a 67% match. Plan an eight-hour marathon and check that its listed runtimes sum to the displayed total and stay within 480 minutes.
- Sign out, sign back in, confirm Interstellar persists, then remove it and verify the recommendations clear.

## AI-use disclosure

OpenAI Codex assisted with project implementation, seed data, documentation, and verification commands. The project concept and technology choices were based on the provided planning notes.
