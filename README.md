# Celebration QR

Create a celebration that feels personal from the first tap to the last photograph. Celebration QR combines a themed entrance, optional PIN, interactive cake, messages, games and a photo album, then shares the experience through a link or QR code.

## What you can make

- Choose from nine memory album styles: Cinematic, Diary, Letters, Polaroid, Movie, Gift, Universe, Museum and Film.
- Personalize colors, typography, cake design, candles, inscription and cake stand.
- Add photographs, captions, stickers, a timeline, a secret note, music, video and a voice message.
- Add scratch cards, flip cards and celebration games.
- Protect a recipient link with a PIN and choose what guests can download or submit.
- Create an offline ZIP keepsake with the bundled celebration player and approved assets.
- Share the published celebration through its URL or QR code.

## Stack

| Area | Technology |
| --- | --- |
| Web app | React 19, React Router, Framer Motion, Three.js, React Three Fiber and Tailwind CSS |
| API | FastAPI, Pydantic and Uvicorn |
| Database | MongoDB through Motor/PyMongo |
| Media | Cloudinary |
| Authentication | JWT, email/password and optional Google OAuth |
| Messaging | Optional Firebase Cloud Messaging and SMTP email |
| Hosting configuration | Render Blueprint in `render.yaml` |

## Repository map

```text
backend/
  server.py                 FastAPI routes, authentication and event workflow
  celebration_export.py     Offline ZIP packaging
  celebration_storage.py    Media ownership and retention helpers
  photo_stickers.py         Local sticker image processing
  test_*.py                 Backend tests
frontend/
  public/scrapbook/         Theme artwork and entrance audio
  scripts/build-offline.cjs Build the bundled offline celebration player
  src/pages/                Landing, creation, recipient, account and admin screens
  src/components/           Cake, entrance, games, media and album experiences
  src/lib/                  Theme, typography, color, auth and data helpers
render.yaml                Hosting service and build configuration
```

## Run locally

Use Python 3.11 or newer, Node.js 20 or newer, and a local MongoDB database. Keep credentials in ignored `.env` files; never commit production keys or database URLs.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create `backend/.env` with local values:

```dotenv
MONGO_URL=mongodb://127.0.0.1:27017
DB_NAME=celebration_qr_local
JWT_SECRET=replace-with-a-long-random-local-secret
ADMIN_EMAIL=admin@local.test
ADMIN_PASSWORD=replace-with-a-local-password
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
OFFLINE_ASSET_ORIGIN=
CORS_ORIGINS=http://localhost:3000
```

Optional integrations can be configured when needed: `GOOGLE_CLIENT_ID`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `GEMINI_API_KEY`, and `FIREBASE_SERVICE_ACCOUNT_JSON`. The API can run without Firebase credentials or SMTP access; features that depend on those services need their own configuration.

AI writing uses Google's current stable `gemini-helium` model by default. Set `GEMINI_MODEL` on the backend only when selecting another supported Gemini API model. Model quotas are managed per Google project and still apply; no model provides unlimited requests.

Start the API from the backend directory:

```powershell
uvicorn server:app --reload --port 8000
```

### 2. Frontend

In a second terminal:

```powershell
cd frontend
npm ci --legacy-peer-deps
```

Create `frontend/.env`:

```dotenv
REACT_APP_BACKEND_URL=http://localhost:8000
REACT_APP_FRONTEND_URL=http://localhost:3000
```

Optional Google and Firebase browser settings can be added using the `REACT_APP_GOOGLE_CLIENT_ID` and `REACT_APP_FIREBASE_*` variables referenced in `frontend/src/lib/firebase.js`.

Run the app:

```powershell
npm start
```

Open `http://localhost:3000`.

### 3. Production build

```powershell
cd frontend
npm run build
```

The build compiles the web application and bundles the shared recipient journey as a single-file-compatible player under `frontend/build/offline/`. The backend export uses that build when available. When the build directory is absent, set `OFFLINE_ASSET_ORIGIN` to an HTTPS static asset origin so the backend can fetch release assets.

## Tests

Run the frontend test suite:

```powershell
cd frontend
npm test -- --watchAll=false
```

Run backend tests:

```powershell
cd backend
python -m unittest discover -v
```

Build the frontend before exercising the ZIP exporter so the local backend can package the generated offline player. A successful unit or local browser test does not verify a hosted deployment or third-party service credentials.

## Configuration reference

| Variable | Used by | Purpose |
| --- | --- | --- |
| `MONGO_URL`, `DB_NAME` | Backend | MongoDB connection and database |
| `JWT_SECRET` | Backend | Signing authentication and guest tokens |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Backend | Optional environment-based admin login |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Backend | Media upload signing and management |
| `OFFLINE_ASSET_ORIGIN` | Backend | HTTPS origin used when packaged player assets are not on disk |
| `CORS_ORIGINS` | Backend | Comma-separated allowed browser origins |
| `GOOGLE_CLIENT_ID` | Backend | Google identity token verification |
| `REACT_APP_BACKEND_URL` | Frontend | API origin, without the `/api` suffix |
| `REACT_APP_FRONTEND_URL` | Frontend | Public web app origin used when sharing |
| `SMTP_*` | Backend | Optional email delivery |
| `GEMINI_API_KEY` | Backend | Optional AI writing integration |
| `GEMINI_MODEL` | Backend | Gemini model ID; defaults to `gemini-helium` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Backend | Optional server-side push notifications |
| `REACT_APP_FIREBASE_*` | Frontend | Optional Firebase web and push configuration |

Use only local or test credentials for local development. Do not put secrets in frontend variables: React environment variables are compiled into browser assets.

## Sharing and privacy

Celebrations can contain personal media and messages. Upload only content you have permission to share, and distribute each link or QR code only to its intended audience. The online PIN gates the recipient experience; anyone with an exported ZIP can open that copy, so share downloaded keepsakes with the same care as the original media. Guest wishes and responses are stored with the celebration and are visible to its creator through the app.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE). Third-party packages and bundled fonts or media keep their respective licenses.
