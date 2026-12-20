"""The synchronous Cloudinary SDK must not block the FastAPI event loop."""
import asyncio
import os
import threading
import time
import unittest
from io import BytesIO
from unittest.mock import patch

os.environ.setdefault("MONGO_URL", "mongodb://127.0.0.1:27017")
os.environ.setdefault("DB_NAME", "upload_test")
os.environ.setdefault("JWT_SECRET", "disposable-test-signing-key-for-upload-test")

import server


class UploadEventLoopTest(unittest.IsolatedAsyncioTestCase):
    async def test_oversized_upload_is_rejected_after_bounded_read(self):
        class ReadProbe(BytesIO):
            requested = None

            def read(self, size=-1):
                self.requested = size
                return super().read(size)

        stream = ReadProbe(b"x" * (50 * 1024 * 1024 + 1))
        image = server.UploadFile(filename="large.jpg", file=stream)
        with self.assertRaises(server.HTTPException) as caught:
            await server.upload_file(image, "photos", {"id": "fixture-user"})

        self.assertEqual(caught.exception.status_code, 413)
        self.assertEqual(stream.requested, 50 * 1024 * 1024 + 1)

    async def test_cloudinary_upload_runs_off_the_event_loop(self):
        released = threading.Event()

        def upload(*_args, **_kwargs):
            if not released.wait(timeout=0.5):
                raise TimeoutError("event loop did not run while Cloudinary was pending")
            return {"secure_url": "https://example.invalid/photo.jpg", "public_id": "fixture", "bytes": 5}

        async def release_upload():
            await asyncio.sleep(0.03)
            released.set()

        pulse = asyncio.create_task(release_upload())
        image = server.UploadFile(filename="fixture.jpg", file=BytesIO(b"photo"), headers=None)
        with patch.object(server.cloudinary.uploader, "upload", side_effect=upload):
            response = await server.upload_file(image, "photos", {"id": "fixture-user"})
        await pulse

        self.assertEqual(response.url, "https://example.invalid/photo.jpg")
        self.assertEqual(response.size, 5)
        self.assertTrue(released.is_set())

    async def test_cloudinary_upload_concurrency_is_bounded(self):
        lock = threading.Lock()
        active = 0
        maximum = 0

        def upload(*_args, **_kwargs):
            nonlocal active, maximum
            with lock:
                active += 1
                maximum = max(maximum, active)
            time.sleep(0.04)
            with lock:
                active -= 1
            return {"secure_url": "https://example.invalid/photo.jpg", "public_id": "fixture", "bytes": 5}

        files = [server.UploadFile(filename=f"{i}.jpg", file=BytesIO(b"photo")) for i in range(9)]
        with patch.object(server.cloudinary.uploader, "upload", side_effect=upload):
            responses = await asyncio.gather(*(
                server.upload_file(file, "photos", {"id": "fixture-user"}) for file in files
            ))

        self.assertEqual(len(responses), 9)
        self.assertLessEqual(maximum, 3)
