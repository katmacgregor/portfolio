# Portfolio

Static portfolio built with Eleventy 3 and deployed to GitHub Pages (custom domain, see `preview/CNAME`).

## Layout

- `preview/` is the source: pages, `_includes/` (Nunjucks layouts and partials), `_data/`, `assets/`.
- `dist/` is the build output. Never edit it.

## Commands

- `npm start`: dev server with live reload (use this to click around; extensionless links need a server).
- `npm run build`: build to `dist/`.
- `npm run deploy`: build and publish `dist/` with gh-pages.

Don't run `git commit`, `git push` or `npm run deploy` unless asked.

## Conventions

- Reuse the site's CSS tokens and variables (`--text-primary`, `--media-bg`, ...). Don't hardcode colours, sizes or fonts that a token covers.
- CSS uses BEM, namespaced per component (`beats-360`, `beats-360__part`, tokens `--beats-360-*`, JS hooks `data-beats-360-*`). Name things for the one component they belong to; avoid generic names.
- JS is plain, dependency-free and per component. Use `const`/`let` and arrow callbacks, wrap each file in an IIFE, and keep each widget self-contained.
- Comments say why, briefly. No restating the code, no history. Code should read like a senior engineer wrote it: easy to follow, not verbose.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`. Animations should only run while on screen.
- Links are extensionless (`/work/mux`, `/craft`, `/#work`). Pages still build as `.html`; canonical and sitemap use the clean URLs.
- Keep performance in mind: lazy-load below-the-fold media, avoid per-frame layout reads, no new dependencies without asking.
- Don't take destructive actions (deleting files or branches, force pushes, `rm -rf`) without asking.

## Checking changes

Build, then load the pages in a browser at desktop and 390px width and check the console. Mobile media boxes share a 1 / .88 ratio, except the app walkthrough and proto storyboard, which stay 4:3.
