import hashlib
from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Response, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response as StarletteResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import Annotated, List, Optional, Any, Literal
import uuid
import hmac
import celebration_storage as storage
import re
from datetime import datetime, timezone, timedelta

UUID_RE = re.compile(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', re.IGNORECASE)

def safe_uuid(value: str, label: str = "ID") -> str:
    """Validate a UUID string to prevent NoSQL injection."""
    if not UUID_RE.match(value):
        raise HTTPException(status_code=400, detail=f"Invalid {label}")
    return value

def safe_event_id(event_id: str) -> str:
    return safe_uuid(event_id, "event ID")
import cloudinary
import cloudinary.uploader
from jose import JWTError, jwt
from passlib.context import CryptContext
import requests as http_requests
import random
import aiosmtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import json
import httpx
import asyncio
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import firebase_admin
from firebase_admin import credentials as fb_credentials, messaging as fb_messaging

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(name)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)

GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')
GEMINI_MODEL = os.environ.get('GEMINI_MODEL', 'gemini-3.8-flash').strip() or 'gemini-3.8-flash'

# ─── Firebase Admin SDK init ──────────────────────────────────────────────────
# Expects FIREBASE_SERVICE_ACCOUNT_JSON env var containing the full JSON string
# of the service account key downloaded from Firebase Console.
_firebase_initialized = False
def _init_firebase():
    global _firebase_initialized
    if _firebase_initialized:
        return True
    # Support both env var names
    sa_json = os.environ.get('FIREBASE_SERVICE_ACCOUNT_JSON') or os.environ.get('FIREBASE_CREDENTIALS', '')
    if not sa_json:
        return False
    try:
        sa_dict = json.loads(sa_json)
        cred = fb_credentials.Certificate(sa_dict)
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred)
        _firebase_initialized = True
        return True
    except Exception as e:
        logging.getLogger(__name__).warning(f'Firebase Admin init failed: {e}')
        return False

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Cloudinary
cloudinary.config(
    cloud_name=os.environ.get('CLOUDINARY_CLOUD_NAME'),
    api_key=os.environ.get('CLOUDINARY_API_KEY'),
    api_secret=os.environ.get('CLOUDINARY_API_SECRET'),
    secure=True
)
cloudinary_upload_executor = ThreadPoolExecutor(max_workers=3, thread_name_prefix="cloudinary-upload")

# Auth config
JWT_SECRET = os.environ.get('JWT_SECRET')
if not JWT_SECRET:
    raise RuntimeError('JWT_SECRET env var is not set — refusing to start with a weak default')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRE_DAYS = 30
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', '')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', '')
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', '')

# Email config for OTP
SMTP_HOST = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
SMTP_PORT = int(os.environ.get('SMTP_PORT', '587'))
SMTP_USER = os.environ.get('SMTP_USER', ADMIN_EMAIL)
SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')

# OTP storage (in-memory, expires in 10 min)
otp_store = {}

def _cleanup_otp_store():
    """Remove expired OTPs to prevent unbounded memory growth."""
    now = datetime.now(timezone.utc)
    expired = [k for k, v in otp_store.items() if now > v['expires']]
    for k in expired:
        del otp_store[k]

# ─── Free tier limits ────────────────────────────────────────────────────────
STANDARD_MEMORY_THEMES = {"polaroid", "diary"}
FREE_PHOTO_LIMIT = 4
PREMIUM_PHOTO_LIMIT = 25
FREE_GAMES = ["balloon_pop"]

pwd_context = CryptContext(schemes=['bcrypt'], deprecated='auto')
security = HTTPBearer(auto_error=False)

# ─── Rate Limiter ─────────────────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address)

app = FastAPI()
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ─── Security Headers Middleware ──────────────────────────────────────────────
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        if request.headers.get("authorization") or request.url.path.startswith(("/api/auth/", "/api/events")):
            response.headers["Cache-Control"] = "no-store"
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['X-XSS-Protection'] = '1; mode=block'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        response.headers['Permissions-Policy'] = 'geolocation=(), microphone=(self), camera=()'
        response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
        response.headers['Content-Security-Policy'] = (
            "default-src 'self'; "
            "script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline' https://www.gstatic.com; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src 'self' data: https://fonts.gstatic.com; "
            "img-src 'self' data: blob: https://res.cloudinary.com https://lh3.googleusercontent.com; "
            "media-src 'self' https://res.cloudinary.com; "
            "connect-src 'self' https:; "
            "frame-ancestors 'none';"
        )
        return response

app.add_middleware(SecurityHeadersMiddleware)
api_router = APIRouter(prefix="/api")

# --- Auth Helpers ---
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_token(data: dict) -> str:
    payload = data.copy()
    payload['exp'] = datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRE_DAYS)
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

# ─── Immutable role fields — never trust JWT role alone, always verify from DB ─
ASYNC_ADMIN_ID = "admin"  # synthetic admin — not in DB

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    # JWT Tampering fix: re-verify role from DB for every non-admin request.
    # The synthetic admin account (id="admin") is never stored in DB — verify
    # it by matching ADMIN_EMAIL from env, not from the token itself.
    user_id = payload.get("id")
    claimed_role = payload.get("role", "user")

    if user_id == ASYNC_ADMIN_ID:
        # Must match the server-side ADMIN_EMAIL — cannot be spoofed via token
        if not ADMIN_EMAIL or payload.get("email", "").lower() != ADMIN_EMAIL.lower():
            raise HTTPException(status_code=403, detail="Forbidden")
        payload["role"] = "admin"  # enforce, don't trust token
        return payload

    # For regular users: fetch role from DB — prevents JWT role tampering
    db_user = await db.users.find_one({"id": user_id}, {"_id": 0, "role": 1, "email": 1})
    if not db_user:
        raise HTTPException(status_code=401, detail="User not found")

    # Mass assignment / role manipulation fix: always use DB role, never token role
    db_role = db_user.get("role", "user")
    if db_role == "admin" and user_id != ASYNC_ADMIN_ID:
        # Regular DB users must never have role=admin — strip it
        db_role = "user"
        await db.users.update_one({"id": user_id}, {"$set": {"role": "user"}})
        logger.warning(f"Stripped illegal admin role from user {user_id}")

    payload["role"] = db_role  # overwrite whatever was in the token
    return payload

async def get_optional_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not credentials:
        return None
    try:
        return await get_current_user(credentials)
    except HTTPException:
        return None

# ─── Reusable admin guard dependency ─────────────────────────────────────────
async def require_admin(current_user=Depends(get_current_user)):
    """Dependency that enforces admin role — use instead of inline role checks."""
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return current_user

# --- Auth Models ---
class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str

class LoginRequest(BaseModel):
    email: str
    password: str

class GoogleAuthRequest(BaseModel):
    token: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str

class AuthResponse(BaseModel):
    token: str
    user: dict

# --- Theme definitions ---
THEMES = {
    "neon_cyber": {"name": "Neon Cyber", "category": "boys", "primary": "#00D4FF", "secondary": "#8B5CF6", "bg": "#0A0A1A"},
    "royal_gold": {"name": "Royal Gold", "category": "boys", "primary": "#FFD700", "secondary": "#1A1A2E", "bg": "#0D0D0D"},
    "gaming_rgb": {"name": "Gaming RGB", "category": "boys", "primary": "#FF0080", "secondary": "#00FF88", "bg": "#0F0F23"},
    "kaacha_mango": {"name": "Kaacha Mango", "category": "boys", "primary": "#6DBE45", "secondary": "#F4C430", "bg": "#1A2A0A"},
    "minimal_dark": {"name": "Minimal Dark", "category": "boys", "primary": "#FFFFFF", "secondary": "#64748B", "bg": "#18181B"},
    "pink_pastel": {"name": "Pink Pastel", "category": "girls", "primary": "#FF69B4", "secondary": "#FFB6C1", "bg": "#FFF0F5"},
    "floral_elegant": {"name": "Floral Elegant", "category": "girls", "primary": "#E8B4BC", "secondary": "#98D8C8", "bg": "#FDF5E6"},
    "glitter_party": {"name": "Glitter Party", "category": "girls", "primary": "#FF1493", "secondary": "#FFD700", "bg": "#1A0A1A"},
    "cute_cartoon": {"name": "Cute Cartoon", "category": "girls", "primary": "#FF6B6B", "secondary": "#4ECDC4", "bg": "#FFF5EE"},
    "kaacha_mango_girls": {"name": "Kaacha Mango", "category": "girls", "primary": "#7EC850", "secondary": "#FFC300", "bg": "#F0F8E8"},
    "romantic_red": {"name": "Romantic Red", "category": "anniversary", "primary": "#DC143C", "secondary": "#8B0000", "bg": "#1A0A0A"},
    "golden_love": {"name": "Golden Love", "category": "anniversary", "primary": "#DAA520", "secondary": "#8B4513", "bg": "#0D0D0D"},
    "memory_lane": {"name": "Memory Lane", "category": "anniversary", "primary": "#D2691E", "secondary": "#8B7355", "bg": "#FAF0E6"},
    "sunset_love": {"name": "Sunset Love", "category": "anniversary", "primary": "#FF6347", "secondary": "#FF8C00", "bg": "#1A0F0A"}
}

