# Inkline

Sketch-first notes, to-dos, reading streaks, and a library.

## Apps

- **Frontend (this repo):** Vite + React
- **API (separate repo):** [`../inkline_api`](../inkline_api)

## Frontend setup

```bash
npm install
cp .env.example .env
# set VITE_API_URL to your API base URL
npm run dev
```

Default Vite port: `5180`.

## Auth

Email + password only.

- **Sign up:** name, email, password
- **Sign in:** email, password
- **Forgot password:** email reset link → set a new password

## API setup

See [`../inkline_api/README.md`](../inkline_api/README.md).

```bash
cd ../inkline_api
bundle install
cp .env.example .env
bin/rails db:prepare
PORT=3001 bin/rails server
```
