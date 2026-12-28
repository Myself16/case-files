# Case Files

A full-stack neo-noir murder mystery detective game built with **React + Vite**, **Node.js + Express 5**, and **PostgreSQL**.

## Case #001: The Last Performance

Nikhil, the college fest's independent accounts coordinator, died backstage before the final performance after flagging discrepancies in ticket revenue. Search four locations, cross-reference suspect alibis against linked evidence, interrogate suspects, flag leads, take notes, and submit your accusation before running out of attempts.

## Demo Video

[![Watch the Case Files Demo](docs/screenshots/landing.jpg)](https://drive.google.com/file/d/1MezY2l6oNGhTmdKES65DMYMxoXkq_xnQ/view?usp=drivesdk)

[Watch full walkthrough video (`case-files project video.mp4`)](https://drive.google.com/file/d/1MezY2l6oNGhTmdKES65DMYMxoXkq_xnQ/view?usp=drivesdk)

## Screenshots

| Landing Page | Suspect Files | Suspect Dossier |
| :---: | :---: | :---: |
| ![Case Files Landing Page](docs/screenshots/landing.jpg) | ![Case Files Suspect Files](docs/screenshots/suspects.jpg) | ![Case Files Suspect Dossier](docs/screenshots/dossier.png) |

## Features

- **Location Investigation** — Explore the Green room, Backstage, Ticket counter, and Food stalls with animated SVG detective objects and scan feedback.
- **Evidence Cross-Referencing** — Suspect dossiers display *only* discovered clues linked to that suspect, grouped into `Challenges Alibi`, `Supports Alibi`, and `Contextual Evidence` with explanations and contradiction counts.
- **Server-Authoritative Interrogation** — Dialogue reacts to clues discovered in PostgreSQL; confronting a suspect unlocks only once contradicting evidence has been collected.
- **PostgreSQL Session Persistence** — Each player gets an isolated UUID session (`game_sessions`, `session_rooms`, `session_clues`, `session_suspect_state`, `session_interrogations`). Progress survives page refreshes and server restarts.
- **Transactional Accusation Safety** — Accusations run inside a PostgreSQL transaction with `SELECT ... FOR UPDATE` row locking to prevent race conditions on remaining attempts.
- **Noir UI & Procedural Audio** — Illustrated SVG suspect portraits (with automatic PNG drop-in support via `client/src/assets/portraits/*.png`), animated hero scene, red-thread effects, `CASE SOLVED` stamp, and a native Web Audio API sound engine with mute toggle.
- **Automated Integration Tests** — Built-in `node:test` suite covering validation, idempotency, partial upserts, interrogation guards, concurrency safety, and session isolation.

## Tech Stack

- **Frontend:** React 19, Vite 8, CSS, Web Audio API
- **Backend:** Node.js, Express 5, CommonJS, `dotenv`, `cors`
- **Database:** PostgreSQL (`pg`)
- **Testing:** Node built-in `node:test` + `node:assert/strict`

## Project Structure

```text
case-files/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── components/     # SuspectPortrait, CaseIcons
│       ├── utils/          # Procedural Web Audio sound engine
│       ├── App.jsx
│       └── App.css
└── server/                 # Express + PostgreSQL backend
    ├── db.js               # Shared PostgreSQL Pool + dotenv setup
    ├── app.js              # Express app & REST routes (testable export)
    ├── index.js            # HTTP server entrypoint
    ├── dialogue.js         # Server-authoritative interrogation dialogue
    ├── setup.js            # Idempotent schema + seed script
    └── tests/api.test.js   # Integration test suite
```

## Local Setup

### 1. Configure Environment Variables

Copy `server/.env.example` to `server/.env` and set your PostgreSQL password:

```powershell
Copy-Item server\.env.example server\.env
```

### 2. Install Dependencies

```powershell
cd server
npm install

cd ..\client
npm install
```

### 3. Initialize PostgreSQL Database

```powershell
cd ..\server
node setup.js
```

### 4. Run Backend & Frontend

**Terminal 1 — Backend (`http://localhost:5000`):**
```powershell
cd server
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```powershell
cd client
npm run dev
```

### 5. Run Tests & Checks

```powershell
# Backend integration tests
cd server
npm test

# Frontend lint & production build
cd ..\client
npm run lint
npm run build
```

## Key API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/suspects` | List all suspects |
| `GET` | `/suspects/:id/evidence` | Evidence linked to a suspect |
| `GET` | `/suspects/:id/contradictions` | Alibi contradictions (`challenges_alibi`) |
| `GET` | `/rooms/:room/clues` | Clues in a specific location |
| `POST` | `/sessions` | Create an isolated player session |
| `GET` | `/sessions/:sessionId` | Hydrate session progress |
| `POST` | `/sessions/:sessionId/rooms/:room/search` | Search room and persist discovered clues |
| `PUT` | `/sessions/:sessionId/suspects/:suspectId/state` | Partial upsert for flags and notes |
| `POST` | `/sessions/:sessionId/suspects/:suspectId/interrogate` | Ask/record an interrogation question |
| `POST` | `/sessions/:sessionId/accuse` | Submit transactional accusation |
| `POST` | `/sessions/:sessionId/reset` | Reset session progress |
