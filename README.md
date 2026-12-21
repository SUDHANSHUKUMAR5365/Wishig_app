<div align="center">
  <img src="docs/showcase/themes/desktop-themes.jpg" alt="Nine Celebration QR memory themes" width="960" />
  <h1>Celebration QR</h1>
  <p><strong>One link. A whole celebration made personal.</strong></p>
  <p>
    <a href="https://github.com/SUDHANSHUKUMAR5365/Wishig_app/releases/latest">Get the Android app</a>
    · <a href="docs/showcase/entrances/nine-entrances.jpg">See the entrances</a>
    · <a href="docs/DEVELOPMENT.md">Run it locally</a>
  </p>
  <p>
    <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white" />
    <img alt="FastAPI" src="https://img.shields.io/badge/API-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" />
    <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-D4AF37?style=flat-square" />
  </p>
</div>

Create a personal, shareable celebration with an animated entrance, a 3D cake, notes, music, photos, games and an optional PIN. Open it from a link or QR code, or export an offline keepsake ZIP.

## The experience

<table>
  <tr>
    <td align="center"><img src="docs/showcase/entrances/nine-entrances.jpg" alt="Nine themed celebration entrances" width="420" /><br /><strong>Choose an entrance</strong><br />Nine distinct memory worlds</td>
    <td align="center"><img src="docs/showcase/albums/mobile-overview.jpg" alt="Celebration albums on mobile" width="280" /><br /><strong>Make it theirs</strong><br />Photos, colors, type and a custom cake</td>
  </tr>
</table>

## Built with

| Web | API | Services |
| --- | --- | --- |
| React 19 · Three.js · Tailwind | FastAPI · Pydantic | MongoDB · Cloudinary · optional Gemini and Firebase |

## Project map

```text
backend/       API, media processing, offline export and tests
frontend/
  src/pages/       Creator, recipient and account screens
  src/components/  Cake, entrances, scrapbook and games
  src/lib/         Shared themes, colors, typography and auth
  public/          Theme artwork, fonts and audio
  scripts/         Build and asset tools
  android/         Capacitor Android wrapper
docs/
  product/     Product brief
  reviews/     Browser, design and performance reviews
  showcase/    Theme, entrance and album previews
  reference/   Product guide
  qa/          Manual test checklist
.github/       Android release workflow
render.yaml    Render service blueprint
```

## Start locally

Requirements: Python 3.11+, Node.js 20+, and MongoDB.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn server:app --reload --port 8000
```

In another terminal:

```powershell
cd frontend
npm ci --legacy-peer-deps
Copy-Item .env.example .env
npm start
```

Open `http://localhost:3000`. See [local setup, configuration and tests](docs/DEVELOPMENT.md). Keep real credentials in ignored `.env` files; never put server secrets in frontend variables.

## License

MIT. Bundled fonts and media retain their respective licenses.
