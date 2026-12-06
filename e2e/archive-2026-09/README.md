# The seven September e2e gates (archived 2026-12-06)

Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר וסגירתו בסוף ושער נפרד".

These files ran against the hosted TEST backend with the fixed synthetic personas and clicked the add-item wizard of September 2026
(gone from the editor since 08/11). They are kept here unchanged, inside `e2e/` (the release tooling treats `e2e/` as non-release QA;
vitest excludes `e2e/**`). No file here matches a Playwright test name (`*.spec.*` / `*.test.*`): the Playwright spec is kept as
`smart-quote-rtl-geometry.playwright-spec.js`, so `testDir: './e2e'` does not collect it.

Their rewritten versions live in `e2e/` itself and run on this machine only, against the local Supabase stack in Docker (`e2e/lib/local.mjs`).
Each creates its own new local accounts - no remote data, no stored password. Six keep their names (the law files point at
`e2e/smart-quote-flows.gate.mjs` and `e2e/ai-help-coverage.gate.mjs`); the Playwright spec `smart-quote-rtl-geometry.spec.js` became
`e2e/smart-quote-rtl-geometry.gate.mjs`.

Run one (the stack up first - C:\tekango-ops\journey-stack):

```
node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\<gate>.mjs <out-dir>
```

| Gate | What it proves (same purpose as September, on today's screens) |
|---|---|
| `smart-quote-flows.gate.mjs` | unfinished draft (send blocked), first simple quote, full quote with a room / sizes / project -> edit -> the customer page |
| `draft-restore-smoke.gate.mjs` | an unsaved new quote and an unsaved edit survive a reload ("There is an unsaved draft" row); a save clears the draft |
| `not-tested-closure.gate.mjs` | A editor money axis, B finance rows axis, C finance KPI figures, D the account market beats a stored hint, E the draft matrix |
| `ai-help-coverage.gate.mjs` | the ONE assistant on every screen + the V4 help context of the request (the server answer is NOT TESTED locally); `E2E_VP=desktop` or `mobile` runs one half |
| `ai-help-entry.gate.mjs` | the in-window "Ask AI" entries: label, icon, inside the viewport, covers nothing, keyboard; the rows editor's header "AI Chat" |
| `tenant-attachment-live.gate.mjs` | tenant negatives both ways, the public page owner view / signing, the attachment lifecycle, catalog money |
| `smart-quote-rtl-geometry.gate.mjs` | the rows editor in reading order (HE right-to-left, EN left-to-right) at 1280 / 1024 / 768 / 390 |

The old command lines (`node e2e/<gate>.mjs <url>` against 5186 / hosted TEST) no longer apply: a rewritten gate exports
`run({ base, api, anon, out })` and is started by the journey runner.
