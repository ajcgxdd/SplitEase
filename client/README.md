# SplitEase – client

React frontend for SplitEase, a shared-expense splitter. Built with Vite, React 18, React Router 7 and axios. Styling is plain CSS.

## Running it

Requires Node 20+ (developed on Node 22). The API server should be running on `http://localhost:5000` (see `../server`).

```bash
cd client
npm install
cp .env.example .env   # optional; the default already points at /api
npm run dev            # http://localhost:5173
```

During development Vite proxies `/api/*` to `http://localhost:5000`, so the browser never makes cross-origin calls. To point the app at a different API, set `VITE_API_URL` in `.env`.

| Script            | What it does                         |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Start the dev server on port 5173    |
| `npm run build`   | Production build into `dist/`        |
| `npm run preview` | Serve the production build locally   |
| `npm test`        | Run the unit tests once (Vitest)     |

## Structure

```
src/
  main.jsx             Entry: router + auth provider
  App.jsx              Route table (guest routes, protected routes, 404)
  styles.css           All styles, themed with CSS variables
  api/
    client.js          axios instance: adds the Bearer token; on 401 clears it and redirects to /login
    errors.js          getErrorMessage / getFieldErrors: turn API errors into user-facing text
    auth.js, groups.js, expenses.js, settlements.js   One small function per endpoint
  context/
    AuthContext.jsx    Current user and token, login/register/logout; checks the stored token with GET /auth/me on load
  hooks/
    useGroupData.js    Loads a group with its expenses, balances and settlements in parallel; refresh() reloads
  components/          Reusable UI: forms, lists, modal, banners, confirm button, route guards
  pages/               Login, Register, Groups, GroupDetail (tabs), NotFound
  utils/
    money.js           Paise formatting and parsing, equal-split maths (mirrors the server)
    validation.js      Client-side form rules that mirror the server's
    format.js          Dates and display names ("You" for the signed-in user)
```

## Notes

- **Money is integer paise everywhere.** Users type rupees. `rupeesToPaise` parses the string directly instead of multiplying floats, so there are no rounding errors (`"0.29"` gives `29`). Values are formatted with `Intl` (`en-IN`, INR).
- **The equal-split preview matches the server.** Participants are sent in member order, so the extra paisa goes to the same people the preview shows.
- **Exact splits** show a live "remaining" amount. You can only submit once it reaches exactly ₹0. Members with a zero amount are left out of `splits`.
- **Validation runs on both sides.** Forms check input before sending it. Server validation errors (`details[]`) are mapped back onto the matching fields, and anything else is shown in a banner.
- After any change (expense, payment, member), the group data is fetched again, so balances always come from the server.
