# MovieMatch

MovieMatch is a SWE 432 project for browsing 30 movies, keeping a watchlist, and planning a marathon. It uses plain HTML, CSS, and JavaScript with PHP and PostgreSQL.

## Run locally

On Windows, install PHP and extract the [PostgreSQL binaries](https://www.postgresql.org/download/windows/) so `.local/pgsql/bin/postgres.exe` exists in the project folder. From that folder, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-local.ps1
```

Open http://127.0.0.1:8000. The script creates the local database and loads the catalog.

## Deploy on Render

Create a Blueprint from `ediegotorres/SWE432-Project` using the root `render.yaml`. The Docker service sets up the database and loads the catalog on startup.

## How it works

- PHP uses **Jaccard similarity** to compare each unsaved movie's genres with the genres of each saved movie. The average becomes its recommendation score.
- JavaScript uses **0/1 knapsack** to pick the lineup with the highest total recommendation score within the available time.

Try saving Interstellar, checking your recommendations, and planning a marathon. Sign out and back in to confirm your watchlist was saved.

## AI disclosure

OpenAI Codex assisted with the code, seed data, documentation, and testing.
