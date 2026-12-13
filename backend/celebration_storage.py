"""Retention, media identity and durable cleanup for celebration-owned assets."""
import asyncio
import hashlib
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import cloudinary.api
import cloudinary.uploader
from fastapi import HTTPException
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

LIFETIME = timedelta(days=30)
FOLDERS = {"photos", "stickers", "videos", "songs", "voice", "game_assets"}
ROOT_MEDIA = ("video_url", "voice_message_url", "song_url", "custom_background_url")


def now():
    return datetime.now(timezone.utc)


def utc(value):
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def deadline(event):
    return utc(event["created_at"]) + LIFETIME


def expired(event):
    return bool(event.get("deleting")) or deadline(event) <= now()


async def active(db, event_id, query=None):
    event = await db.events.find_one({"id": event_id, **(query or {})}, {"_id": 0})
    if not event:
        if not query and await db.expired_celebrations.find_one({"_id": event_id}):
            raise HTTPException(410, "Celebration expired")
        raise HTTPException(404, "Celebration not found")
    if expired(event):
        raise HTTPException(410, "Celebration expired")
    event["expires_at"] = deadline(event).isoformat()
    return event


def media_slots(event):
    """Yield mutable containers and keys for the media fields the player supports."""
    for field in ROOT_MEDIA:
        if event.get(field):
            yield event, field
    for photo in event.get("photos") or []:
        for field in ("url", "sticker_url"):
            if photo.get(field):
                yield photo, field
    for item in event.get("timeline") or []:
        if item.get("image_url"):
            yield item, "image_url"
    for game in (event.get("games_config") or {}).values():
        if isinstance(game, dict):
            settings=game.get("settings") or {}
            if settings.get("reward_image"):yield settings,"reward_image"
            images = settings.get("photos") or []
            for i, url in enumerate(images):
                if isinstance(url,str) and url:
                    yield images, i


def asset(url):
    if not isinstance(url, str):
        return None
    parsed = urlsplit(url)
    cloud = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    if parsed.scheme != "https" or parsed.netloc != "res.cloudinary.com" or not cloud:
        return None
    match = re.fullmatch("/"+re.escape(cloud)+r"/(image|video)/upload/(?:v[0-9]+/)?(celebration-qr/([a-z_]+)/[a-zA-Z0-9/_-]+)\.([a-zA-Z0-9]+)",parsed.path)
    if not match or match[3] not in FOLDERS or parsed.query or parsed.fragment:
        return None
    return {"type":match[1],"public_id":match[2],"extension":match[4].lower()}


def resource_key(item):
    return item["type"] + ":" + item["public_id"]


def resources(event):
    found = {}
    for parent, key in media_slots(event):
        item = asset(parent[key])
        if item:
            found[resource_key(item)] = item
    return found


async def enqueue(db, event):
    for key, item in resources(event).items():
        await db.expiration_assets.update_one({"_id":key}, {"$setOnInsert":{
            **item, "event_id":event["id"], "state":"pending", "bytes":0, "attempts":0}}, upsert=True)


async def register_folder(db,owner,scope,folder):
    if not scope or folder not in FOLDERS:return
    key=owner+"/"+str(scope)
    try:
        await db.upload_scopes.update_one({"_id":key,"retired":{"$ne":True}},
            {"$setOnInsert":{"created_at":now().isoformat(),"owner":owner,"scope":str(scope)},
             "$addToSet":{"folders":folder}},upsert=True)
    except DuplicateKeyError:
        raise HTTPException(410,"This upload folder has expired.")


async def inventory(db):
    # Signed direct uploads may have been removed in the wizard before publishing.
    cutoff=(now()-LIFETIME).isoformat()
    async for record in db.upload_scopes.find({"$or":[{"retired":True},{"event_id":{"$exists":False},"created_at":{"$lt":cutoff}}]}):
        if record.get("inventoried"):continue
        try:
            for folder in record.get("folders",[]):
                kind="video" if folder in ("videos","songs","voice") else "image"
                prefix=f'celebration-qr/{folder}/{record["owner"]}/{record["scope"]}/'
                cursor=None
                while True:
                    opts={"type":"upload","resource_type":kind,"prefix":prefix,"max_results":100}
                    if cursor:opts["next_cursor"]=cursor
                    page=await asyncio.to_thread(cloudinary.api.resources,**opts)
                    for obj in page["resources"]:
                        public_id=obj["public_id"]
                        if public_id.startswith(prefix):
                            await db.expiration_assets.update_one({"_id":kind+":"+public_id},{"$setOnInsert":{
                                "public_id":public_id,"type":kind,"event_id":record.get("event_id"),"bytes":obj.get("bytes",0),
                                "state":"pending","attempts":0}},upsert=True)
                    cursor=page.get("next_cursor")
                    if not cursor:break
            await db.upload_scopes.update_one({"_id":record["_id"]},{"$set":{"retired":True,"inventoried":True},"$unset":{"error":""}})
        except Exception as exc:
            await db.upload_scopes.update_one({"_id":record["_id"]},{"$set":{"error":type(exc).__name__},"$inc":{"failures":1}})


