# Launch MathBlitz

The browser game is the Vite app in `web/`. It has no Python backend and needs no environment variables. The original terminal game (`python main.py` at the repo root) is separate and is not required here.

From the repository root, one command installs dependencies and starts the dev server.

PowerShell 7 or bash:

```sh
cd web && npm install && npm run dev
```

Windows PowerShell 5.1 has no `&&`. Use:

```powershell
cd web; npm install; npm run dev
```

Open the URL Vite prints. The app asks for port **5173** (`web/vite.config.ts`). When that port is free the URL is http://localhost:5173/. If 5173 is busy, Vite picks the next free port and prints that URL. On this machine the default bind is IPv6 localhost, so use `localhost` (or the printed URL). `http://127.0.0.1:5173/` does not connect unless you start with `--host 127.0.0.1`. After the first install, later runs only need `npm run dev` from `web/`.

http://localhost:5173/ keeps the saved score. http://localhost:5173/?new=1 starts a fresh run that is not saved. Typing `RESET` twice at the menu clears the saved score.

Add `?seed=1` (any integer) for a repeatable problem sequence, for example http://localhost:5173/?seed=1.

## GitHub Pages

Visitors play the built site. They do not install Node. In the repo: Settings, Pages, Build and deployment, Source: GitHub Actions. A push to `main` runs `.github/workflows/deploy-pages.yml`, which runs `npm test` and `npm run build` in `web/` and deploys `web/dist`. The live site is https://skinnercm.github.io/mathblitz/ (the workflow also prints the Pages URL). Production asset paths use the Pages base (`/mathblitz/`, or `BASE_PATH` from configure-pages). The dev server still uses `base: "./"`.

To listen on the LAN as well as localhost, start from `web/` with:

```sh
npm run dev -- --host
```

## Checks

From `web/`:

```sh
npm test
npm run typecheck
npm run build
```

`npm test` runs the generator and progression tests in `tests/`. `npm run build` writes a static site to `web/dist`. `npm run preview` serves that build (port 4173 unless it is busy).

If `npm test` or `npm run build` fails inside a restricted agent worktree with esbuild `Cannot read directory ... Access is denied` while loading the Vite config, the sandbox is blocking parent-directory reads. That is not an app bug. Do not change the Vite config for it. The same commands succeed outside that sandbox.
