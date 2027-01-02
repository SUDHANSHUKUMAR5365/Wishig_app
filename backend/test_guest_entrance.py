"""Guest entrance contract. These tests use an in-memory mock of event reads."""
import os
import unittest
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import httpx

os.environ.setdefault("MONGO_URL", "mongodb://127.0.0.1:27017")
os.environ.setdefault("DB_NAME", "entrance_test")
os.environ.setdefault("JWT_SECRET", "disposable-test-signing-key-for-guest-entrance")

import server


class GuestEntranceTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.event = {"created_at":server.storage.now().isoformat(),
            "id": str(uuid4()), "user_id": str(uuid4()), "memory_theme": "diary",
            "person_name": "Private recipient", "photos": [{"url": "private-photo"}],
            "song_url": "private-song", "lock_pin": "0034", "lock_hint": "Four digits",
        }
        self.endpoint = "/api/events/" + self.event["id"]
        self.db = AsyncMock()
        self.db.events.find_one.return_value = self.event
        self.patch = patch.object(server, "db", self.db)
        self.patch.start()
        self.addCleanup(self.patch.stop)
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app), base_url="http://fixture")
        self.addAsyncCleanup(self.client.aclose)

    async def test_locked_preview_and_verification(self):
        self.event["sender_name"] = "Alex"
        for path in (self.endpoint, self.endpoint + "/entrance"):
            response = await self.client.get(path)
            self.assertEqual(set(response.json()), {"id", "memory_theme", "locked", "hint"})
            self.assertTrue(response.json()["locked"])
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        refused = await self.client.post(self.endpoint + "/open", json={"pin": "4321"})
        self.assertEqual(refused.status_code, 403)
        self.db.events.update_one.assert_not_awaited()
        opened = await self.client.post(self.endpoint + "/open", json={"pin": "0034"})
        self.assertEqual(opened.status_code, 200)
        content = opened.json()["event"]
        self.assertEqual(content["photos"], self.event["photos"])
        self.assertNotIn("lock_pin", content)
        wish = {"visit_id": str(uuid4()), "wish": "Happy birthday"}
        auth = {"Authorization": "Bearer " + opened.json()["grant"]}
        saved = await self.client.post(self.endpoint + "/responses", json=wish, headers=auth)
        self.assertEqual(saved.status_code, 200)
        note = {"visit_id": wish["visit_id"], "thank_you": "Thank you!"}
        response = await self.client.post(self.endpoint + "/responses", json=note, headers=auth)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.db.event_responses.update_one.await_args.args[1]["$set"], {"thank_you": "Thank you!"})
        mixed = await self.client.post(self.endpoint + "/responses", json={**wish, **note}, headers=auth)
        self.assertEqual(mixed.status_code, 400)
        self.event["lock_pin"] = "7521"
        expired = await self.client.post(self.endpoint + "/responses", json=wish, headers=auth)
        self.assertEqual(expired.status_code, 403)

    async def test_unprotected_event_opens_directly_and_preserves_all_photos(self):
        self.event.update(lock_pin=None, sender_name="Alex", person_name="Mira", memory_theme=None, photos=[{"url": str(i)} for i in range(25)])
        meta = (await self.client.get(self.endpoint + "/entrance")).json()
        self.assertFalse(meta["locked"])
        self.assertEqual((meta["sender_name"],meta["person_name"]),("Alex","Mira"))
        self.assertEqual(meta["memory_theme"], "polaroid")
        reply = (await self.client.post(self.endpoint + "/open", json={})).json()
        self.assertIsNone(reply["grant"])
        self.assertEqual(reply["event"]["photos"], self.event["photos"])
