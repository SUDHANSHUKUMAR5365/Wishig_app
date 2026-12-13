import base64
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

import celebration_export as archive
import celebration_storage as storage
from fastapi import HTTPException


class PortableCelebrationTest(unittest.TestCase):
    def test_keepsake_retains_approved_media_and_typography_after_source_removal(self):
        with tempfile.TemporaryDirectory() as directory:
            work = Path(directory)
            source = work / "uploaded.webp"
            source.write_bytes(b"test photograph payload")
            static = work / "fixture.bin"
            static.write_bytes(b"fixture")
            slots = ("opening","password","heading","name","caption","message","final")
            manifest = work / "manifest.json"
            manifest.write_text(json.dumps({"art":["polaroid/entrance/open.wav"],
                 "defaults":{"royal_gold":dict.fromkeys(slots,"Kalam")}}))
            def release(name,_):
                return manifest if name.endswith("manifest.json") else static
            def download(url,path,limit):
                path.write_bytes(source.read_bytes())
            event={"id":"private-id","theme":"royal_gold","memory_theme":"polaroid",
                "photos":[{"url":"https://res.cloudinary.com/test/image/upload/v1/celebration-qr/photos/test/photo.webp"}],
                "lock_pin":"0012","user_id":"private-owner","typography":{"name":{"fontFamily":"Kalam"}},
                "song_url":"unlicensed-audio","download_policy":{"media_rights":True,"include_audio":False}}
            with patch.dict("os.environ",{"CLOUDINARY_CLOUD_NAME":"test"}),patch.object(archive,"TMP",work/"exports"),patch.object(archive,"static_file",release),patch.object(archive,"receive",download):
                result=archive.make_package(event,["Best wishes"])
                source.unlink()
                with ZipFile(result) as package:
                    text=package.read("keepsake.js").decode()
                    record=json.loads(text.split(";\n",1)[0].split("=",1)[1])
                    self.assertEqual(package.read(record["photos"][0]["url"]),b"test photograph payload")
                    self.assertEqual(record["saved_wishes"],["Best wishes"])
                    self.assertEqual(record["typography"],event["typography"])
                    self.assertIn("fonts/kalam/font.css",package.namelist())
                    self.assertNotIn("lock_pin",record)
                    self.assertNotIn("unlicensed-audio",text)
                    self.assertNotIn("private-owner",text)
                event["download_policy"]["media_rights"]=False
                with self.assertRaises(HTTPException):
                    archive.make_package(event,[])

    def test_system_assets_are_outside_cleanup_namespace(self):
        with patch.dict("os.environ",{"CLOUDINARY_CLOUD_NAME":"test"}):
            for folder in ("avatars","payments","theme-assets"):
                url=f"https://res.cloudinary.com/test/image/upload/v1/celebration-qr/{folder}/image.webp"
                self.assertIsNone(storage.asset(url))
