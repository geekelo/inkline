# Inkline

Sketch-first notes, to-dos, and reading streaks.

## Apps

- **Frontend (this repo):** Vite + React
- **API (separate repo):** [`../inkline_api`](../inkline_api)

## Frontend setup

```bash
npm install
cp .env.example .env
# set VITE_API_URL and VITE_GOOGLE_CLIENT_ID
npm run dev
```

Default Vite port: `5180`.

## API setup

See [`../inkline_api/README.md`](../inkline_api/README.md).

```bash
cd ../inkline_api
bundle install
cp .env.example .env
bin/rails db:prepare
PORT=3001 bin/rails server
```

## Google Sign-In

1. Create a Google OAuth **Web** client ID
2. Authorized JavaScript origins: `http://localhost:5180`
3. Put the same client ID in:
   - `inkline/.env` → `VITE_GOOGLE_CLIENT_ID`
   - `inkline_api/.env` → `GOOGLE_CLIENT_ID`
