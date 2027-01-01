# Firebase rules and 401 data fetch review (T-1176, 1 January 2027)

Read-only review. No code, rules, config or data were changed.

## Conclusion

- This repo (geluk.tnxz.nl) does not use Firebase. There is no rules file to review and **no rule change is needed**.
- The 401 comes from a different, older demo app on `coachfinder.netlify.app`, which is not built from this repo.
- geluk.tnxz.nl loads its coaches: `GET /api/coaches` returned 200 on 1 January 2027.

## Rules files

There is no `firestore.rules`, `database.rules.json`, `storage.rules`, `firebase.json` or `.firebaserc` in the tree or in git history.
A case-insensitive search for `firebase`, `firestore` and `rtdb` in the tracked files (before this document, lockfile excluded) found nothing.

## Data path in this repo

| Step | Where |
|---|---|
| Coach list and single coach: `fetch('/api/coaches')` | `src/stores/useCoaches.js:107`, `:132` |
| Function reads Neon Postgres | `netlify/functions/coaches.js:49`, `netlify/lib/db.js:21-22` |
| Contact form: `POST /api/contact` | `src/views/ContactCoachView.vue:332`, `netlify/functions/contact.js:182` |

These requests carry no login token and the functions ask for none, so there is no token that can be missing or expire.
CORS allows any origin (`netlify/lib/cors.js:7`).

## Findings about the 401

The old app is only available as a minified bundle (`js/app.6b5a082c.js`), so references are character offsets, not lines.

1. **The database refuses public reads.** `GET https://invoice-vueapp-default-rtdb.firebaseio.com/coaches.json` answers 401 `{"error": "Permission denied"}`.
2. **The app sends no credentials.** It calls that database with plain `fetch` (offsets 20995, 21546, 23239, 23846). The bundle contains no `auth=`, `idToken`, `identitytoolkit`, `firebase/app` or `appCheck`. The user ID is the fixed text `c3`.
3. **Probable cause (inference):** the database rules no longer allow public access, for example because time-limited test-mode rules expired. The rules themselves could not be read: the project is not among those visible to the Firebase account on this machine.
4. **Ruled out:** CORS (the server answers with an explicit 401), an expired token (none is sent).

Only the public coach list was requested. The `requests` path was not read, and nothing was written.

## Proposed fixes (none applied)

Recommended:

1. Point links that go to `coachfinder.netlify.app` to `https://geluk.tnxz.nl`, then retire the old demo. The links are in the `dizid/playground` repo: `src/data/projects.js:789` and `src/views/HomeView.vue:62`.

Not recommended:

2. Reopening the old database. The app has no login, so making it work again would mean public read and write access, including to visitors' messages under `requests`.

No rule diff is given, because no rule change is proposed.
