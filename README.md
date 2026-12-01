# Apogee (split version)

Features: multi-tab browser UI, 7 themes + custom accent, starfield/gradient/solid/image backgrounds, glass blur, roundness and font controls,
editable shortcuts, tab cloaking (title + icon presets or custom), about:blank cloak, panic key, close-confirmation,
libcurl/epoxy transport switch, Wisp override, and settings export/import. Shortcuts: Alt+T new tab, Alt+W close tab, Alt+, settings, Alt+L address bar.

Two separate pieces:

    frontend/   Static site (UI + Scramjet files + service worker)   -> Cloudflare Pages / Netlify / Vercel
    backend/    Wisp server (the tunnel that makes the web requests)  -> Render / Railway / Fly.io / a VPS

Why only the Wisp server can be separate: the service worker and Scramjet's files
must come from the same site as the page, so they stay in the frontend.

## 1. Deploy the backend first

Needs a host that supports Node and WebSockets (NOT Vercel, Netlify or Cloudflare Pages).

    cd backend
    npm install
    npm start          # test locally on port 4040

On the host: build command `npm install`, start command `npm start`.
Once you know your frontend URL, set this environment variable:

    ALLOWED_ORIGINS=https://your-frontend.pages.dev

Your Wisp URL is then:  wss://YOUR-BACKEND-HOST/wisp/

## 2. Deploy the frontend

    cd frontend
    npm install
    VITE_WISP_URL=wss://YOUR-BACKEND-HOST/wisp/ npm run build

Upload the generated `dist/` folder to any static host, or connect the repo and set:

    Build command:     npm run build
    Output directory:  dist
    Env variable:      VITE_WISP_URL = wss://YOUR-BACKEND-HOST/wisp/

(Env variables are baked in at build time, so rebuild if you change it.)

## Test both locally

    # terminal 1
    cd backend && npm install && npm start
    # terminal 2
    cd frontend && npm install && VITE_WISP_URL=ws://localhost:4040/wisp/ npm run dev

## Gotchas

- The frontend must be on HTTPS (localhost is exempt), and the backend must be wss:// when the frontend is HTTPS.
- GitHub Pages project sites (user.github.io/repo/) won't work: the service worker must live at the site root. Use a custom domain or another host.
- Free backend tiers sleep when idle, so the first request can be slow.
- After a redeploy you may need a hard refresh so the new service worker takes over.
- Scramjet changes fast. If you get a version mismatch error, install the @mercuryworkshop/scramjet version your controller's package.json asks for.
