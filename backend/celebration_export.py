"""Build portable ZIPs in a private temporary directory, one asset at a time."""
import base64
import copy
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
import re
import tempfile
import time
import traceback
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

import requests
from fastapi import HTTPException
from PIL import Image, ImageOps

from celebration_storage import asset, media_slots


class ExportFailure(ValueError):
    """Safe diagnostics for packaging failures; never includes a private media URL."""

    def __init__(self, stage, asset_ref, message, trace):
        super().__init__(message)
        self.stage = stage
        self.asset_ref = asset_ref
        self.safe_traceback = trace


def _safe_message(exc):
    value = str(exc)
    value = re.sub(r"https?://[^\s'\"<>]+", "<redacted-url>", value, flags=re.I)
    value = re.sub(r"(?i)\b(password|pin|token|authorization|secret|api[_-]?key)\b\s*[:=]\s*[^\s,;]+", r"\1=<redacted>", value)
    value = re.sub(r"(?i)bearer\s+[a-z0-9._~+/=-]+", "Bearer <redacted>", value)
    return value[:240] or type(exc).__name__


def _safe_traceback(exc):
    """Return stack locations only; traceback source lines and exception URLs are omitted."""
    frames = traceback.extract_tb(exc.__traceback__)
    return " <- ".join(f"{Path(frame.filename).name}:{frame.lineno}:{frame.name}" for frame in frames[-8:])


def _safe_media_reference(url):
    if not isinstance(url, str):
        return "media:invalid"
    return "media:sha256:" + hashlib.sha256(url.encode("utf-8", "replace")).hexdigest()[:12]

THEMES={"cinematic","diary","letters","polaroid","movie","gift","universe","museum","film"}
CONTENT={"sender_name","pacing","welcome_message","person_name","occasion_type","custom_occasion","event_date","theme","memory_theme","photos",
         "special_note","easter_egg_message","scratch_cards","flip_cards","games_config","typography",
         "cake","color_overrides","timeline","song_url","video_url","voice_message_url","custom_background_url","custom_font"}
TMP=Path(tempfile.gettempdir())/"celebration-exports"
INDEX="""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file: 'wasm-unsafe-eval'; style-src 'self' file: 'unsafe-inline'; img-src 'self' file: blob: data:; media-src 'self' file: blob: data:; font-src 'self' file: data:; connect-src data: blob:; worker-src blob:;">
<title>Your celebration</title><link rel="stylesheet" href="./offline/player.css">FONTS</head><body><div id="root"></div>
<script src="./keepsake.js"></script><script src="./offline/player.js"></script></body></html>"""


def sweep_temporary():
    TMP.mkdir(exist_ok=True,mode=0o700)
    for path in TMP.glob("celebration-*.zip"):
        if path.is_file() and path.stat().st_mtime < time.time()-86400:
            path.unlink(missing_ok=True)


def receive(url, destination, limit):
    with requests.get(url,stream=True,allow_redirects=False,timeout=(8,45)) as response:
        if response.status_code!=200:raise ValueError(f"Asset unavailable (HTTP {response.status_code})")
        size=0
        with destination.open("wb") as out:
            for chunk in response.iter_content(131072):
                size+=len(chunk)
                if size>limit:raise ValueError("Asset exceeds export size limit")
                out.write(chunk)
            if not size:
                raise ValueError("Empty asset")
            if not response.headers.get("Content-Encoding") and response.headers.get("Content-Length"):
                if size != int(response.headers["Content-Length"]):
                    raise ValueError("Incomplete asset")


def static_file(name,work):
    root=Path(os.getenv("OFFLINE_BUILD_DIR") or Path(__file__).resolve().parents[1]/"frontend/build")
    path=root/name
    if not path.is_file():
        origin=os.getenv("OFFLINE_ASSET_ORIGIN","").rstrip("/")
        if not origin.startswith("https://"):raise ValueError("Offline player assets unavailable")
        path=work/hashlib.sha256(name.encode()).hexdigest()
        if not path.exists():
            receive(origin+"/"+name,path,32*1024*1024)
    with path.open("rb") as source:
        head=source.read(512).lstrip().lower()
    if not head or head.startswith((b"<!doctype html",b"<html")):
        raise ValueError("Missing release file or HTML fallback")
    return path


def release_file(name,work,hashes):
    source=static_file(name,work)
    if hashes and hashlib.sha256(source.read_bytes()).hexdigest()!=hashes.get(name):
        raise ValueError("Release versions differ. Retry when deployment finishes.")
    return source



