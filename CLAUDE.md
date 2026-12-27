# bee-player

A "now playing" overlay for OBS, fed by [Pear Desktop](https://github.com/pear-devs/pear-desktop)'s API Server plugin. Client-only static site: no backend, no analytics, hosted on GitHub Pages.

## Principles

- **As little code as possible.** Every dependency and abstraction must earn its place. Prefer the platform.
- **Runs for days.** The overlay stays open in OBS for whole streams; memory and CPU must stay flat.
- **Secure by default.** The token grants full control of the user's player. Treat it as a secret and all API data as untrusted.

## Architecture

React, Tailwind and TypeScript on Vite. Two static HTML entries, so no router and no SPA rewrites:

- `index.html` → `src/config.tsx`: step 1 connects to Pear or imports an overlay URL; step 2 edits the settings with a live demo preview and generates the URL to paste into OBS. It warns when settings differ from the generated URL, and hides options that do not apply to the chosen layout.
- `overlay.html` → `src/overlay.tsx`: the OBS browser source. Transparent background.
- `src/now-playing.tsx`: the overlay UI, shared by the overlay and the preview. Two layouts (card, text only) in one or two rows.
- `src/pear.ts`: everything that talks to Pear. Plain TypeScript, no React.
- `src/settings.ts`: the tables of fields, choices and ranges. They drive the types, URL validation and form, so a new option starts here.
- `src/styles.css`: Tailwind plus all keyframes. A track-change style is just an `--enter-from` and `--leave-to` transform.

Config travels in the overlay URL's **hash**: `overlay.html#host=127.0.0.1&port=26538&token=…`. OBS does not share localStorage with the user's browser, and the hash is never sent to the hosting server. Only values that differ from `DEFAULT_STYLE` are written, so changing a default changes existing overlays.

Design priority: **short height**. Text only is the default layout; colours and fonts are fixed on purpose. The width is always exactly what the user set, whatever the text length. The overlay is 2em (one row) or 3em (two rows) high, everything is sized in em from the text size, and container queries drop icons, time and cover as width shrinks.

Deliberately left out: component and icon libraries, WebSocket and animation libraries, and the React Compiler. Native elements and CSS cover our needs.

## Pear API

Default port `26538`. Source of truth: `src/plugins/api-server/backend` in the Pear repo (checked at v3.12.1).

- `POST /auth/{id}` returns `{ accessToken }`. Pear shows an allow/deny dialog, so the request hangs until the user answers; deny is a 403. Tokens do not expire.
- `ws://{host}:{port}/api/v1/ws?token=…` pushes JSON messages:
  - `PLAYER_INFO`: full state on connect; `song` is missing if nothing has played yet
  - `VIDEO_CHANGED`: `{ song, position }`
  - `PLAYER_STATE_CHANGED`: `{ isPlaying, position }`
  - `POSITION_CHANGED`: `{ position }`, frequent
  - `VOLUME_CHANGED`: `{ volume, muted }`; `REPEAT_CHANGED`: `{ repeat }` (`NONE`, `ONE`, `ALL`); `SHUFFLE_CHANGED`: `{ shuffle }`
- Not pushed, so requested with a Bearer token on track change and only when shown: `GET /api/v1/like-state`, `/queue/next`, `/shuffle` (the pushed initial shuffle value is unreliable).
- `song` fields are mapped in `readSong` in `src/pear.ts`. Not shown: the raw queue, ids, links and fullscreen state. Lyrics are not exposed.
- A bad token still opens the socket, then closes it with code `1008`. Only `PLAYER_INFO` means connected.

## Gotchas

- Use `ws://` and `http://` even when our page is HTTPS; Pear has TLS off by default. Browsers allow this for loopback (`127.0.0.1`, `localhost`). Do not assume LAN hosts work from an HTTPS deployment.
- Chrome may show a local network permission prompt on the config page. OBS 33 has no prompt UI but allows loopback itself.
- Once a client id is approved, Pear issues tokens for it to **any** website without asking. Generate a random id per setup (`bee-player-<random>`); never hardcode one.
- GitHub Pages serves from a subpath: keep Vite `base: "./"` and asset URLs relative.

## Rules

- One WebSocket at a time. Reconnect with capped exponential backoff; stop on `1008`. Clear the timer and drop the old socket before opening a new one.
- Keep only the current song in state, never a history. `POSITION_CHANGED` may update state at most once per second, and only when time or progress is shown.
- No polling and no `requestAnimationFrame` loops. Animate with CSS `transform` and `opacity` only, with keyframes in `styles.css`. Endless animations must stop while paused, and text scrolls only when it does not fit.
- Never use `dangerouslySetInnerHTML`. Accept only `https:` image URLs. Validate host, port and style params.
- Never log the token. The CSP is a `<meta>` tag added at build time in `vite.config.ts` (GitHub Pages cannot set headers), so test CSP-sensitive changes with `yarn build && yarn preview`. Load no third-party scripts, styles or fonts.
- The overlay never shows errors on stream: hide it when disconnected. Diagnostics belong on the config page.

## Commands

Yarn: `yarn hak` (dev server), `yarn build` (typecheck and build), `yarn preview` (serve the build), `yarn lint`.

Pushing to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`).
