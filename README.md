# semaje-site

The public website that introduces semaje and its components. It also explains what has and hasn't been
measured, and sends people to their own semaje server to sign in. It is static HTML and CSS: no build
step, no framework and no runtime dependencies.

## Layout

| Path | What it is |
|---|---|
| `site/` | What gets hosted: `index.html`, `components.html`, `accuracy.html`, `self-host.html`, `sign-in.html`, `styles.css`, `sign-in.js`, `config.json` |
| `scripts/build_pages.py` | The source of every page's copy and the shared header, nav and footer. Edit copy here, then run it. Standard library only. |
| `scripts/serve.mjs` | Local preview on `127.0.0.1` |
| `tests/` | Gate tests (`*.test.mjs`) and the rendered check (`render.e2e.mjs`) |

## Work on it

```bash
python3 scripts/build_pages.py     # regenerate site/*.html after editing copy
npm run serve                      # http://127.0.0.1:4321
npm test                           # gate tests: <1 s, no network
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs npm run test:render   # Chromium at 390 px and 1280 px
```

## Sign-in

semaje has no central account service. Each organization runs its own server, and sign-in happens there:
email and password, or single sign-on through the organization's OpenID Connect provider (Keycloak, Authelia,
Dex; see `docs/sso.md` in the semaje repository). This site's sign-in page links to that server. To set it,
edit `site/config.json`:

```json
{ "appUrl": "https://semaje.example.org", "name": "Example Org" }
```

`appUrl` must be https; plain http is accepted only for localhost. The button then opens `<appUrl>/login`, and
the semaje web app shows the single sign-on button there when the server has it configured. With `appUrl`
blank, the page says the site isn't linked yet. That is the committed default, so a copy of this repo never
points at someone else's server.

## Rules for the copy (enforced by the tests)

- **The catalog is not accuracy.** Don't write "1,600+ languages" or similar. Registry and routing counts
  (1,693 listed, 1,674 routed) may appear only with words that say what they count, and beside a link to
  `accuracy.html`.
- **Every accuracy figure has a source.** Each percentage on `accuracy.html` must appear in
  `semaje/docs/languages.md`. The test checks this when the semaje checkout sits beside this repo.
- **The measured-language count is computed** from `MEASURED_STT` in the builder, and the test checks it
  against the table rows.
- **Each component card states what was checked or a limit**, not only a pitch.
- **Accessibility basics:**
  - one `h1` per page
  - a skip link that the first Tab reaches
  - table captions and `scope` on header cells
  - no duplicate ids
  - `aria-current` on the current page
  - no sideways scroll at 390 px, and no script errors

## Not done

- **Not hosted anywhere.** This repo has no remote, and publishing it needs approval.
- **The full WAXAL Kenyan-language results aren't on the page yet.** Add them through `WAXAL_FULL` in the
  builder once the evaluation summary is in `semaje/docs/languages.md`.
- **No real semaje server has been linked.** The linked state is tested with a placeholder URL.
