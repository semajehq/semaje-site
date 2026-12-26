# semaje-site

The public website that introduces semaje and its components. It also explains what has and hasn't been
measured, and sends people to their own semaje server to sign in. It is static HTML and CSS: no build
step, no framework and no runtime dependencies.

## Layout

| Path | What it is |
|---|---|
| `site/` | What gets hosted: `index.html`, `components.html`, `accuracy.html`, `self-host.html`, `sign-in.html`, `pricing.html`, `styles.css`, `theme.js`, `favicon.svg`, `sign-in.js`, `contact.js`, `config.json` |
| `scripts/build_pages.py` | The source of every page's copy and the shared header, nav and footer. Edit copy here, then run it. Standard library only. |
| `scripts/serve.mjs` | Local preview on `127.0.0.1` |
| `tests/` | Gate tests (`*.test.mjs`) and the rendered check (`render.e2e.mjs`) |

## Hosting

GitHub Pages serves `site/` from `main` through `.github/workflows/pages.yml`. The workflow runs the gate tests
first, so a page that breaks a rule doesn't go live.

GitHub Pages lets browsers keep files for ten minutes. The builder adds a fingerprint of each asset's contents to its
address (`styles.css?v=…`), so a new page never loads an old stylesheet. Run `build_pages.py` after changing any file
in `site/`, not only the copy; the tests fail if you forget.

## Work on it

```bash
python3 scripts/build_pages.py     # regenerate site/*.html after editing copy
npm run serve                      # http://127.0.0.1:4321
npm test                           # gate tests: <1 s, no network
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs npm run test:render   # Chromium at 390 px and 1280 px
```

If Playwright's headless shell isn't installed, add `PLAYWRIGHT_CHANNEL=chromium` to use the full Chromium.

## Home page

`scripts/home.html` holds the home page's copy; `site/voice.js` animates it. The animation is evidence, not
decoration: it plays one real round trip through Semaje.

| File | What it is |
|---|---|
| `demo/tts-request.json` | The request sent to semaje-tts (`en_GB-cori-high`, a public-domain voice) |
| `demo/stt.json` | semaje-stt's untouched answer for that audio (Whisper `base`, Apple M4) |
| `demo/voice.json` | Loudness curve, word timings and word weights, from `scripts/build_demo.py clip.wav` |
| `site/voice.mp3` | The same audio, for the play button |

- A word's font weight is how loudly it was spoken. DM Sans (OFL, `site/fonts/`) is a variable font, so the
  weight can follow the voice. Each word keeps the width of its final weight, so lines don't reflow.
- The hero runs once without sound on load, each scene runs once when it comes into view, and nothing loops.
- With reduced motion nothing moves until the visitor presses play. Without JavaScript the transcript, the
  search results and every number are still in the page.
- To change the recording: make a new clip with semaje-tts, transcribe it with semaje-stt, save both JSON
  files, run `build_demo.py`, then `build_pages.py`. Don't edit the transcript: the tests compare it with
  `stt.json`.

## Theme

The site wears the app's theme, so moving from this site to a Semaje server feels like one product:

- **Tokens.** The block between `Theme tokens` and `End theme tokens` in `site/styles.css` copies the
  `:root` and `.dark` variables of `semaje-web/src/styles/app.css`. `tests/theme.test.mjs` fails when any
  value differs. CI checks out semaje-web for this; locally it reads `../semaje-web` or `$SEMAJE_WEB_DIR`.
  To change a colour, change it in the app first, then copy it here.
- **Header.** Same brand mark (`BRAND_SVG` in the builder, also `site/favicon.svg`), pill navigation, and
  pill buttons as the app header.
- **Light and dark.** `site/theme.js` follows the app's rule: a saved `localStorage.theme` of `light` or
  `dark`, else the system setting. The header button flips and saves it. The script loads in `<head>`
  so there is no flash. Without JavaScript, a media query applies the system setting and the button stays
  hidden. The saved choice is shared with the app only when both are served from the same origin.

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

- **No real semaje server has been linked.** The linked state is tested with a placeholder URL.
