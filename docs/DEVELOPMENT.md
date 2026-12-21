# Development

## Requirements

- Python 3.11 or newer
- Node.js 20 or newer
- A local MongoDB instance

## Environment

Copy the examples before starting each service:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Set a private random `JWT_SECRET` in `backend/.env`. Add Cloudinary values for real media uploads. AI writing uses `gemini-helium` unless `GEMINI_MODEL` is changed; set `GEMINI_API_KEY` on the backend only. Google API quotas still apply. Optional email and push integrations need their respective credentials.

## Run

Backend:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn server:app --reload --port 8000
```

Frontend, in another terminal:

```powershell
cd frontend
npm ci --legacy-peer-deps
npm start
```

Open `http://localhost:3000`.

## Verify

```powershell
cd frontend
npm test -- --watchAll=false --runInBand
npm run build
```

```powershell
cd backend
python -m unittest discover -v
```

The frontend build also creates the bundled offline player in `frontend/build/offline/`. The exporter can use this local build. If it is absent in a backend-only deployment, configure `OFFLINE_ASSET_ORIGIN` with an HTTPS static asset origin.

## Main code areas

| Area | Location |
| --- | --- |
| API routes and persistence workflow | `backend/server.py` |
| Offline ZIP packaging | `backend/celebration_export.py` |
| Media retention and ownership | `backend/celebration_storage.py` |
| Recipient themes and assets | `frontend/public/scrapbook/` |
| Creator, recipient and account screens | `frontend/src/pages/` |
| Cake, entrance and album experiences | `frontend/src/components/` |
| Shared colors, typography and themes | `frontend/src/lib/` |
| Offline player build | `frontend/scripts/build-offline.cjs` |
| Hosting blueprint | `render.yaml` |

Do not commit local `.env` files, production keys or database URLs. Variables prefixed with `REACT_APP_` are included in browser assets and must not contain server secrets.
