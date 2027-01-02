"""Synthetic export exercise. Run after npm run build, never with a production database."""
import asyncio
import hashlib
import io
import json
import os
import shutil
import tempfile
import wave
from pathlib import Path
from unittest.mock import AsyncMock, patch
from zipfile import ZipFile

import httpx

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output" / "phase34"
MEDIA = OUTPUT / "fixtures"
os.environ.update(MONGO_URL="mongodb://127.0.0.1:27017", DB_NAME="fixture",
                  JWT_SECRET=os.urandom(32).hex(), CLOUDINARY_CLOUD_NAME="fixture",
                  OFFLINE_BUILD_DIR=str(ROOT / "frontend/build"), OFFLINE_ASSET_ORIGIN="")
import server
import celebration_export as export

BASE = "https://res.cloudinary.com/fixture/"
ID = "851da674-7c0d-476c-b855-a6a96cc931c1"


def address(folder, name):
    kind = "image" if folder == "photos" else "video"
    return f"{BASE}{kind}/upload/v1/celebration-qr/{folder}/fixture/{name}"


def demo():
    return dict(id=ID, user_id="fixture", sender_name="Alex", person_name="Mira", occasion_type="birthday",
                event_date="2027-01-01", created_at=server.storage.now().isoformat(),
                theme="auto", memory_theme="polaroid", pacing="cinematic",
                welcome_message="Do you remember the summer we decided to collect sunsets?",
                special_note="Dear Mira,\n\nI still keep your little map of the coast in my book. You circled every place we could see the sea. Here’s to another year of taking the long way home.\n\nWith love, A.",
                easter_egg_message="Two train tickets. Saturday morning. The coast is waiting.",
                timeline=[dict(year="2024",title="Our first train",description="Two window seats and a paper map."),
                          dict(year="2026",title="Back to the sea",description="This time we stayed until the stars came out.")],
                photos=[dict(url=address("photos",f"view{i}.jpg"),caption=caption,width=960,height=720,keep_original=False)
                        for i,caption in enumerate(["The last light over the bay","A morning in the hills","Under the same sky"])],
                scratch_cards=[dict(front="A tiny clue",back="Pack your favourite scarf.")],
                cake=dict(candles=3,design="berry",message="Happy birthday, Mira",sound=False),
                voice_message_url=address("voice","voice.wav"),video_url=address("videos","coast.mp4"),
                color_overrides=dict(frosting="#fff0d9",heading="#873956",candle="#de9554"),
                typography={"name":{"fontFamily":"Playfair Display","fontWeight":"600"}},
                games_config={"balloon_pop":{"enabled":True,"order":0,"settings":{"target_score":1,"balloon_count":5}}},
                download_policy=dict(recipients=True,media_rights=True,include_audio=True))


def receive(url, destination, limit):
    assert url.startswith(BASE)
    source=MEDIA / url.rsplit("/",1)[-1]
    assert source.is_file() and source.stat().st_size <= limit
    shutil.copyfile(source,destination)