async def retire(db,event, reason="expired"):
    # Persist the manifest before removing the only copy of a legacy URL.
    await db.events.update_one({"id":event["id"]},{"$set":{"deleting":True}})
    current = await db.events.find_one({"id":event["id"]})
    if current:
        await enqueue(db,current)
    await db.upload_scopes.update_many({"event_id":event["id"]},{"$set":{"retired":True}})
    if reason=="expired":
        await db.expired_celebrations.update_one({"_id":event["id"]},{"$setOnInsert":{
            "expired_at":deadline(event).isoformat()}},upsert=True)
    for collection in (db.event_responses, db.feedback):
        await collection.delete_many({"event_id":event["id"]})
    await db.notifications.delete_many({"retention_event":event["id"]})
    await db.events.delete_one({"id":event["id"],"deleting":True})


async def referenced(db,item):
    # Match the canonical public ID across URL versions and file extensions.
    pattern = "/" + re.escape(item["public_id"]) + r"\.[A-Za-z0-9]+$"
    ref = {"$regex":pattern}
    fields = (*ROOT_MEDIA, "photos.url", "photos.sticker_url", "timeline.image_url", "games_config.memory_match.settings.photos","games_config.lucky_gift.settings.reward_image")
    if await db.events.find_one({"$or":[{k:ref} for k in fields]},{"_id":1}):
        return True
    return bool(await db.users.find_one({"avatar_url":ref},{"_id":1}))


def provider_bytes(item):
    try:
        return cloudinary.api.resource(item["public_id"],resource_type=item["type"]).get("bytes",0)
    except cloudinary.exceptions.NotFound:
        return 0


def remove_resource(item):
    result = cloudinary.uploader.destroy(item["public_id"],resource_type=item["type"],invalidate=True)
    if result.get("result") not in ("ok","not found"):
        raise RuntimeError("Provider did not confirm deletion")


async def purge_one(db,item):
    if await referenced(db,item):
        await db.expiration_assets.update_one({"_id":item["_id"]},{"$set":{"state":"shared","retry_at":(now()+timedelta(hours=6)).isoformat()}})
        return
    size=item.get("bytes",0)
    if not size:
        size=await asyncio.to_thread(provider_bytes,item)
        await db.expiration_assets.update_one({"_id":item["_id"]},{"$set":{"bytes":size}})
    await asyncio.to_thread(remove_resource,item)
    if item["public_id"].startswith("celebration-qr/stickers/"):
        suffix=item["public_id"][len("celebration-qr/stickers/"):]
        await db.photo_stickers.delete_one({"_id":suffix})
    await db.expiration_assets.update_one({"_id":item["_id"]},{"$set":{
        "state":"deleted","reclaimed_bytes":size,"finished_at":now().isoformat()},"$unset":{"error":"","retry_at":""}})


async def maintenance(db):
    clock=now()
    await db.events.create_index("expires_at")
    await db.events.create_index("id",unique=True)
    async for event in db.events.find({}):
        end=deadline(event)
        if end<=clock or event.get("deleting"):
            await retire(db,event,"expired" if end<=clock else "removed")
            continue
        if event.get("expires_at")!=end.isoformat():
            await db.events.update_one({"_id":event["_id"]},{"$set":{"expires_at":end.isoformat()}})
        days=(end-clock).total_seconds()/86400
        threshold=next((n for n in (1,3,7) if days<=n),None)
        if threshold and event.get("user_id"):
            key=f'expiry/{event["id"]}/{threshold}'
            await db.notifications.update_one({"_id":key},{"$setOnInsert":{
                "id":str(uuid.uuid5(uuid.NAMESPACE_URL,key)), "user_id":event["user_id"],"retention_event":event["id"],
                "title":"Celebration expires within "+("24 hours" if threshold==1 else f"{threshold} days"),
                "message":"Your beautiful memories deserve to stay forever. Download your celebration to keep it permanently.",
                "link":"/dashboard#event-"+event["id"],"type":"expiration","is_read":False,"created_at":clock.isoformat()}},upsert=True)
    await inventory(db)
    async for item in db.expiration_assets.find({"state":{"$ne":"deleted"},"$or":[{"retry_at":{"$exists":False}},{"retry_at":{"$lte":clock.isoformat()}}]}):
        lease=uuid.uuid4().hex
        claimed=await db.expiration_assets.find_one_and_update({"_id":item["_id"],"state":{"$ne":"deleted"},
            "$or":[{"lease_until":{"$exists":False}},{"lease_until":{"$lt":now().isoformat()}}]},
            {"$set":{"lease":lease,"lease_until":(now()+timedelta(minutes=15)).isoformat()},"$inc":{"attempts":1}},return_document=ReturnDocument.AFTER)
        if not claimed:continue
        try:
            await purge_one(db,claimed)
        except Exception as exc:
            await db.expiration_assets.update_one({"_id":item["_id"],"lease":lease},{"$set":{
                "state":"failed","error":type(exc).__name__,"retry_at":(now()+timedelta(minutes=10)).isoformat()}})
        finally:
            await db.expiration_assets.update_one({"_id":item["_id"],"lease":lease},{"$unset":{"lease":"","lease_until":""}})