# --- Event Models ---
class PhotoItem(BaseModel):
    width: Optional[int] = Field(None, gt=0)
    height: Optional[int] = Field(None, gt=0)
    sticker_width: Optional[int] = Field(None, gt=0)
    sticker_height: Optional[int] = Field(None, gt=0)
    sticker_url: Optional[str] = None
    keep_original: bool = False
    url: str
    caption: Optional[str] = None

class TimelineItem(BaseModel):
    year: str
    title: str
    description: str
    image_url: Optional[str] = None

# --- Games Config Models ---
# Designed to be forward-compatible: new games only need a new key in games_config dict.
# Each game entry: { enabled, order, difficulty, settings: {...game-specific fields} }
class GameSettings(BaseModel):
    """Generic per-game settings bag. Accepts any keys for forward compatibility."""
    model_config = ConfigDict(extra="allow")

class GameEntry(BaseModel):
    """Configuration for one game in the journey."""
    model_config = ConfigDict(extra="allow")
    enabled: bool = False
    order: int = 0  # lower = earlier in journey
    difficulty: Optional[str] = None  # easy | medium | hard
    settings: Optional[dict] = None   # game-specific blob

MemoryTheme = Literal["cinematic", "film", "letters", "polaroid", "gift", "movie", "universe", "museum", "diary"]


class ScratchCard(BaseModel):
    front: str = Field(min_length=1, max_length=160)
    back: str = Field(min_length=1, max_length=1000)


class TextStyle(BaseModel):
    fontFamily: str = Field("", pattern=r"^[A-Za-z0-9 '\-]{0,80}$")
    fontSize: str = Field("", pattern=r"^(?:[0-9.]+(?:px|rem|em|%)|)$")
    fontWeight: str = Field("", pattern=r"^(?:[1-9]00|normal|bold|)$")
    color: str = Field("",pattern=r"^(?:#[a-fA-F0-9]{3,8}|)$")
    textAlign: str = Field("",pattern=r"^(?:left|right|center|justify|)$")
    letterSpacing: str = Field("",pattern=r"^(?:-?[0-9.]+(?:px|em|rem)|normal|)$")
    lineHeight: str = Field("",pattern=r"^(?:[0-9.]+|normal|)$")
    italic: bool = False
    underline: bool = False
    textShadow: bool = False
    textOutline: bool = False


TextSlots = dict[Literal["heading","name","message","caption","opening","password","final"], TextStyle]


class DownloadPolicy(BaseModel):
    recipients: bool = False
    media_rights: bool = False
    include_audio: bool = False


HexColor = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]
ColorOverrides = dict[Literal["primary","secondary","accent","background","heading","text","caption","decoration","button","border","frosting","candle","particle","lighting","ambientLighting","glow","cakeDecoration","atmosphere"], HexColor]

class CakeSettings(BaseModel):
    design: Optional[Literal["botanical","rose","berry","ribbon","gilded","celestial","chocolate","gala","noir"]] = None
    color: Optional[HexColor] = None
    candles: int = Field(5, ge=1, le=12)
    stand: Optional[Literal["porcelain","brass","glass"]] = None
    standColor: Optional[HexColor] = None
    decoration: Literal["signature","flowers","berries","chocolate","stars","ribbon"] = "signature"
    cut: Literal["serve","slow"] = "serve"
    message: str = Field("", max_length=120)
    font: str = Field("", pattern=r"^[A-Za-z0-9 '\-]{0,80}$")
    music: bool = True
    sound: bool = True


class EventCreate(BaseModel):
    pacing: Optional[Literal["quick","cinematic","relaxed"]] = None
    sender_name: Optional[str] = Field(None, max_length=80)
    welcome_message: Optional[str] = Field(None,max_length=1600)
    color_overrides: ColorOverrides = Field(default_factory=dict)
    cake: CakeSettings = Field(default_factory=CakeSettings)
    typography: TextSlots = Field(default_factory=dict)
    voice_message_url: Optional[str] = None
    download_policy: DownloadPolicy = Field(default_factory=DownloadPolicy)
    upload_scope: Optional[uuid.UUID] = None
    publication_quote: Optional[str] = None
    person_name: str
    occasion_type: str
    custom_occasion: Optional[str] = None
    event_date: str
    theme: str
    photos: List[PhotoItem] = []
    video_url: Optional[str] = None
    special_note: Optional[str] = None
    song_url: Optional[str] = None
    custom_background_url: Optional[str] = None
    custom_font: Optional[str] = None
    timeline: List[TimelineItem] = []
    easter_egg_message: Optional[str] = None
    lock_pin: Optional[str] = None
    lock_hint: Optional[str] = None
    memory_theme: Optional[MemoryTheme] = None
    scratch_cards: List[ScratchCard] = Field(default_factory=list, max_length=6)
    flip_cards: List[str] = []
    # games_config: dict keyed by game_id -> GameEntry dict
    # Example: { "lucky_gift": {"enabled": true, "order": 1, "settings": {"box_count": 9}} }
    games_config: Optional[dict] = None

class Event(BaseModel):
    pacing: Optional[Literal["quick","cinematic","relaxed"]] = None
    sender_name: Optional[str] = Field(None, max_length=80)
    welcome_message: Optional[str] = Field(None,max_length=1600)
    color_overrides: ColorOverrides = Field(default_factory=dict)
    cake: CakeSettings = Field(default_factory=CakeSettings)
    typography: TextSlots = Field(default_factory=dict)
    voice_message_url: Optional[str] = None
    download_policy: DownloadPolicy = Field(default_factory=DownloadPolicy)
    upload_scope: Optional[uuid.UUID] = None
    expires_at: Optional[datetime] = None
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    person_name: str
    occasion_type: str
    custom_occasion: Optional[str] = None
    event_date: str
    theme: str
    photos: List[PhotoItem] = []
    video_url: Optional[str] = None
    special_note: Optional[str] = None
    song_url: Optional[str] = None
    custom_background_url: Optional[str] = None
    custom_font: Optional[str] = None
    timeline: List[TimelineItem] = []
    easter_egg_message: Optional[str] = None
    lock_pin: Optional[str] = None
    lock_hint: Optional[str] = None
    memory_theme: Optional[MemoryTheme] = None
    scratch_cards: List[ScratchCard] = Field(default_factory=list, max_length=6)
    flip_cards: List[str] = []
    games_config: Optional[dict] = None
    user_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    view_count: int = 0

class EventUpdate(BaseModel):
    pacing: Optional[Literal["quick","cinematic","relaxed"]] = None
    sender_name: Optional[str] = Field(None, max_length=80)
    welcome_message: Optional[str] = Field(None,max_length=1600)
    color_overrides: Optional[ColorOverrides] = None
    cake: Optional[CakeSettings] = None
    typography: Optional[TextSlots] = None
    voice_message_url: Optional[str] = None
    download_policy: Optional[DownloadPolicy] = None
    person_name: Optional[str] = None
    occasion_type: Optional[str] = None
    custom_occasion: Optional[str] = None
    event_date: Optional[str] = None
    theme: Optional[str] = None
    photos: Optional[List[PhotoItem]] = None
    video_url: Optional[str] = None
    special_note: Optional[str] = None
    song_url: Optional[str] = None
    custom_background_url: Optional[str] = None
    custom_font: Optional[str] = None
    timeline: Optional[List[TimelineItem]] = None
    easter_egg_message: Optional[str] = None
    lock_pin: Optional[str] = None
    lock_hint: Optional[str] = None
    memory_theme: Optional[MemoryTheme] = None
    scratch_cards: Optional[List[ScratchCard]] = Field(default=None, max_length=6)
    flip_cards: Optional[List[str]] = None
    games_config: Optional[dict] = None

class FileUploadResponse(BaseModel):
    url: str
    path: str
    size: int

# ─── Notification helper ─────────────────────────────────────────────────────
async def create_notification(user_id: str, title: str, message: str, notif_type: str = "system"):
    notif = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "title": title,
        "message": message,
        "type": notif_type,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "is_read": False,
    }
    await db.notifications.insert_one(notif)

# ─── Premium helper ───────────────────────────────────────────────────────────
async def is_premium(user_id: str) -> bool:
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        return False
    if not user.get("premium_active"):
        return False
    if user.get("premium_type") == "lifetime":
        return True
    expiry = user.get("premium_expiry_date")
    if expiry:
        exp_dt = datetime.fromisoformat(expiry) if isinstance(expiry, str) else expiry
        if exp_dt.tzinfo is None:
            exp_dt = exp_dt.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > exp_dt:
            await db.users.update_one({"id": user_id}, {"$set": {"premium_active": False}})
            await create_notification(user_id, "Premium Expired", "Your Premium membership has expired.", "premium")
            return False
    return True

# ─── Password strength validator ─────────────────────────────────────────────
PASSWORD_MIN_LEN = 8

def validate_password_strength(password: str) -> None:
    if len(password) < PASSWORD_MIN_LEN:
        raise HTTPException(status_code=400, detail=f"Password must be at least {PASSWORD_MIN_LEN} characters")
    if not re.search(r'[A-Za-z]', password):
        raise HTTPException(status_code=400, detail="Password must contain at least one letter")
    if not re.search(r'\d', password):
        raise HTTPException(status_code=400, detail="Password must contain at least one number")

