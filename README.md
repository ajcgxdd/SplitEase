# SplitEase

**A MERN app for splitting shared expenses in a group, and settling up with the fewest possible payments.**

Flatmates splitting rent and bills, friends on a trip, colleagues sharing a lunch order: everyone pays for something, nobody remembers who owes whom, and settling up turns into a chain of "I pay you, you pay her". SplitEase records every shared expense, keeps a live balance for each person, and tells the group exactly who should pay whom to get everyone back to zero.

| | |
|---|---|
| ![Balances and suggested payments](docs/screenshots/balances.png) | ![Exact split with live remaining counter](docs/screenshots/exact-split.png) |

## Contents

- [Features](#features)
- [Screenshots and demo](#screenshots-and-demo)
- [Technologies used](#technologies-used)
- [Architecture](#architecture)
- [Setup and installation](#setup-and-installation)
- [Running the application](#running-the-application)
- [API reference](#api-reference)
- [Testing](#testing)
- [Design decisions](#design-decisions)
- [Known limitations](#known-limitations)
- [AI development experience (Code0)](#ai-development-experience-code0)

## Features

1. **Accounts.** Sign up and log in with JWT authentication. Passwords are hashed with bcrypt and never returned by the API.
2. **Groups.** Create a group and add members by email (they need an account). Only the creator can delete a group or remove other members; any member can leave.
3. **Expenses.** Add, edit and delete expenses with a description, amount, payer, date and a split:
   - **Equally** among the people you choose. Leftover paise go to the first few participants, so the shares always add up to the total.
   - **By exact amounts.** A live "remaining" counter shows what is left to assign, and the form can't be submitted until it reaches ₹0.
4. **Balances.** For each member: what they paid, their share, and their net position ("gets back" or "owes").
5. **Settle up.** The app suggests the fewest payments that clear the group. Recording a suggested payment takes one click and balances update immediately.
6. **Safe member removal.** Someone can only leave or be removed once their balance is zero, so debts never vanish. History involving former members is then locked.
7. **Validation and error handling at every layer.** Forms check input before sending it. The server validates every request and returns one consistent error format, and the UI shows errors next to the field that caused them.

## Screenshots and demo

| Log in / register | Validation errors |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Register form with validation errors](docs/screenshots/register-validation.png) |

| Expenses | Exact split (submit blocked until the total matches) |
|---|---|
| ![Expense list](docs/screenshots/expenses.png) | ![Exact split form](docs/screenshots/exact-split.png) |

| Balances and suggested payments | Recorded settlements |
|---|---|
| ![Balances](docs/screenshots/balances.png) | ![Settlements](docs/screenshots/settlements.png) |

| Mobile layout |
|---|
| <img src="docs/screenshots/mobile.png" alt="Mobile layout" width="320"> |

**Demonstration.** [`e2e/walkthrough.py`](e2e/walkthrough.py) is a scripted Playwright run through the whole product in a real browser: unauthenticated redirect, registration with validation errors, creating a group, adding members (including an unknown email), an equal split, an exact split that is blocked until it adds up, balances checked against hand-calculated values, settling every suggested payment, a page reload (session kept), the mobile layout, logout and a failed login. The script does not start the app for you. Start the API and the client first, each in its own terminal and left running (see [Running the application](#running-the-application), option B is the quickest), then run the walkthrough from a third terminal at the repo root:

```bash
pip install playwright && playwright install chromium    # once
python e2e/walkthrough.py                                # screenshots go to e2e/shots/
```

If the client is not on port 5173, set `SPLITEASE_URL` first: `$env:SPLITEASE_URL="http://localhost:5174"` in PowerShell, or `export SPLITEASE_URL=http://localhost:5174` in bash. If something required is missing, the script says what to start or install instead of printing a stack trace.

## Technologies used

| Layer | Choice |
|---|---|
| **Frontend** | React 18, Vite, React Router 7, axios, plain CSS (no UI library) |
| **Backend** | Node.js 20+, Express 4, Zod (request validation), jsonwebtoken, bcryptjs, helmet, cors, morgan |
| **Database** | MongoDB with Mongoose 9 |
| **Testing** | Vitest, Supertest, mongodb-memory-server, Playwright (browser walkthrough) |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React app<br/>pages / components"]
        API["api/ layer<br/>axios + auth token"]
        UI --> API
    end
    subgraph Server["Express server"]
        MW["middleware<br/>validate (Zod), requireAuth (JWT),<br/>loadGroup (membership)"]
        CT["controllers<br/>(thin)"]
        SV["services<br/>business rules"]
        BAL["balanceService<br/>pure maths, no DB"]
        MW --> CT --> SV
        SV --> BAL
    end
    DB[("MongoDB<br/>users, groups,<br/>expenses, settlements")]
    API -- "JSON over /api" --> MW
    SV --> DB
```

A request passes through these layers in order: **route → validate → (auth, loadGroup) → controller → service → model**. Every failure ends up in one error handler that returns the same JSON shape each time.

```mermaid
erDiagram
    USER ||--o{ GROUP : "creates"
    GROUP }o--o{ USER : "has members"
    GROUP ||--o{ EXPENSE : "contains"
    GROUP ||--o{ SETTLEMENT : "contains"
    EXPENSE }o--|| USER : "paid by"
    EXPENSE ||--|{ SPLIT : "is split into"
    SPLIT }o--|| USER : "owed by"
    SETTLEMENT }o--|| USER : "paid by payer"
    SETTLEMENT }o--|| USER : "received by payee"
```

A `SPLIT` is not a separate collection: it is a `{ user, amount }` entry stored inside its expense.

```
server/
  src/
    app.js                 Express app factory (used by server.js and the tests)
    server.js              Connects to MongoDB, starts HTTP, shuts down cleanly
    config/                env (checks required variables on start) and db connection
    models/                User, Group, Expense, Settlement (+ toJSON plugin: id instead of _id, hides password)
    validators/            Zod schemas for each request: body shape, types, limits
    middleware/            requireAuth, validate, loadGroup, error handler
    routes/                URL -> middleware -> controller
    controllers/           Read the request, call a service, send the response
    services/              Business rules and database access
      balanceService.js    Equal split, net balances, debt simplification (pure functions, unit-tested)
    utils/                 ApiError, asyncHandler
  tests/                   balanceService unit tests + API integration tests
  scripts/dev-memory.js    Runs the API against a throwaway in-memory MongoDB
client/
  src/
    api/                   axios instance (adds token, handles 401), one function per endpoint, error mapping
    context/AuthContext    Session state; verifies the stored token with /auth/me on load
    hooks/useGroupData     Loads group, expenses, balances and settlements in parallel
    components/, pages/    UI
    utils/                 Money formatting/parsing, form validation, display formatting
e2e/walkthrough.py         Browser walkthrough (Playwright)
docs/screenshots/          Images used in this README
```

## Setup and installation

**Prerequisites:** Node.js 20 or newer and npm. A MongoDB instance is needed to run the app normally, but you can try it without one (option B below).

```bash
git clone <repository-url>
cd <repository-folder>

cd server && npm install && cd ..
cd client && npm install && cd ..
```

Configure the server (needed for option A only):

```bash
cd server
cp .env.example .env
```

| Variable | Meaning | Example |
|---|---|---|
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/splitease` or an Atlas URI |
| `JWT_SECRET` | Secret for signing tokens. **Use a long random value.** | `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `PORT` | API port | `5000` |
| `CLIENT_ORIGIN` | Allowed browser origin (CORS) | `http://localhost:5173` |

The client needs no configuration in development: Vite proxies `/api` to port 5000. To point it at a different API, copy `client/.env.example` to `client/.env` and set `VITE_API_URL`.

## Running the application

Use two terminals.

**Option A: with your own MongoDB** (local `mongod` or a free Atlas cluster, configured in `server/.env`)

```bash
# terminal 1
cd server && npm run dev        # API on http://localhost:5000

# terminal 2
cd client && npm run dev        # app on http://localhost:5173
```

**Option B: no MongoDB installed**

```bash
# terminal 1: API with a throwaway in-memory database, no .env needed
cd server && npm run dev:memory

# terminal 2
cd client && npm run dev
```

Open <http://localhost:5173>, create an account, make a group, then register a second account in a private window to add as a member. Option B's data is lost when you stop the server. (The first run downloads a MongoDB binary of about 60 MB.)

For a production build: `cd client && npm run build` produces `client/dist`, and `cd server && npm start` runs the API.

| Where | Command | Purpose |
|---|---|---|
| server | `npm run dev` | API with auto-restart (`node --watch`) |
| server | `npm run dev:memory` | API with in-memory MongoDB |
| server | `npm start` | API, production mode |
| server | `npm test` | Unit and API integration tests |
| client | `npm run dev` | Vite dev server |
| client | `npm run build` | Production build |
| client | `npm test` | Client unit tests |

## API reference

All endpoints are under `/api`. Every endpoint except register and login needs `Authorization: Bearer <token>`. Money values are integer paise (₹12.50 = `1250`).

| Method | Path | Body | Success |
|---|---|---|---|
| GET | `/health` | – | `{ status, db }` |
| POST | `/auth/register` | `{ name, email, password }` | 201 `{ token, user }` |
| POST | `/auth/login` | `{ email, password }` | 200 `{ token, user }` |
| GET | `/auth/me` | – | `{ user }` |
| GET | `/groups` | – | `{ groups }` |
| POST | `/groups` | `{ name, description? }` | 201 `{ group }` |
| GET | `/groups/:groupId` | – | `{ group }` |
| PATCH | `/groups/:groupId` | `{ name?, description? }` | `{ group }` |
| DELETE | `/groups/:groupId` | – | 204 (creator only) |
| POST | `/groups/:groupId/members` | `{ email }` | 201 `{ group }` |
| DELETE | `/groups/:groupId/members/:userId` | – | `{ group }` |
| GET | `/groups/:groupId/expenses` | – | `{ expenses }` (newest first) |
| POST | `/groups/:groupId/expenses` | see below | 201 `{ expense }` |
| PUT | `/groups/:groupId/expenses/:expenseId` | see below | `{ expense }` |
| DELETE | `/groups/:groupId/expenses/:expenseId` | – | 204 |
| GET | `/groups/:groupId/balances` | – | `{ balances: [{ user, paid, share, net, isMember }], suggestedSettlements: [{ from, to, amount }] }` |
| GET | `/groups/:groupId/settlements` | – | `{ settlements }` |
| POST | `/groups/:groupId/settlements` | `{ from, to, amount, note?, date? }` | 201 `{ settlement }` |
| DELETE | `/groups/:groupId/settlements/:settlementId` | – | 204 |

Expense body:

```json
{
  "description": "Dinner",
  "amount": 100000,
  "paidBy": "<userId>",
  "splitType": "equal",
  "participants": ["<userId>", "<userId>"],
  "date": "2026-12-15T12:00:00.000Z"
}
```

For `"splitType": "exact"`, send `"splits": [{ "user": "<userId>", "amount": 60000 }, ...]` instead of `participants`. The split amounts must add up to `amount`.

Every error has the same shape: `{ "error": { "message": "...", "details": [{ "path": "body.email", "message": "..." }] } }` (`details` appears on validation errors). Status codes: **400** validation failed or invalid id · **401** missing, invalid or expired token · **403** not a member of the group, or not allowed · **404** not found · **409** duplicate email or member, unsettled balance, locked history · **500** unexpected (logged on the server, generic message to the client).

## Testing

```bash
cd server && npm test     # 40 tests
cd client && npm test     # 21 tests
```

- **`server/tests/balanceService.test.js`** (14 unit tests): equal splits (including a check on 500 random inputs that shares always add up to the total), net balances (which always sum to zero across the group), and the settle-up suggestions (everyone ends at zero, in at most n − 1 payments, with the same result every run).
- **`server/tests/api.test.js`** (26 integration tests) run against a real in-memory MongoDB through Supertest:
  - auth: registration, login, the token check, duplicate emails, and the same error for a wrong email or a wrong password
  - access control: non-members get 403, invalid ids 400, missing records 404, and an expense can't be reached through another group's URL
  - expense validation: non-integer, negative or string amounts, duplicate or outsider participants, exact splits that don't add up
  - balances after expenses are created, edited and deleted
  - settling up by recording the suggested payments, which brings every balance to zero
  - member removal and leaving rules, and locked history for former members
  - malformed JSON and unknown routes
- **Client** (21 unit tests): rupee and paise parsing and formatting, the equal-split preview, error-message mapping, and form validation rules.
- **Browser walkthrough**: [`e2e/walkthrough.py`](e2e/walkthrough.py), described [above](#screenshots-and-demo).

### Bugs found and fixed during testing

| Bug | How it was found | Fix |
|---|---|---|
| A member who left could get a non-zero balance again if an old expense they were part of was edited or deleted. That balance could never be settled. | Reviewing edge cases between the member-removal rule and expense editing | Expenses and payments involving a former member are now locked (409), and balances still list any non-member with a non-zero balance as a safety net. Covered by a test. |
| `npm audit` reported critical and high issues in the MongoDB driver (via Mongoose 8), Zod 3, React Router 6 and the test tooling. | `npm audit` | Upgraded to Mongoose 9, Zod 4, React Router 7, Vite 8 and Vitest 5, and replaced nodemon with `node --watch`. Both packages now report **0 vulnerabilities**. |
| After the Mongoose 9 upgrade, every database test under Jest failed with `Missing required sub-document 'driver'`, while the same connection worked in plain Node. | Test run, then reproduced outside Jest | The new MongoDB driver does not work inside Jest's sandbox. The server tests now run on Vitest, which uses the same `describe`/`test`/`expect` API and matches the client. |
| Mongoose 9 no longer passes `next` to async `pre('save')` hooks. | Upgrade and test run | Rewrote the password-hashing hook as a plain async function. |

## Design decisions

- **Money is stored as integer paise**, never as floating-point rupees. In floating point `0.1 + 0.2 !== 0.3`, and those errors build up across many splits. The API accepts and returns paise. The client parses what users type as a string (`"12.34"` becomes `1234`), so floats are never multiplied.
- **Equal splits always add up to the total.** ₹10.00 split three ways is 334 + 333 + 333 paise. The client preview uses the same rule as the server, so what you see is what gets saved.
- **Balances are calculated when requested, not stored.** Net balance = paid − share + payments made − payments received, worked out from the expenses and payments each time. Nothing can drift out of sync, and editing or deleting an expense is always reflected correctly. The cost is reading every record in the group on each request, which is fine at this scale.
- **Debt simplification** matches the largest debtor with the largest creditor, over and over. This settles everyone exactly in at most *n − 1* payments, and ties are broken by id so results are repeatable.
- **Checks happen in two layers.** Zod checks the shape of the request (types, ranges, splits that add up). Services check rules that need the database: the payer and participants must be group members, the caller must be in the group, and only the creator can delete it.
- **Removing members can't make debt disappear.** A member can only be removed or leave once their balance is zero. After that, expenses and payments involving them are locked, so their balance can't become non-zero again.
- **One error shape everywhere.** Mongoose errors (invalid ids, validation failures, duplicate keys), malformed JSON and unknown routes are all converted to proper 4xx responses, and stack traces are never sent to clients.

## Known limitations

- **One currency (INR)**, with no conversion.
- **Members must already have an account** to be added. There are no email invites.
- **Only equal and exact splits.** Percentage and share-based splits aren't supported.
- **Any member can edit or delete any expense in their group.** That suits small, trusted groups. There is no activity log or undo.
- **Deleting a group isn't atomic.** It removes expenses, then payments, then the group, without a MongoDB transaction (transactions need a replica set). A crash partway through could leave orphaned records that nobody can reach.
- **Balances are recalculated on every request.** Fine for hundreds of expenses per group; a much larger group would need cached totals.
- **No real-time updates.** Other members' changes appear after a refresh or your next action.
- **Basic session handling.** The JWT lives in `localStorage` with a 7-day expiry, with no refresh tokens, no server-side logout and no login rate limiting. For production I would use httpOnly cookies, refresh tokens and a rate limiter.
- **The browser walkthrough is a script run by hand**, not part of `npm test` or CI.

## AI development experience (Code0)

### Tasks where Code0 was used

#### 1. Understanding the request flow
- I asked it to help me visualise and explain how the requests from the frontend flowed to the backend. How the data was fetched to display the data on the frontend. 

#### 2. Planning out all the features
- I started first with planning out the files, how each file would contribute to the project. 

#### 3. Debugging the database test failures
- I came across some databse fetching and connection failures, so it helped me to get through those. 

#### 4. List out the edge cases and creating test files
- After all the programming was over, I asked it to go over certail files which had to mention some edges cases. Also asked it to create test files to check on those edge cases so that the website did not break.

#### 5. Added comments
- Used it to add comments, so it becomes easier for understanding what each block stands for. 