async def generate():
    previous=OUTPUT/"earlier-runs"
    previous.mkdir(exist_ok=True)
    event=demo()
    dual=os.getenv("CHECK_BOTH_ROLES")=="1"
    if dual:
        # A synthetic, silent PCM file exercises transfers larger than 64 MiB.
        with wave.open(str(MEDIA/"long.wav"),"wb") as pcm:
            pcm.setparams((2,2,44100,0,"NONE","not compressed"))
            for _ in range(66):
                pcm.writeframes(bytes(1024*1024))
    (MEDIA/"event.json").write_text(json.dumps(event,ensure_ascii=False),encoding="utf8")
    db=AsyncMock()
    db.events.find_one.return_value=event
    db.users.find_one.return_value={"role":"user"}
    base="/api/events/"+ID
    owner=server.create_token({"id":"fixture","role":"user"})
    with patch.object(server,"db",db),patch.object(export,"receive",receive):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app),base_url="http://fixture") as client:
            async def download(token):
                async def attempt():
                    return await client.post(base+"/download",headers={"Authorization":"Bearer "+token},json={"wish":"More adventures"})
                response=await attempt()
                if response.status_code==429:
                    await asyncio.sleep(61)
                    response=await attempt()
                return response
            assert (await download("invalid")).status_code==403
            event["lock_pin"]="0421"
            assert (await client.post(base+"/open",json={"pin":"0000"})).status_code==403
            grant=(await client.post(base+"/open",json={"pin":"0421"})).json()["grant"]
            for theme in (["games"] if os.getenv("ONLY_GAMES") else [*sorted(export.THEMES), "games"]):
                if theme == "games":
                    for order,(key,settings) in enumerate([
                        ("lucky_gift", {"box_count":4}), ("catch_cake", {"target_score":1}),
                        ("cake_decoration", {}), ("memory_match", {}),
                        ("birthday_quiz", {"questions":[{"question":"Where did we go?", "options":["The sea","The city"],"correctIndex":0}]})
                    ],1):
                        event["games_config"][key]=dict(enabled=True,order=order,settings=settings,difficulty="easy")
                    event["pacing"]="quick"
                    event["photos"]=[dict(photo) for photo in (event["photos"]*9)[:25]]

                event["memory_theme"]="polaroid" if theme=="games" else theme
                event["pacing"]={"movie":"quick","film":"relaxed"}.get(theme,"cinematic")
                if theme=="diary":
                    event["person_name"]="आर्या · Ananya Kapoor"
                else:
                    event["person_name"]="Mira"
                roles=[(False,grant)]
                if dual and theme!="games":
                    roles.append((True,owner))
                for owned,token in roles:
                    if dual and theme=="polaroid":
                        event["song_url"]=address("songs","long.wav")
                    else:
                        event.pop("song_url",None)
                    response=await download(token)
                    assert response.status_code==200, (theme,response.status_code,response.text[:100])
                    assert response.headers["x-archive-sha256"]==hashlib.sha256(response.content).hexdigest()
                    folder=OUTPUT/("owner-archives" if owned else "archives")
                    folder.mkdir(exist_ok=True)
                    zip_path=folder/(theme+".zip")
                    zip_path.write_bytes(response.content)
                    with ZipFile(zip_path) as archive:
                        assert archive.testzip() is None
                        data=json.loads(archive.read("manifest.json"))["event"]
                        assert all(k not in data for k in ("user_id","lock_pin","download_policy","token","_id"))
                        assert data["saved_wishes"]==([] if owned else ["More adventures"])
                        assert data["cake"]["sound"] is False
                        assert data["games_config"]["balloon_pop"]["order"]==0
                        assert "cloudinary" not in archive.read("keepsake.js").decode()
                        tmp=Path(tempfile.mkdtemp(dir=OUTPUT))
                        archive.extractall(tmp)
                        dest=OUTPUT/"extracted"/(("owner-" if owned else "")+theme)
                        dest.parent.mkdir(exist_ok=True)
                        if dest.exists():
                            dest.rename(previous/(theme+"-"+tmp.name))
                        tmp.rename(dest)
                        print(theme,zip_path.stat().st_size,dest.name)
            for count in (0, 1, 4):
                sample=demo()
                event.update(sample)
                for k in ("welcome_message","voice_message_url","video_url","games_config","scratch_cards","timeline","easter_egg_message"):
                    event.pop(k,None)
                event["photos"]=[dict(photo) for photo in (sample["photos"]*2)[:count]]
                if not count:
                    event.pop("memory_theme",None)
                    event.pop("pacing",None)
                else:
                    event.update(memory_theme="letters" if count==1 else "movie", pacing="relaxed",
                                 person_name="आर्या · Ananya Kapoor and everyone who came with us to the lighthouse by the sea 🌅")
                response=await download(owner)
                assert response.status_code==200
                with ZipFile(io.BytesIO(response.content)) as archive:
                    assert archive.testzip() is None
                    assert not json.loads(archive.read("manifest.json"))["event"]["saved_wishes"]
                    tmp=Path(tempfile.mkdtemp(dir=OUTPUT))
                    archive.extractall(tmp)
                    dest=OUTPUT/"extracted"/f"edge{count}"
                    if dest.exists():
                        dest.rename(previous/(dest.name+"-"+tmp.name))
                    tmp.rename(dest)
            event["download_policy"]["recipients"]=False
            assert (await download(grant)).status_code==403
            assert (await download(owner)).status_code==200
            event["created_at"]="2020-01-01T00:00:00+00:00"
            assert (await download(owner)).status_code==410


if __name__=="__main__":
    asyncio.run(generate())