# ─── Email validator ──────────────────────────────────────────────────────────
EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')

def validate_email(email: str) -> str:
    email = email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Invalid email address")
    if len(email) > 254:
        raise HTTPException(status_code=400, detail="Email too long")
    return email

# --- Auth Routes ---
@api_router.post("/auth/register")
@limiter.limit("10/minute")
async def register(request: Request, body: RegisterRequest):
    email = validate_email(body.email)
    validate_password_strength(body.password)
    name = str(body.name).strip()[:100]
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    # Unauthorized Admin Creation fix: role is ALWAYS hardcoded to "user" on register
    user = {
        "id": str(uuid.uuid4()),
        "name": name,
        "email": email,
        "password": hash_password(body.password),
        "role": "user",  # immutable — cannot be set by client
        "premium_active": False,
        "premium_type": None,
        "premium_start_date": None,
        "premium_expiry_date": None,
        "vip_friend": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    token = create_token({"id": user["id"], "email": user["email"], "name": user["name"], "role": "user"})
    logger.info(f"New user registered: {email}")
    return {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"], "role": "user"}}

@api_router.post("/auth/login")
@limiter.limit("10/minute")
async def login(request: Request, body: LoginRequest):
    # Check admin — verified against server-side env vars only, never DB role
    if body.email.lower() == ADMIN_EMAIL.lower() and ADMIN_EMAIL and body.password == ADMIN_PASSWORD:
        token = create_token({"id": "admin", "email": ADMIN_EMAIL, "name": "Admin", "role": "admin"})
        logger.info(f"Admin login from {request.client.host}")
        return {"token": token, "user": {"id": "admin", "name": "Admin", "email": ADMIN_EMAIL, "role": "admin"}}
    # Check regular user
    user = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.get("password"):
        raise HTTPException(status_code=401, detail="Please sign in with Google")
    if not verify_password(body.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    # Role from DB only — never from request body or token
    safe_role = "user"  # regular users can never be admin via login
    token = create_token({"id": user["id"], "email": user["email"], "name": user["name"], "role": safe_role})
    logger.info(f"User login: {user['email']}")
    return {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"], "role": safe_role}}

@api_router.post("/auth/google")
@limiter.limit("10/minute")
async def google_auth(request: Request, body: GoogleAuthRequest):
    try:
        GOOGLE_TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo"
        resp = http_requests.get(GOOGLE_TOKEN_INFO_URL, params={"id_token": body.token}, timeout=10)
        info = resp.json()
        if "error" in info or "email" not in info:
            raise HTTPException(status_code=401, detail="Invalid Google token")
        email = info["email"].lower()
        name = info.get("name", email.split("@")[0])[:100]
        # Synthetic admin — never store in DB, always return id="admin"
        if ADMIN_EMAIL and email == ADMIN_EMAIL.lower():
            token = create_token({"id": "admin", "email": ADMIN_EMAIL, "name": "Admin", "role": "admin"})
            return {"token": token, "user": {"id": "admin", "name": "Admin", "email": ADMIN_EMAIL, "role": "admin"}}
        user = await db.users.find_one({"email": email}, {"_id": 0})
        if not user:
            user = {"id": str(uuid.uuid4()), "name": name, "email": email, "password": "", "role": "user", "created_at": datetime.now(timezone.utc).isoformat()}
            await db.users.insert_one(user)
        token = create_token({"id": user["id"], "email": email, "name": name, "role": "user"})
        return {"token": token, "user": {"id": user["id"], "name": name, "email": email, "role": "user"}}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Google authentication failed")

@api_router.get("/auth/me")
async def get_me(current_user=Depends(get_current_user)):
    # Admin is not stored in MongoDB — return a synthetic full profile
    if current_user.get("role") == "admin":
        return {
            "id": "admin",
            "name": "Admin",
            "email": current_user["email"],
            "role": "admin",
            "premium_active": True,
            "vip_friend": True,
            "premium_type": "lifetime",
            "premium_expiry_date": None,
        }
    user = await db.users.find_one({"id": current_user["id"]}, {"_id": 0, "password": 0})
    if user:
        user["premium_active"] = await is_premium(current_user["id"])
        return user
    return current_user

# Forgot password - send OTP
@api_router.post("/auth/forgot-password")
@limiter.limit("5/minute")
async def forgot_password(request: Request, body: ForgotPasswordRequest):
    user = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Email not found")
    
    otp = str(random.randint(100000, 999999))
    _cleanup_otp_store()
    otp_store[body.email.lower()] = {"otp": otp, "expires": datetime.now(timezone.utc) + timedelta(minutes=10)}
    
    # Send email
    try:
        msg = MIMEMultipart()
        msg['From'] = SMTP_USER
        msg['To'] = body.email.lower()
        msg['Subject'] = 'Reset Your Password - Celebration QR'
        
        html = f"""
        <html>
          <body style="font-family: Arial, sans-serif; padding: 20px; background: #f5f5f5;">
            <div style="max-width: 500px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px;">
              <h2 style="color: #D4AF37;">Reset Your Password</h2>
              <p>Your OTP code is:</p>
              <h1 style="color: #0A0F1F; letter-spacing: 5px; font-size: 32px;">{otp}</h1>
              <p style="color: #666;">This code expires in 10 minutes.</p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
              <p style="color: #999; font-size: 12px;">If you didn't request this, ignore this email.</p>
            </div>
          </body>
        </html>
        """
        msg.attach(MIMEText(html, 'html'))
        
        await aiosmtplib.send(
            msg,
            hostname=SMTP_HOST,
            port=SMTP_PORT,
            username=SMTP_USER,
            password=SMTP_PASSWORD,
            start_tls=True
        )
        return {"message": "OTP sent to your email"}
    except Exception as e:
        logger.error(f"Email send error: {e}")
        raise HTTPException(status_code=500, detail="Failed to send OTP email")

# Reset password with OTP
@api_router.post("/auth/reset-password")
@limiter.limit("5/minute")
async def reset_password(request: Request, body: ResetPasswordRequest):
    email = body.email.lower()
    stored = otp_store.get(email)
    
    if not stored:
        raise HTTPException(status_code=400, detail="OTP not found or expired")
    
    if datetime.now(timezone.utc) > stored['expires']:
        del otp_store[email]
        raise HTTPException(status_code=400, detail="OTP expired")
    
    # Brute-force guard: max 5 attempts per OTP
    attempts = stored.get('attempts', 0)
    if attempts >= 5:
        del otp_store[email]
        raise HTTPException(status_code=400, detail="Too many attempts. Request a new OTP.")
    if stored['otp'] != body.otp:
        otp_store[email]['attempts'] = attempts + 1
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    # Update password
    result = await db.users.update_one(
        {"email": email},
        {"$set": {"password": hash_password(body.new_password)}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")

    del otp_store[email]
    return {"message": "Password reset successfully"}

# --- Profile ---
@api_router.get("/profile")
async def get_profile(current_user=Depends(get_current_user)):
    if current_user.get("role") == "admin":
        return {"id": "admin", "name": "Admin", "email": current_user["email"], "role": "admin", "premium_active": True, "vip_friend": True}
    user = await db.users.find_one({"id": current_user["id"]}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user["premium_active"] = await is_premium(current_user["id"])
    return user

@api_router.put("/profile")
async def update_profile(body: dict, current_user=Depends(get_current_user)):
    if current_user.get("role") == "admin":
        raise HTTPException(status_code=400, detail="Admin profile cannot be edited")
    # Mass Assignment fix: strict allowlist — role, premium_active, vip_friend etc. are blocked
    allowed = {"name", "mobile", "bio", "avatar_url"}
    update_data = {k: v for k, v in body.items() if k in allowed}
    if not update_data:
        raise HTTPException(status_code=400, detail="Nothing to update")
    # Sanitise field lengths
    if "name" in update_data:
        update_data["name"] = str(update_data["name"])[:100].strip()
    if "mobile" in update_data:
        update_data["mobile"] = str(update_data["mobile"])[:20].strip()
    if "bio" in update_data:
        update_data["bio"] = str(update_data["bio"])[:200].strip()
    if "avatar_url" in update_data:
        url = str(update_data["avatar_url"])[:500]
        # Strict SSRF protection: only allow Cloudinary URLs for avatars
        if url and not url.startswith("https://res.cloudinary.com/"):
            raise HTTPException(status_code=400, detail="Avatar must be a Cloudinary URL")
        update_data["avatar_url"] = url
    await db.users.update_one({"id": current_user["id"]}, {"$set": update_data})
    user = await db.users.find_one({"id": current_user["id"]}, {"_id": 0, "password": 0})
    return user
@api_router.get("/")
async def root():
    return {"message": "Celebration QR Experience API"}

@api_router.get("/ping")
async def ping():
    """Lightweight keep-alive endpoint — no DB hit, instant response."""
    return {"status": "ok", "ts": datetime.now(timezone.utc).isoformat()}

@api_router.get("/themes")
async def get_themes():
    return THEMES

# --- Maintenance ---
@api_router.get("/admin/maintenance")
async def get_maintenance():
    doc = await db.settings.find_one({"key": "maintenance"}, {"_id": 0})
    return {"maintenance": doc["value"] if doc else False}

@api_router.post("/admin/maintenance")
async def set_maintenance(body: dict, current_user=Depends(require_admin)):
    value = bool(body.get("maintenance", False))
    await db.settings.update_one({"key": "maintenance"}, {"$set": {"key": "maintenance", "value": value}}, upsert=True)
    return {"maintenance": value}

# --- Upload Signature (for direct browser upload) ---
@api_router.get("/upload/signature")
async def upload_signature(folder: str = "uploads", scope: Optional[uuid.UUID] = None, current_user=Depends(get_current_user)):
    import hashlib, time
    ALLOWED = ['photos', 'videos', 'voice', 'songs', 'avatars', 'game_assets']
    if folder not in ALLOWED:
        raise HTTPException(status_code=400, detail="Invalid folder")
    await storage.register_folder(db,current_user["id"],scope,folder)
    timestamp = int(time.time())
    cloud_folder = f"celebration-qr/{folder}"
    if folder != "avatars":
        cloud_folder += "/" + current_user["id"] + ("/" + str(scope) if scope else "")
    params = f"folder={cloud_folder}&timestamp={timestamp}"
    signature = hashlib.sha256(f"{params}{os.environ.get('CLOUDINARY_API_SECRET')}".encode()).hexdigest()
    return {
        "signature": signature,
        "timestamp": timestamp,
        "folder": cloud_folder,
        "api_key": os.environ.get('CLOUDINARY_API_KEY'),
        "cloud_name": os.environ.get('CLOUDINARY_CLOUD_NAME'),
    }

def verify_image(data):
    from PIL import Image
    from io import BytesIO
    try:
        with Image.open(BytesIO(data)) as image:
            if image.width * image.height > 32_000_000:
                raise HTTPException(413, "Image exceeds 32 megapixels.")
            image.verify()
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise HTTPException(400, "Choose a valid image file.")


# --- Upload --- (authentication required)
@api_router.post("/upload", response_model=FileUploadResponse)
async def upload_file(file: UploadFile = File(...), folder: str = "uploads", current_user=Depends(get_current_user)):
    ALLOWED_FOLDERS = ['photos', 'videos', 'voice', 'songs', 'avatars', 'game_assets', 'uploads']
    if folder not in ALLOWED_FOLDERS:
        raise HTTPException(status_code=400, detail="Invalid folder")
    ALLOWED_MIME_PREFIXES = ('image/', 'video/', 'audio/')
    MAX_SIZE = 50 * 1024 * 1024  # 50 MB
    if file.content_type and not any(file.content_type.startswith(p) for p in ALLOWED_MIME_PREFIXES):
        raise HTTPException(status_code=400, detail="File type not allowed")
    try:
        # Read at most one byte beyond the limit so oversized multipart uploads
        # cannot force an unbounded second in-memory copy before rejection.
        data = await file.read(MAX_SIZE + 1)
        if len(data) > MAX_SIZE:
            raise HTTPException(status_code=413, detail="File too large (max 50 MB)")
        resource_type = "video" if file.content_type and file.content_type.startswith(("video", "audio")) else "image"
        if folder in {"photos", "game_assets", "avatars"}:
            if resource_type != "image":
                raise HTTPException(400, "This folder only accepts images.")
            await asyncio.to_thread(verify_image, data)
        # Cloudinary's Python SDK is synchronous. Running it on the async request
        # thread stalls unrelated API requests (including PIN verification) for
        # the full duration of a media upload.
        upload = partial(
            cloudinary.uploader.upload,
            data,
            folder=f"celebration-qr/{folder}/{current_user['id']}",
            resource_type=resource_type,
        )
        result = await asyncio.get_running_loop().run_in_executor(cloudinary_upload_executor, upload)
        return FileUploadResponse(url=result["secure_url"], path=result["public_id"], size=result.get("bytes", len(data)))
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Upload failed (%s)", type(e).__name__)
        raise HTTPException(status_code=500, detail="Upload failed")

def check_album(premium, photos, theme):
    limit = PREMIUM_PHOTO_LIMIT if premium else FREE_PHOTO_LIMIT
    if photos is not None and len(photos) > limit:
        raise HTTPException(status_code=403, detail=f"Your plan allows up to {limit} photographs.")
    if theme and not premium and theme not in STANDARD_MEMORY_THEMES:
        raise HTTPException(status_code=403, detail="Choose Cinematic Diary or Polaroid Memories, or upgrade for this theme.")


def check_media_plan(premium, video_url, games, existing=None):
    existing = existing or {}
    if video_url and not premium and video_url != existing.get("video_url"):
        raise HTTPException(403, "Video uploads are available for Premium members.")
    previous = existing.get("games_config") or {}
    for game_id, config in (games or {}).items():
        if not isinstance(config, dict):
            raise HTTPException(422, "Invalid game configuration.")
        if not premium and game_id not in FREE_GAMES and config.get("enabled") and config != previous.get(game_id):
            raise HTTPException(403, "This game is available for Premium members.")


sticker_workers = asyncio.Semaphore(2)


@api_router.post("/photos/sticker")
async def photo_sticker(scope: Optional[uuid.UUID] = None, file: UploadFile = File(...), current_user=Depends(get_current_user)):
    from hashlib import sha256
    from photo_stickers import prepare_sticker
    data = await file.read(10 * 1024 * 1024 + 1)
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Sticker processing supports files up to 10 MB.")
    await storage.register_folder(db,current_user["id"],scope,"stickers")
    cache_id = current_user["id"] + ("/"+str(scope) if scope else "") + "/v2/" + sha256(data).hexdigest()
    async with sticker_workers:
        cached = await db.photo_stickers.find_one({"_id": cache_id})
        if cached:
            return cached["result"]
        result, derivative = await asyncio.to_thread(prepare_sticker, data)
        if derivative:
            upload = await asyncio.to_thread(cloudinary.uploader.upload, derivative,
                public_id="celebration-qr/stickers/" + cache_id, resource_type="image", overwrite=False)
            result["sticker_url"] = upload["secure_url"]
        await db.photo_stickers.update_one({"_id": cache_id}, {"$set": {"user_id": current_user["id"], "result": result}}, upsert=True)
        return result


def check_media_owner(doc, owner, existing=None):
    known=storage.resources(existing or {})
    for key,item in storage.resources(doc).items():
        if key not in known and item["public_id"].split("/")[2] != owner:
            raise HTTPException(403,"This upload does not belong to the creator.")


@api_router.get("/publication-window")
async def publication_window(current_user=Depends(get_current_user)):
    stamp=storage.now()
    quote=jwt.encode({"sub":current_user["id"],"aud":"publication","created":stamp.isoformat(),
        "exp":stamp+timedelta(minutes=10)},JWT_SECRET,algorithm=JWT_ALGORITHM)
    return {"quote":quote,"expires_at":(stamp+storage.LIFETIME).isoformat()}


# --- Event CRUD ---
@api_router.post("/events", response_model=Event)
async def create_event(input: EventCreate, current_user=Depends(get_current_user)):
    # Admin can always create; only block regular users during maintenance
    if current_user["role"] != "admin":
        doc = await db.settings.find_one({"key": "maintenance"}, {"_id": 0})
        if doc and doc.get("value"):
            raise HTTPException(status_code=503, detail="maintenance")

    user_premium = current_user["role"] == "admin" or await is_premium(current_user["id"])

    check_album(user_premium, input.photos, input.memory_theme)
    check_media_plan(user_premium, input.video_url, input.games_config)
    stamp=storage.now()
    if input.publication_quote:
        try:
            quote=jwt.decode(input.publication_quote,JWT_SECRET,audience="publication",algorithms=[JWT_ALGORITHM])
            if quote["sub"]!=current_user["id"]:raise JWTError()
            stamp=storage.utc(quote["created"])
        except JWTError:
            raise HTTPException(409,"Refresh the publication date before creating this celebration.")
    check_media_owner(input.model_dump(),current_user["id"])
    event = Event(**input.model_dump(exclude={"publication_quote"}),user_id=current_user["id"],created_at=stamp,expires_at=stamp+storage.LIFETIME)
    doc = event.model_dump()
    doc['upload_scope'] = str(event.upload_scope) if event.upload_scope else None
    doc['expires_at'] = event.expires_at.isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    if event.upload_scope:
        try:
            await db.upload_scopes.update_one({"_id":current_user["id"]+"/"+str(event.upload_scope),"event_id":{"$exists":False},"retired":{"$ne":True}},
                {"$set":{"event_id":event.id},"$setOnInsert":{"owner":current_user["id"],"scope":str(event.upload_scope),"created_at":stamp.isoformat()}},upsert=True)
        except storage.DuplicateKeyError:
            raise HTTPException(409,"This upload session has already been used.")
    try:
        await db.events.insert_one(doc)
    except Exception:
        if event.upload_scope and not await db.events.find_one({"id":event.id},{"_id":1}):
            await db.upload_scopes.update_one({"event_id":event.id},{"$unset":{"event_id":""}})
        raise
    return event

@api_router.get("/events", response_model=List[Event])
async def get_events(current_user=Depends(get_current_user)):
    query = {} if current_user["role"] == "admin" else {"user_id": current_user["id"]}
    projection = {"_id": 0}
    events = await db.events.find(query, projection).to_list(1000)
    events=[event for event in events if not storage.expired(event)]
    for event in events:
        event["expires_at"]=storage.deadline(event)
        if isinstance(event.get('created_at'), str):
            event['created_at'] = datetime.fromisoformat(event['created_at'])
        if isinstance(event.get('updated_at'), str):
            event['updated_at'] = datetime.fromisoformat(event['updated_at'])
    return events

class EntrancePin(BaseModel):
    pin: str = Field(default="", max_length=64)


def entrance_metadata(event):
    styles={key:value for key,value in (event.get("typography") or {}).items() if key in ("opening","password")}
    names = {} if event.get("lock_pin") else {
        key: event[key] for key in ("person_name", "sender_name") if event.get(key)
    }
    return {**names, **{key:event[key] for key in ("theme","color_overrides") if event.get(key)},**({"typography":styles} if styles else {}),"id": event["id"], "memory_theme": event.get("memory_theme") or "polaroid",
            "locked": bool(event.get("lock_pin")), "hint": event.get("lock_hint") or ""}


def guest_content(event):
    return {k: v for k, v in event.items() if k not in {"_id", "lock_pin", "lock_hint", "user_id"}}


def guest_signing_key(event):
    # A PIN change invalidates response grants. Guest grants cannot sign account credentials.
    return hmac.digest(JWT_SECRET.encode(), ("guest/" + event["id"] + "/" + (event.get("lock_pin") or "")).encode(), "sha256")


@api_router.get("/events/{event_id}/entrance")
async def guest_entrance(event_id: str, response: Response):
    event = await storage.active(db,safe_event_id(event_id))
    response.headers["Cache-Control"] = "no-store"
    return entrance_metadata(event)


@api_router.post("/events/{event_id}/open")
@limiter.limit("12/minute", key_func=lambda request: get_remote_address(request) + "/" + request.path_params["event_id"])
async def open_celebration(event_id: str, body: EntrancePin, request: Request, response: Response):
    event = await storage.active(db,safe_event_id(event_id))
    grant = None
    if event.get("lock_pin"):
        if not hmac.compare_digest(str(event["lock_pin"]).encode(), body.pin.encode()):
            raise HTTPException(status_code=403, detail="Incorrect PIN")
    if event.get("lock_pin") or (event.get("download_policy") or {}).get("recipients"):
        grant = jwt.encode({"aud": "guest-response", "sub": event_id,
                            "exp": datetime.now(timezone.utc) + timedelta(hours=24)},
                           guest_signing_key(event), algorithm=JWT_ALGORITHM)
    response.headers["Cache-Control"] = "no-store"
    await db.events.update_one({"id": event_id}, {"$inc": {"view_count": 1}})
    return {"event": guest_content(event), "grant": grant}


@api_router.get("/events/{event_id}")
async def get_event(event_id: str, response: Response):
    event = await storage.active(db,safe_event_id(event_id))
    response.headers["Cache-Control"] = "no-store"
    if event.get("lock_pin"):
        return entrance_metadata(event)
    await db.events.update_one({"id": event_id}, {"$inc": {"view_count": 1}})
    return guest_content(event)

@api_router.put("/events/{event_id}", response_model=Event)
async def update_event(event_id: str, input: EventUpdate, current_user=Depends(get_current_user)):
    event_id = safe_event_id(event_id)
    query = {"id": event_id} if current_user["role"] == "admin" else {"id": event_id, "user_id": current_user["id"]}
    existing=await storage.active(db,event_id,query)
    update_data = {k: v for k, v in input.model_dump().items() if v is not None}
    if any(value is not None for value in (input.photos, input.memory_theme, input.video_url, input.games_config)):
        premium = current_user["role"] == "admin" or await is_premium(existing["user_id"])
        check_media_plan(premium, input.video_url, input.games_config, existing)
        check_album(premium, input.photos, input.memory_theme if input.memory_theme != existing.get("memory_theme") else None)
    check_media_owner(update_data,existing['user_id'],existing)
    if storage.resources(existing).keys()-storage.resources({**existing,**update_data}).keys():
        await storage.enqueue(db,existing)
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    result=await db.events.update_one({**query,"deleting":{"$ne":True}}, {"$set": update_data})
    if not result.matched_count:raise HTTPException(410,"Celebration expired")
    updated = await db.events.find_one({"id": event_id}, {"_id": 0})
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    if isinstance(updated.get('updated_at'), str):
        updated['updated_at'] = datetime.fromisoformat(updated['updated_at'])
    return updated

@api_router.delete("/events/{event_id}")
async def delete_event(event_id: str, current_user=Depends(get_current_user)):
    event_id = safe_event_id(event_id)
    query = {"id": event_id} if current_user["role"] == "admin" else {"id": event_id, "user_id": current_user["id"]}
    event=await db.events.find_one(query)
    if not event:raise HTTPException(404,"Event not found")
    await storage.retire(db,event,"removed")
    return {"message": "Event deleted successfully"}

class AccountDeletion(BaseModel):
    confirmation: str


async def remove_account(user_id: str):
    async for owned in db.events.find({"user_id":user_id}):
        await storage.retire(db,owned,"removed")
    event_ids = await db.events.distinct("id", {"user_id": user_id})
    await db.feedback.delete_many({"event_id": {"$in": event_ids}})
    await db.event_responses.delete_many({"owner_id": user_id})
    for collection in (db.events, db.notifications, db.support_tickets, db.payment_requests, db.photo_stickers):
        await collection.delete_many({"user_id": user_id})
    result = await db.users.delete_one({"id": user_id})
    if not result.deleted_count:
        raise HTTPException(status_code=404, detail="Account not found")


@api_router.delete("/account")
async def delete_account(body: AccountDeletion, current_user=Depends(get_current_user)):
    if current_user["role"] == "admin":
        raise HTTPException(status_code=403, detail="This administrator is managed by the server")
    if body.confirmation != "Delete Account":
        raise HTTPException(status_code=400, detail="Type Delete Account exactly")
    await remove_account(current_user["id"])
    return {"message": "Account deleted"}


class GuestResponse(BaseModel):
    visit_id: uuid.UUID
    wish: Optional[str] = Field(default=None, max_length=200)
    thank_you: Optional[str] = Field(default=None, max_length=500)
    question_index: Optional[int] = Field(default=None, ge=0)
    option_index: Optional[int] = Field(default=None, ge=0)


@api_router.post("/events/{event_id}/responses")
@limiter.limit("90/minute")
async def save_guest_response(event_id: str, body: GuestResponse, request: Request):
    event = await storage.active(db,safe_event_id(event_id))
    if event.get("lock_pin"):
        token = request.headers.get("Authorization", "").removeprefix("Bearer ")
        try:
            claims = jwt.decode(token, guest_signing_key(event), audience="guest-response", algorithms=[JWT_ALGORITHM])
            if claims.get("sub") != event_id:
                raise JWTError("Wrong celebration")
        except JWTError:
            raise HTTPException(status_code=403, detail="Open the celebration first")
    if body.thank_you is not None:
        if not body.thank_you.strip() or any(v is not None for v in (body.wish, body.question_index, body.option_index)):
            raise HTTPException(400, "Expected one thank-you note")
        fields = {"thank_you": body.thank_you.strip()}
    elif body.wish is not None and body.wish.strip() and body.question_index is None and body.option_index is None:
        fields = {"wish": body.wish.strip()}
    elif body.wish is None and body.question_index is not None and body.option_index is not None:
        quiz = (event.get("games_config") or {}).get("birthday_quiz") or {}
        questions = (quiz.get("settings") or {}).get("questions") or []
        if not quiz.get("enabled") or body.question_index >= len(questions):
            raise HTTPException(status_code=400, detail="Unknown quiz question")
        question = questions[body.question_index]
        options = question.get("options") or []
        if body.option_index >= len(options):
            raise HTTPException(status_code=400, detail="Unknown quiz option")
        fields = {f"answers.{body.question_index}": {
            "question": question["question"], "answer": options[body.option_index]
        }}
    else:
        raise HTTPException(status_code=400, detail="Expected one wish or one quiz answer")
    await db.event_responses.update_one(
        {"_id": f"{event_id}/{body.visit_id}"},
        {"$set": fields, "$setOnInsert": {"event_id": event_id, "owner_id": event["user_id"],
                                          "created_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True)
    return {"saved": True}


@api_router.get("/events/{event_id}/responses")
async def read_guest_responses(event_id: str, current_user=Depends(get_current_user)):
    query = {"id": safe_event_id(event_id)}
    if current_user["role"] != "admin":
        query["user_id"] = current_user["id"]
    if not await db.events.find_one(query, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Celebration not found")
    await storage.active(db,event_id,query)
    cursor = db.event_responses.find({"event_id": event_id}, {"_id": 0, "created_at": 1, "wish": 1, "thank_you": 1, "answers": 1})
    return await cursor.sort("created_at", -1).to_list(length=None)


# Admin delete user
@api_router.delete("/admin/users/{user_id}")
async def delete_user(user_id: str, current_user=Depends(require_admin)):
    user_id = safe_uuid(user_id, "user ID")
    await remove_account(user_id)
    return {"message": "User and their events deleted"}

# Admin users
@api_router.get("/admin/users")
async def admin_users(current_user=Depends(require_admin)):
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    result = []
    for u in users:
        events = await db.events.find({"user_id": u["id"]}, {"created_at":1,"deleting":1,"_id": 0, "id": 1, "person_name": 1, "occasion_type": 1, "lock_pin": 1, "view_count": 1}).to_list(100)
        events=[event for event in events if not storage.expired(event)]
        premium = await is_premium(u["id"])
        result.append({
            "id": u["id"],
            "name": u["name"],
            "email": u["email"],
            "premium_active": premium,
            "premium_type": u.get("premium_type"),
            "premium_expiry_date": u.get("premium_expiry_date"),
            "vip_friend": u.get("vip_friend", False),
            "events": events,
        })
    return result

# ─── Premium / VIP management ─────────────────────────────────────────────────
class PremiumGrantRequest(BaseModel):
    user_id: str
    subscription_type: str  # 1month | 6months | 1year | 5years | lifetime | custom
    custom_expiry: Optional[str] = None  # ISO date string for custom

class VIPRequest(BaseModel):
    user_id: str
    vip: bool

class GiftPremiumRequest(BaseModel):
    user_id: str
    subscription_type: str
    custom_expiry: Optional[str] = None

class BroadcastRequest(BaseModel):
    title: str
    message: str
    target: str  # all | premium | free | vip | specific
    target_user_id: Optional[str] = None

def _calc_expiry(subscription_type: str, custom_expiry: Optional[str]) -> Optional[str]:
    now = datetime.now(timezone.utc)
    mapping = {
        "1month": timedelta(days=30),
        "6months": timedelta(days=183),
        "1year": timedelta(days=365),
        "5years": timedelta(days=365 * 5),
    }
    if subscription_type == "lifetime":
        return None
    if subscription_type == "custom" and custom_expiry:
        return custom_expiry
    delta = mapping.get(subscription_type)
    if delta:
        return (now + delta).isoformat()
    return None

@api_router.post("/admin/premium/grant")
async def grant_premium(body: PremiumGrantRequest, current_user=Depends(require_admin)):
    user_id = safe_uuid(body.user_id, "user ID")
    expiry = _calc_expiry(body.subscription_type, body.custom_expiry)
    update = {
        "premium_active": True,
        "premium_type": body.subscription_type,
        "premium_start_date": datetime.now(timezone.utc).isoformat(),
        "premium_expiry_date": expiry,
    }
    result = await db.users.update_one({"id": user_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await notify_and_push(user_id, "Premium Activated", "Your Premium membership is now active.", "premium")
    return {"message": "Premium granted"}

@api_router.post("/admin/premium/remove")
async def remove_premium(body: dict, current_user=Depends(require_admin)):
    user_id = safe_uuid(body.get("user_id", ""), "user ID")
    await db.users.update_one({"id": user_id}, {"$set": {"premium_active": False, "premium_type": None, "premium_expiry_date": None}})
    return {"message": "Premium removed"}

@api_router.post("/admin/premium/gift")
async def gift_premium(body: GiftPremiumRequest, current_user=Depends(require_admin)):
    user_id = safe_uuid(body.user_id, "user ID")
    expiry = _calc_expiry(body.subscription_type, body.custom_expiry)
    update = {
        "premium_active": True,
        "premium_type": body.subscription_type,
        "premium_start_date": datetime.now(timezone.utc).isoformat(),
        "premium_expiry_date": expiry,
    }
    result = await db.users.update_one({"id": user_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await notify_and_push(user_id, "Premium Gift Received", "You have received Premium access.", "premium")
    return {"message": "Premium gifted"}

@api_router.post("/admin/vip")
async def set_vip(body: VIPRequest, current_user=Depends(require_admin)):
    user_id = safe_uuid(body.user_id, "user ID")
    result = await db.users.update_one({"id": user_id}, {"$set": {"vip_friend": body.vip}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    if body.vip:
        await notify_and_push(user_id, "VIP Friend Status", "You have been granted VIP Friend status.", "vip")
    return {"message": "VIP updated"}

@api_router.post("/admin/broadcast")
async def broadcast(body: BroadcastRequest, current_user=Depends(require_admin)):
    if body.target == "specific":
        if not body.target_user_id:
            raise HTTPException(status_code=400, detail="target_user_id required for specific target")
        user_id = safe_uuid(body.target_user_id, "user ID")
        await notify_and_push(user_id, body.title, body.message, "announcement")
        return {"message": "Sent to 1 user"}
    query = {}
    if body.target == "premium":
        query = {"premium_active": True}
    elif body.target == "free":
        query = {"$or": [{"premium_active": False}, {"premium_active": {"$exists": False}}]}
    elif body.target == "vip":
        query = {"vip_friend": True}
    users = await db.users.find(query, {"_id": 0, "id": 1}).to_list(10000)
    for u in users:
        await notify_and_push(u["id"], body.title, body.message, "announcement")
    return {"message": f"Sent to {len(users)} users"}

# ─── Notifications ────────────────────────────────────────────────────────────
@api_router.get("/notifications")
async def get_notifications(current_user=Depends(get_current_user)):
    notifs = await db.notifications.find(
        {"user_id": current_user["id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return notifs

@api_router.post("/notifications/{notif_id}/read")
async def mark_read(notif_id: str, current_user=Depends(get_current_user)):
    notif_id = safe_uuid(notif_id, "notification ID")
    await db.notifications.update_one(
        {"id": notif_id, "user_id": current_user["id"]},
        {"$set": {"is_read": True}}
    )
    return {"message": "Marked as read"}

@api_router.post("/notifications/read-all")
async def mark_all_read(current_user=Depends(get_current_user)):
    await db.notifications.update_many(
        {"user_id": current_user["id"], "is_read": False},
        {"$set": {"is_read": True}}
    )
    return {"message": "All marked as read"}

# ─── FCM token registration ───────────────────────────────────────────────────
@api_router.post("/notifications/register-token")
async def register_fcm_token(body: dict, current_user=Depends(get_current_user)):
    token = body.get("token", "").strip()
    if not token:
        raise HTTPException(status_code=400, detail="Token required")
    await db.users.update_one({"id": current_user["id"]}, {"$set": {"fcm_token": token}})
    return {"message": "Token registered"}

# ─── FCM push helper (Firebase Admin SDK v1 API) ──────────────────────────────
async def send_push(user_id: str, title: str, body: str):
    """Send FCM push via Firebase Admin SDK. Silently skips if not configured."""
    if not _init_firebase():
        return
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "fcm_token": 1})
    if not user or not user.get("fcm_token"):
        return
    try:
        message = fb_messaging.Message(
            notification=fb_messaging.Notification(title=title, body=body),
            data={"title": title, "body": body},
            token=user["fcm_token"],
        )
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(None, fb_messaging.send, message)
    except Exception as e:
        logger.warning(f"FCM push failed for user {user_id}: {e}")

async def notify_and_push(user_id: str, title: str, message: str, notif_type: str = "system"):
    """Create in-app notification AND send FCM push."""
    await create_notification(user_id, title, message, notif_type)
    await send_push(user_id, title, message)

# ─── Support Tickets ──────────────────────────────────────────────────────────
class TicketCreate(BaseModel):
    subject: str
    message: str

class TicketReply(BaseModel):
    admin_reply: str

@api_router.post("/support/tickets")
async def create_ticket(body: TicketCreate, current_user=Depends(get_current_user)):
    if not body.subject.strip() or not body.message.strip():
        raise HTTPException(status_code=400, detail="Subject and message required")
    user = await db.users.find_one({"id": current_user["id"]}, {"_id": 0})
    now = datetime.now(timezone.utc).isoformat()
    ticket = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "user_name": user.get("name", "") if user else "",
        "user_email": current_user["email"],
        "subject": body.subject.strip()[:200],
        "message": body.message.strip()[:2000],
        "status": "open",
        "admin_reply": None,
        "created_at": now,
        "updated_at": now,
        "resolved_at": None,
    }
    await db.support_tickets.insert_one(ticket)
    return {k: v for k, v in ticket.items() if k != "_id"}

@api_router.get("/support/tickets")
async def get_my_tickets(current_user=Depends(get_current_user)):
    tickets = await db.support_tickets.find(
        {"user_id": current_user["id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return tickets

@api_router.get("/admin/support/tickets")
async def admin_get_tickets(current_user=Depends(require_admin)):
    tickets = await db.support_tickets.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return tickets

@api_router.post("/admin/support/tickets/{ticket_id}/reply")
async def admin_reply_ticket(ticket_id: str, body: TicketReply, current_user=Depends(require_admin)):
    ticket_id = safe_uuid(ticket_id, "ticket ID")
    ticket = await db.support_tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    now = datetime.now(timezone.utc).isoformat()
    await db.support_tickets.update_one(
        {"id": ticket_id},
        {"$set": {
            "admin_reply": body.admin_reply.strip(),
            "status": "in_progress",
            "updated_at": now,
        }}
    )
    await notify_and_push(
        ticket["user_id"],
        "Support Team Replied",
        "You have received a reply from support.",
        "system"
    )
    return {"message": "Reply sent"}

@api_router.post("/admin/support/tickets/{ticket_id}/status")
async def admin_update_ticket_status(ticket_id: str, body: dict, current_user=Depends(require_admin)):
    ticket_id = safe_uuid(ticket_id, "ticket ID")
    status = body.get("status", "")
    if status not in ("open", "in_progress", "resolved"):
        raise HTTPException(status_code=400, detail="Invalid status")
    ticket = await db.support_tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    now = datetime.now(timezone.utc).isoformat()
    update = {"status": status, "updated_at": now}
    if status == "resolved":
        update["resolved_at"] = now
    await db.support_tickets.update_one({"id": ticket_id}, {"$set": update})
    if status == "resolved":
        await notify_and_push(
            ticket["user_id"],
            "Support Request Resolved",
            "Your support request has been resolved.",
            "system"
        )
    return {"message": "Status updated"}

# ─── Premium expiry check (called on demand or can be scheduled) ───────────────
@api_router.post("/admin/check-expiry")
async def check_expiry(current_user=Depends(require_admin)):
    now = datetime.now(timezone.utc)
    soon = now + timedelta(days=7)
    # Find active non-lifetime premium users
    users = await db.users.find(
        {"premium_active": True, "premium_type": {"$ne": "lifetime"}, "premium_expiry_date": {"$ne": None}},
        {"_id": 0, "id": 1, "premium_expiry_date": 1}
    ).to_list(10000)
    notified_expiring = 0
    notified_expired = 0
    for u in users:
        expiry_str = u.get("premium_expiry_date")
        if not expiry_str:
            continue
        exp_dt = datetime.fromisoformat(expiry_str)
        if exp_dt.tzinfo is None:
            exp_dt = exp_dt.replace(tzinfo=timezone.utc)
        if exp_dt < now:
            await db.users.update_one({"id": u["id"]}, {"$set": {"premium_active": False}})
            await notify_and_push(u["id"], "Premium Expired", "Your Premium membership has expired.", "premium")
            notified_expired += 1
        elif exp_dt < soon:
            await notify_and_push(u["id"], "Premium Expiring Soon", "Your Premium membership expires in 7 days.", "premium")
            notified_expiring += 1
    return {"expired": notified_expired, "expiring_soon": notified_expiring}

# NOTE: /notifications/register-token is defined above (register_fcm_token). Duplicate removed.

# --- Admin test notification ---
class TestNotificationRequest(BaseModel):
    user_id: str
    title: str = "Test Notification"
    body: str = "Celebration QR notification test"

@api_router.post("/admin/test-notification")
async def test_notification(body: TestNotificationRequest, current_user=Depends(require_admin)):
    
    user = await db.users.find_one({"id": body.user_id}, {"_id": 0, "fcm_token": 1})
    if not user or not user.get("fcm_token"):
        raise HTTPException(status_code=404, detail="User has no FCM token")
    
    fcm_token = user["fcm_token"]
    
    # Send via FCM HTTP v1 API using service account
    firebase_creds_str = os.environ.get('FIREBASE_CREDENTIALS', '')
    if not firebase_creds_str:
        raise HTTPException(status_code=503, detail="Firebase credentials not configured")
    
    try:
        import google.auth
        import google.auth.transport.requests
        from google.oauth2 import service_account
        import json as json_lib
        
        creds_dict = json_lib.loads(firebase_creds_str)
        project_id = creds_dict.get('project_id')
        
        credentials = service_account.Credentials.from_service_account_info(
            creds_dict,
            scopes=['https://www.googleapis.com/auth/firebase.messaging']
        )
        credentials.refresh(google.auth.transport.requests.Request())
        
        resp = http_requests.post(
            f"https://fcm.googleapis.com/v1/projects/{project_id}/messages:send",
            headers={
                "Authorization": f"Bearer {credentials.token}",
                "Content-Type": "application/json",
            },
            json={
                "message": {
                    "token": fcm_token,
                    "notification": {"title": body.title, "body": body.body},
                    "android": {"priority": "high"},
                }
            },
            timeout=10
        )
        resp.raise_for_status()
        return {"message": "Notification sent", "fcm_response": resp.json()}
    except Exception as e:
        logger.error(f"FCM send error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to send notification: {str(e)}")

# Admin stats
# ─── Celebration Download ────────────────────────────────────────────────────
class ExportOptions(BaseModel):
    wish: str = Field("",max_length=200)
    confirm_media: bool = False


export_workers=asyncio.Semaphore(2)


@api_router.post("/events/{event_id}/download")
@limiter.limit("20/minute")
async def download_celebration(event_id:str, body:ExportOptions, request:Request, current_user=Depends(get_optional_user)):
    from celebration_export import ExportFailure, make_package
    from fastapi.responses import FileResponse
    from starlette.background import BackgroundTask
    event=await storage.active(db,safe_event_id(event_id))
    owner=bool(current_user and (current_user["id"]==event["user_id"] or current_user["role"]=="admin"))
    def authorize(doc):
        if owner:return
        try:
            if not (doc.get("download_policy") or {}).get("recipients"):raise JWTError()
            token=request.headers.get("Authorization","").removeprefix("Bearer ")
            claims=jwt.decode(token,guest_signing_key(doc),audience="guest-response",algorithms=[JWT_ALGORITHM])
            if claims.get("sub")!=event_id:raise JWTError()
        except JWTError:
            raise HTTPException(403,"The creator has not granted this download.")
    authorize(event)
    # Only the requesting guest's submitted text may travel with the copy.
    wishes=[body.wish] if not owner and body.wish else []
    async with export_workers:
        try:
            path=await asyncio.to_thread(make_package,event,wishes,owner and body.confirm_media)
        except HTTPException:raise
        except Exception as exc:
            if isinstance(exc,ExportFailure):
                logger.warning("Offline export unavailable: stage=%s asset=%s error=%s traceback=%s",
                    exc.stage,exc.asset_ref or "-",str(exc),exc.safe_traceback)
            else:
                logger.warning("Offline export unavailable: stage=unknown error=%s",type(exc).__name__)
            if isinstance(exc,ExportFailure) and exc.stage.startswith(("release","offline","theme","font")):
                raise HTTPException(503,"The offline player or theme is unavailable. Retry after the site finishes updating.")
            raise HTTPException(503,"A photo, video or audio file could not be packaged. Check the original media and retry.")
    try:
        current=await storage.active(db,event_id)
        authorize(current)
        if current.get("updated_at")!=event.get("updated_at"):raise HTTPException(409,"Celebration changed. Download again.")
        def digest():
            with path.open("rb") as stream:
                return hashlib.file_digest(stream,"sha256").hexdigest()
        checksum=await asyncio.to_thread(digest)
        return FileResponse(path,filename="Celebration.zip",media_type="application/zip",
            headers={"Cache-Control":"no-store","X-Archive-SHA256":checksum},background=BackgroundTask(path.unlink,missing_ok=True))
    except BaseException:
        path.unlink(missing_ok=True)
        raise


@api_router.get("/admin/celebration-storage")
async def storage_log(current_user=Depends(require_admin)):
    items=await db.expiration_assets.find({},{"_id":0,"public_id":0,"extension":0,"lease":0}).sort("finished_at",-1).to_list(200)
    return {"operations":items,"expired":await db.expired_celebrations.count_documents({})}


@api_router.get("/admin/stats")
async def admin_stats(current_user=Depends(require_admin)):
    total_events = await db.events.count_documents({})
    total_users = await db.users.count_documents({})
    total_views = await db.events.aggregate([{"$group": {"_id": None, "total": {"$sum": "$view_count"}}}]).to_list(1)
    return {
        "total_events": total_events,
        "total_users": total_users,
        "total_views": total_views[0]["total"] if total_views else 0
    }

# ─── Payment QR setting ───────────────────────────────────────────────────────
@api_router.get("/settings/payment-qr")
async def get_payment_qr():
    doc = await db.settings.find_one({"key": "payment_qr_url"}, {"_id": 0})
    return {"url": doc["value"] if doc else None}

@api_router.post("/admin/settings/payment-qr")
async def set_payment_qr(body: dict, current_user=Depends(require_admin)):
    url = body.get("url", "").strip()
    await db.settings.update_one(
        {"key": "payment_qr_url"},
        {"$set": {"key": "payment_qr_url", "value": url}},
        upsert=True
    )
    return {"url": url}

# ─── Payment Requests ─────────────────────────────────────────────────────────
PLAN_TO_SUB_TYPE = {
    "1month": "1month",
    "6months": "6months",
    "1year": "1year",
    "5years": "5years",
    "lifetime": "lifetime",
}

class PaymentRequestCreate(BaseModel):
    plan_type: str
    screenshot_url: str

@api_router.post("/payment-requests")
async def create_payment_request(body: PaymentRequestCreate, current_user=Depends(get_current_user)):
    if current_user["role"] == "admin":
        raise HTTPException(status_code=400, detail="Admin cannot submit payment requests")
    # Block duplicate pending
    existing = await db.payment_requests.find_one({
        "user_id": current_user["id"],
        "status": "pending"
    })
    if existing:
        raise HTTPException(status_code=400, detail="You already have a pending payment request")
    if body.plan_type not in PLAN_TO_SUB_TYPE:
        raise HTTPException(status_code=400, detail="Invalid plan type")
    user = await db.users.find_one({"id": current_user["id"]}, {"_id": 0})
    req = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["id"],
        "user_name": user.get("name", "") if user else "",
        "user_email": current_user["email"],
        "plan_type": body.plan_type,
        "screenshot_url": body.screenshot_url,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "reviewed_at": None,
        "reviewed_by": None,
    }
    await db.payment_requests.insert_one(req)
    await create_notification(
        current_user["id"],
        "Payment Submitted",
        "Your payment proof has been submitted. We'll review it shortly.",
        "premium"
    )
    return {k: v for k, v in req.items() if k != "_id"}

@api_router.get("/payment-requests/my")
async def get_my_payment_requests(current_user=Depends(get_current_user)):
    reqs = await db.payment_requests.find(
        {"user_id": current_user["id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(20)
    return reqs

@api_router.get("/admin/payment-requests")
async def admin_get_payment_requests(current_user=Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    reqs = await db.payment_requests.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return reqs

@api_router.post("/admin/payment-requests/{req_id}/approve")
async def approve_payment_request(req_id: str, current_user=Depends(require_admin)):
    req_id = safe_uuid(req_id, "request ID")
    req = await db.payment_requests.find_one({"id": req_id}, {"_id": 0})
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req["status"] != "pending":
        raise HTTPException(status_code=400, detail="Request already reviewed")
    # Activate premium using existing subscription system
    sub_type = PLAN_TO_SUB_TYPE.get(req["plan_type"], "1month")
    expiry = _calc_expiry(sub_type, None)
    await db.users.update_one(
        {"id": req["user_id"]},
        {"$set": {
            "premium_active": True,
            "premium_type": sub_type,
            "premium_start_date": datetime.now(timezone.utc).isoformat(),
            "premium_expiry_date": expiry,
        }}
    )
    await db.payment_requests.update_one(
        {"id": req_id},
        {"$set": {
            "status": "approved",
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
            "reviewed_by": current_user["email"],
        }}
    )
    await notify_and_push(
        req["user_id"],
        "Premium Activated",
        "Your Premium membership has been activated successfully.",
        "premium"
    )
    return {"message": "Approved and premium activated"}

@api_router.post("/admin/payment-requests/{req_id}/reject")
async def reject_payment_request(req_id: str, current_user=Depends(require_admin)):
    req_id = safe_uuid(req_id, "request ID")
    req = await db.payment_requests.find_one({"id": req_id}, {"_id": 0})
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req["status"] != "pending":
        raise HTTPException(status_code=400, detail="Request already reviewed")
    await db.payment_requests.update_one(
        {"id": req_id},
        {"$set": {
            "status": "rejected",
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
            "reviewed_by": current_user["email"],
        }}
    )
    await notify_and_push(
        req["user_id"],
        "Payment Verification Failed",
        "Your payment proof could not be verified. Please contact support if needed.",
        "premium"
    )
    return {"message": "Rejected"}

class AIMessageRequest(BaseModel):
    person_name: str = Field(min_length=1, max_length=100)
    occasion_type: str = Field(min_length=1, max_length=80)
    custom_occasion: Optional[str] = Field(None, max_length=80)
    event_date: Optional[str] = Field(None, max_length=32)
    personal_details: Optional[str] = Field(None, max_length=500)
    output_type: Literal["special_note", "flip_cards", "easter_egg"] = "special_note"
    tone: Literal["heartfelt", "funny", "poetic", "short", "flipcards"] = "heartfelt"

# --- Feedback ---
@api_router.post("/feedback")
async def submit_feedback(body: dict):
    event_id = body.get("event_id", "")
    stars = body.get("stars")
    if not event_id or not stars or not isinstance(stars, int) or stars < 1 or stars > 5:
        raise HTTPException(status_code=400, detail="event_id and stars (1-5) are required")
    event_id = safe_uuid(event_id, "event ID")
    await storage.active(db,event_id)
    feedback = {
        "id": str(uuid.uuid4()),
        "event_id": event_id,
        "stars": stars,
        "message": body.get("message", "").strip()[:500],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.feedback.insert_one(feedback)
    return {"message": "Thank you for your feedback!"}

@api_router.get("/admin/feedback")
async def get_feedback(current_user=Depends(require_admin)):
    items = await db.feedback.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    # Attach event person_name
    for item in items:
        ev = await db.events.find_one({"id": item["event_id"]}, {"_id": 0, "person_name": 1, "occasion_type": 1})
        item["event_name"] = ev["person_name"] if ev else "Unknown"
        item["occasion_type"] = ev["occasion_type"] if ev else ""
    return items

@api_router.post("/ai/generate-message")
@limiter.limit("10/minute")
async def generate_message(request: Request, body: AIMessageRequest, current_user=Depends(get_current_user)):
    key = os.environ.get('GEMINI_API_KEY', GEMINI_API_KEY)
    if not key:
        raise HTTPException(status_code=503, detail="AI writing is not configured yet. Please try again later.")
    
    occasion = body.custom_occasion if body.occasion_type == 'custom' and body.custom_occasion else body.occasion_type
    details = (body.personal_details or "").strip()
    date_line = f"Celebration date: {body.event_date}." if body.event_date else ""
    output_type = "flip_cards" if body.tone == "flipcards" else body.output_type
    if output_type == "flip_cards":
        prompt = (f"Write exactly six short, heartfelt hidden-card messages for {body.person_name}'s {occasion}. "
                  f"Tone: {body.tone if body.tone != 'flipcards' else 'heartfelt'}. {date_line} "
                  f"Personal details: {details or 'none provided'}. Use only details given; never invent shared memories. "
                  "Return exactly six numbered lines (1-6), each no more than 10 words.")
    elif output_type == "easter_egg":
        prompt = (f"Write one delightful secret surprise message addressed to {body.person_name} for their {occasion}. "
                  f"Tone: {body.tone}. {date_line} Personal details: {details or 'none provided'}. "
                  "Use only details given, no invented memories. Keep it under 25 words and return only the message.")
    else:
        prompt = (f"Write a {body.tone} personal celebration note addressed to {body.person_name} for their {occasion}. "
                  f"{date_line} Personal details: {details or 'none provided'}. Use only details given; never invent shared memories. "
                  f"Keep it under {45 if body.tone == 'short' else 100} words and return only the note.")
    
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
                headers={"x-goog-api-key": key},
                json={"contents": [{"parts": [{"text": prompt}]}],
                      "generationConfig": {"maxOutputTokens": 256,
                                           "thinkingConfig": {"thinkingLevel": "minimal"}}},
            )
        resp.raise_for_status()
        data = resp.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        message = text.strip()
        if not message:
            raise ValueError("empty model response")
        return {"message": message}
    except httpx.HTTPStatusError as e:
        status = e.response.status_code
        logger.warning("AI provider returned HTTP %s", status)
        if status == 429:
            raise HTTPException(status_code=429, detail="AI is busy right now. Please wait a moment and try again.")
        raise HTTPException(status_code=502, detail="AI writing is temporarily unavailable. Please try again.")
    except (httpx.TimeoutException, httpx.RequestError):
        logger.warning("AI provider request failed or timed out")
        raise HTTPException(status_code=503, detail="AI writing took too long. Please try again.")
    except (KeyError, IndexError, TypeError, ValueError):
        logger.warning("AI provider returned an unusable response")
        raise HTTPException(status_code=502, detail="AI could not create a message. Please try again.")

app.include_router(api_router)

_cors_origins_raw = os.environ.get('CORS_ORIGINS', '')
_cors_origins = [o.strip() for o in _cors_origins_raw.split(',') if o.strip()]
if not _cors_origins:
    # No wildcard fallback — fail safe with empty list (blocks all cross-origin)
    logger.warning('CORS_ORIGINS env var not set — cross-origin requests will be blocked')
    _cors_origins = []

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=_cors_origins,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    expose_headers=["X-Archive-SHA256","Content-Disposition"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

@app.on_event("startup")
async def startup():
    async def sweep():
        while True:
            try:
                from celebration_export import sweep_temporary
                await asyncio.to_thread(sweep_temporary)
                await storage.maintenance(db)
            except Exception: logger.exception("Celebration maintenance failed")
            await asyncio.sleep(600)
    app.state.retention_worker=asyncio.create_task(sweep())
    logger.info("Celebration QR API started")

@app.on_event("shutdown")
async def shutdown_db_client():
    worker=getattr(app.state,"retention_worker",None)
    if worker:
        worker.cancel()
        await asyncio.gather(worker,return_exceptions=True)
    client.close()