def _make_package(event,wishes,confirm_media,diagnostic):
    diagnostic.update(stage="temporary_cleanup",asset_ref=None)
    sweep_temporary()
    policy=event.get("download_policy") or {}
    data=copy.deepcopy({k:v for k,v in event.items() if k in CONTENT})
    theme=data.get("memory_theme") or "polaroid"
    diagnostic.update(stage="theme_validation",asset_ref=None)
    if theme not in THEMES:raise ValueError("Unknown theme")
    data.update(id="keepsake",saved_wishes=wishes,export_version=2)
    # A missing theme selects the legacy letter and background in the shared renderer.
    if not data.get("memory_theme"):
        data.pop("memory_theme",None)
    if not policy.get("include_audio"):
        data["song_url"]=data["voice_message_url"]=None
    slots=list(media_slots(data))
    if slots and not (policy.get("media_rights") or confirm_media):
        raise HTTPException(403,"The creator must confirm redistribution rights for the uploaded media.")
    diagnostic.update(stage="temporary_file_create",asset_ref=None)
    fd,filename=tempfile.mkstemp(dir=TMP,prefix="celebration-",suffix=".zip");os.close(fd)
    target=Path(filename)
    try:
        with tempfile.TemporaryDirectory() as directory, ZipFile(target,"w",allowZip64=True) as archive:
            work=Path(directory)
            diagnostic.update(stage="release_manifest",asset_ref="offline/manifest.json")
            manifest=json.loads(static_file("offline/manifest.json",work).read_text(encoding="utf8"))
            hashes=manifest.get("hashes",{})
            artwork=[n for n in manifest["art"] if n.startswith(theme+"/") or n in
                     ("diary/pressed-flower.png","diary/paper.webp","diary/tape.svg")]
            for name in artwork:
                if not re.fullmatch(r"[a-zA-Z0-9_./-]+",name) or ".." in name.split("/"):
                    diagnostic.update(stage="release_asset_validation")
                    raise ValueError("Invalid release asset")
            players=("offline/player.js","offline/player.css")
            guides=[f"guides/{key}.{ext}" for key in ("what","how") for ext in ("jpg","mp4","vtt")
                    if f"guides/{key}.{ext}" in hashes]
            # Workers fetch into distinct files. Only this thread writes to the archive.
            with ThreadPoolExecutor(max_workers=4) as pool:
                futures={n:pool.submit(release_file,n,work,hashes) for n in
                         (*players,*guides,*("scrapbook/"+a for a in artwork))}
            for name in players:
                diagnostic.update(stage="offline_player_asset",asset_ref=name)
                archive.write(futures[name].result(),name,compress_type=ZIP_DEFLATED)
            mapped={}
            for name in guides:
                diagnostic.update(stage="release_guide",asset_ref=name)
                guide=futures[name].result()
                if name.endswith(".vtt"):
                    mapped[name]="data:text/vtt;base64,"+base64.b64encode(guide.read_bytes()).decode()
                else:
                    archive.write(guide,name)
            for name in artwork:
                if not (name.startswith(theme+"/") or name in ("diary/pressed-flower.png","diary/paper.webp","diary/tape.svg")):continue
                diagnostic.update(stage="release_asset_validation",asset_ref="scrapbook-art")
                if not re.fullmatch(r"[a-zA-Z0-9_./-]+",name) or ".." in name.split("/"):raise ValueError("Invalid release asset")
                diagnostic.update(stage="theme_animation" if Path(name).suffix.lower() in {".wav",".mp3",".lottie",".wasm"} else "theme_artwork",asset_ref="scrapbook/"+name)
                path=futures["scrapbook/"+name].result()
                mime={".wav":"audio/wav",".wasm":"application/wasm",".lottie":"application/octet-stream"}.get(Path(name).suffix)
                if mime:mapped[name]="data:"+mime+";base64,"+base64.b64encode(path.read_bytes()).decode()
                else:archive.write(path,"scrapbook/"+name)
            links=[]
            used={"Outfit","Playfair Display","Dancing Script"}
            if (data.get("cake") or {}).get("font"):used.add(data["cake"]["font"])
            defaults=manifest["defaults"]
            for slot in ("opening","password","heading","name","caption","message","final"):
                design=theme if slot in ("opening","password") else data.get("theme")
                if design=="auto":design=manifest.get("palettes",{}).get(theme,"royal_gold")
                selected=(data.get("typography") or {}).get(slot) or {}
                used.add(selected.get("fontFamily") or defaults.get(design,defaults["royal_gold"])[slot])
            for family in sorted(used):
                slug=family.lower().replace("'","").replace(" ","-")
                diagnostic.update(stage="font_name_validation",asset_ref="font-family")
                if not re.fullmatch(r"[a-z0-9-]{1,80}",slug):raise ValueError("Unknown font")
                name=f"fonts/{slug}/font.css"
                diagnostic.update(stage="font_stylesheet",asset_ref=name)
                font_css=release_file(name,work,hashes)
                css=font_css.read_text(encoding="utf8")
                archive.write(font_css,name,compress_type=ZIP_DEFLATED)
                for license_file in ("LICENSE.txt","OFL.txt"):
                    license_name=f"fonts/{slug}/{license_file}"
                    diagnostic.update(stage="font_license",asset_ref=license_name)
                    if hashes and license_name not in hashes:continue
                    try:license_path=release_file(license_name,work,hashes)
                    except ValueError:continue
                    archive.write(license_path,license_name,compress_type=ZIP_DEFLATED)
                    break

                for reference in re.findall(r"url\(([^)]+)\)",css):
                    reference=reference.strip(" '\"")
                    if reference.startswith(("data:","https:","http:","//")):
                        continue
                    local=(Path("fonts")/slug/reference).as_posix()
                    diagnostic.update(stage="font_reference_validation",asset_ref=local)
                    if ".." in Path(local).parts or not re.fullmatch(r"[A-Za-z0-9_./-]+",local):
                        raise ValueError("Invalid local font asset")
                    diagnostic.update(stage="font_file",asset_ref=local)
                    if local not in archive.namelist():archive.write(release_file(local,work,hashes),local)
                links.append(f'<link rel="stylesheet" href="./fonts/{slug}/font.css">')
            stored={}
            for parent,key in slots:
                url=parent[key]
                if url not in stored:
                    diagnostic.update(stage="media_validation",asset_ref=_safe_media_reference(url))
                    item=asset(url)
                    if not item:raise ValueError("One uploaded asset is outside the managed media library")
                    ext=item["extension"]
                    diagnostic.update(stage="media_format_validation",asset_ref=_safe_media_reference(url))
                    if ext not in {"jpg","jpeg","png","webp","avif","gif","mp4","webm","mov","mp3","m4a","aac","wav","ogg","flac"}:
                        raise ValueError("Unsupported media format")
                    src=work/"original"
                    diagnostic.update(stage="media_download",asset_ref=_safe_media_reference(url))
                    receive(url,src,128*1024*1024)
                    local=f"media/{len(stored)+1}.{ext}"
                    if key=="sticker_url" and not parent.get("sticker_width"):
                        with Image.open(src) as old:
                            if old.width*old.height<=32_000_000 and "A" in old.getbands():
                                bounds=old.getchannel("A").getbbox()
                                if bounds:
                                    trimmed=ImageOps.expand(old.crop(bounds),border=2,fill=(0,0,0,0))
                                    trimmed.save(work/"trimmed.webp","WEBP",lossless=True)
                                    src=work/"trimmed.webp"
                                    parent.update(sticker_width=trimmed.width,sticker_height=trimmed.height)
                    archive.write(src,local,compress_type=ZIP_STORED)
                    display=None
                    if item["type"]=="image" and ext in ("png","jpg","jpeg"):
                        diagnostic.update(stage="photo_derivative",asset_ref=_safe_media_reference(url))
                        with Image.open(src) as image:
                            if image.width*image.height<=32_000_000 and not getattr(image,"is_animated",False):
                                scaled=ImageOps.exif_transpose(image);scaled.thumbnail((1440,1440))
                                scaled.save(work/"display.webp","WEBP",quality=90)
                                display=local+".webp";archive.write(work/"display.webp",display)
                    stored[url]=(local,display)
                original,display=stored[url]
                parent[key]=original
                if key=="url" and display:parent["display_url"]=display
            archive.writestr("manifest.json",json.dumps({"version":2,"entry":"index.html","event":data,
                "files":archive.namelist()+["keepsake.js","index.html","READ ME.txt"]},ensure_ascii=False,default=str),compress_type=ZIP_DEFLATED)
            script="window.CELEBRATION="+json.dumps(data,ensure_ascii=True,default=str)+";\nwindow.CELEBRATION_ASSETS="+json.dumps(mapped)+";"
            diagnostic.update(stage="zip_finalize",asset_ref=None)
            archive.writestr("keepsake.js",script,compress_type=ZIP_DEFLATED)
            archive.writestr("index.html",INDEX.replace("FONTS","".join(links)))
            archive.writestr("READ ME.txt","Extract the whole ZIP into one folder, then open index.html in your browser. This offline copy contains private memories and can be opened by anyone who has it. The online PIN and expiry do not revoke this copy. On a phone choose Settings > Open saved ZIP in Celebration QR and select the original ZIP (up to 160 MB).")
        with ZipFile(target) as check:
            if check.testzip() is not None:raise ValueError("Archive integrity check failed")
        return target
    except BaseException:
        target.unlink(missing_ok=True)
        raise


def make_package(event,wishes,confirm_media=False):
    diagnostic={"stage":"initialization","asset_ref":None}
    try:
        return _make_package(event,wishes,confirm_media,diagnostic)
    except (HTTPException,KeyboardInterrupt,SystemExit):
        raise
    except Exception as exc:
        raise ExportFailure(diagnostic["stage"],diagnostic["asset_ref"],_safe_message(exc),_safe_traceback(exc)) from None
