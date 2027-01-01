import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from PIL import Image

import celebration_export as archive

REAL_STATIC_FILE = archive.static_file


class ExportDiagnosticsTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.assets = self.root / "release"
        self.assets.mkdir()
        self.tmp = self.root / "exports"
        self.event = {"person_name": "Local Audit", "theme": "royal_gold",
            "memory_theme": "polaroid", "download_policy": {"media_rights": True}}
        slots = ("opening", "password", "heading", "name", "caption", "message", "final")
        self.manifest = self.assets / "offline" / "manifest.json"
        self.manifest.parent.mkdir(parents=True)
        self.manifest.write_text(json.dumps({"art": ["polaroid/setting.webp", "polaroid/entrance/open.wav"],
            "defaults": {"royal_gold": dict.fromkeys(slots, "Kalam")}, "palettes": {}}))
        for name in ("offline/player.js", "offline/player.css", "scrapbook/polaroid/setting.webp",
                     "scrapbook/polaroid/entrance/open.wav"):
            path = self.assets / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"release asset")
        for theme in sorted(archive.THEMES - {"polaroid"}):
            for suffix in ("setting.webp", "entrance/open.wav"):
                path = self.assets / f"scrapbook/{theme}/{suffix}"
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(b"release asset")
        for slug in ("outfit", "playfair-display", "dancing-script", "kalam"):
            path = self.assets / f"fonts/{slug}/font.css"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("/* local font stylesheet */")
        self.photo = self.root / "photo.jpg"
        Image.new("RGB", (12, 12), "red").save(self.photo, "JPEG")

    def tearDown(self):
        self.temp.cleanup()

    def _static_file(self, name, _work):
        path = self.assets / name
        if path.is_file():
            return path
        raise ValueError("Asset unavailable")

    def _download(self, _url, destination, _limit):
        destination.write_bytes(self.photo.read_bytes())

    def _fail(self, stage, event=None, static_file=None, receive=None, mkstemp=None,
              origin="", build_dir=None):
        with patch.object(archive, "TMP", self.tmp), \
             patch.object(archive, "static_file", static_file if static_file is not None else self._static_file), \
             patch.object(archive, "receive", receive or self._download), \
             patch.dict("os.environ", {"CLOUDINARY_CLOUD_NAME": "test", "OFFLINE_ASSET_ORIGIN": origin,
                                       "OFFLINE_BUILD_DIR": str(build_dir or self.assets)}):
            contexts = [patch("tempfile.mkstemp", mkstemp)] if mkstemp else []
            for context in contexts:
                context.start()
            try:
                with self.assertRaises(archive.ExportFailure) as caught:
                    archive.make_package(event or self.event, [], confirm_media=True)
            finally:
                for context in reversed(contexts):
                    context.stop()
        self.assertEqual(caught.exception.stage, stage)
        return caught.exception

    def test_remote_spa_fallback_is_not_a_player(self):
        def fallback(url, destination, limit):
            destination.write_bytes(b"  <!DOCTYPE html><html>Application shell</html>")
        with patch.dict("os.environ", {"OFFLINE_BUILD_DIR": str(self.root / "missing"),
                                       "OFFLINE_ASSET_ORIGIN": "https://fixture.invalid"}), patch.object(archive, "receive", fallback):
            with self.assertRaisesRegex(ValueError, "HTML fallback"):
                REAL_STATIC_FILE("offline/player.js", self.root)

    def test_mixed_release_is_rejected(self):
        with patch.object(archive, "static_file", self._static_file):
            with self.assertRaisesRegex(ValueError, "versions differ"):
                archive.release_file("offline/player.js", self.root, {"offline/player.js": "0" * 64})

    def _with_photo(self, url="https://res.cloudinary.com/test/image/upload/v1/celebration-qr/photos/demo/photo.jpg"):
        event = dict(self.event)
        event["photos"] = [{"url": url}]
        return event

    def test_all_nine_themes_package_in_linux_case_sensitive_layout(self):
        slots = ("opening", "password", "heading", "name", "caption", "message", "final")
        for theme in sorted(archive.THEMES):
            with self.subTest(theme=theme), patch.object(archive, "TMP", self.tmp), \
                 patch.object(archive, "static_file", self._static_file), \
                 patch.object(archive, "receive", self._download), \
                 patch.dict("os.environ", {"CLOUDINARY_CLOUD_NAME": "test", "OFFLINE_BUILD_DIR": str(self.assets)}):
                self.manifest.write_text(json.dumps({"art": [f"{theme}/setting.webp", f"{theme}/entrance/open.wav"],
                    "defaults": {"royal_gold": dict.fromkeys(slots, "Kalam")}, "palettes": {}}))
                event = dict(self.event, memory_theme=theme)
                result = archive.make_package(event, [], confirm_media=True)
                with ZipFile(result) as package:
                    self.assertIn("offline/player.js", package.namelist())
                    self.assertIn("offline/player.css", package.namelist())
                    self.assertIn(f"scrapbook/{theme}/setting.webp", package.namelist())
                    player_data = package.read("keepsake.js").decode()
                    self.assertIn(f"{theme}/entrance/open.wav", player_data)
                    self.assertIn("data:audio/wav;base64,", player_data)
                result.unlink()

    def test_unknown_theme_is_diagnosed_before_assets(self):
        self._fail("theme_validation", dict(self.event, memory_theme="unknown"))

    def test_missing_theme_asset_is_diagnosed(self):
        self._fail("theme_artwork", static_file=lambda name, work: (_ for _ in ()).throw(ValueError("Asset unavailable"))
                   if name == "scrapbook/polaroid/setting.webp" else self._static_file(name, work))

    def test_missing_animation_is_diagnosed(self):
        self._fail("theme_animation", static_file=lambda name, work: (_ for _ in ()).throw(ValueError("Asset unavailable"))
                   if name.endswith("/open.wav") else self._static_file(name, work))

    def test_missing_font_is_diagnosed(self):
        self._fail("font_stylesheet", static_file=lambda name, work: (_ for _ in ()).throw(ValueError("Asset unavailable"))
                   if name == "fonts/kalam/font.css" else self._static_file(name, work))

    def test_missing_release_asset_is_diagnosed(self):
        self._fail("offline_player_asset", static_file=lambda name, work: (_ for _ in ()).throw(ValueError("Asset unavailable"))
                   if name == "offline/player.js" else self._static_file(name, work))

    def test_missing_build_and_failed_remote_asset_are_diagnosed(self):
        def remote_failure(url, destination, limit):
            raise ValueError("Asset unavailable (HTTP 503)")
        self._fail("release_manifest", static_file=REAL_STATIC_FILE, receive=remote_failure,
                   origin="https://assets.example", build_dir=self.root / "missing-build")

    def test_untrusted_and_invalid_media_urls_are_diagnosed_without_url(self):
        for url in ("not a URL", "https://example.test/private/photo.jpg?token=secret"):
            with self.subTest(url_type=url.split(":", 1)[0]):
                failure = self._fail("media_validation", self._with_photo(url))
                self.assertNotIn("example.test", str(failure))
                self.assertNotIn("secret", str(failure))
                self.assertNotIn(url, failure.asset_ref or "")

    def test_unsupported_media_format_is_diagnosed(self):
        url = "https://res.cloudinary.com/test/image/upload/v1/celebration-qr/photos/demo/file.exe"
        self._fail("media_format_validation", self._with_photo(url))

    def test_expired_cloudinary_media_authorization_status_is_diagnosed(self):
        url = "https://res.cloudinary.com/test/image/upload/v1/celebration-qr/photos/demo/photo.jpg"
        def unauthorized(_url, _destination, _limit):
            raise ValueError("Asset unavailable (HTTP 401)")
        failure = self._fail("media_download", self._with_photo(url), receive=unauthorized)
        self.assertIn("HTTP 401", str(failure))
        self.assertRegex(failure.asset_ref, r"^media:sha256:[a-f0-9]{12}$")

    def test_cloudinary_response_failure_status_is_diagnosed(self):
        url = "https://res.cloudinary.com/test/image/upload/v1/celebration-qr/photos/demo/photo.jpg"
        def unavailable(_url, _destination, _limit):
            raise ValueError("Asset unavailable (HTTP 503)")
        failure = self._fail("media_download", self._with_photo(url), receive=unavailable)
        self.assertIn("HTTP 503", str(failure))

    def test_receive_preserves_remote_status_for_local_diagnostics(self):
        class Response:
            status_code = 401
            def __enter__(self): return self
            def __exit__(self, *_args): return False
        with patch.object(archive.requests, "get", return_value=Response()):
            with self.assertRaisesRegex(ValueError, "HTTP 401"):
                archive.receive("https://res.cloudinary.com/test/private", self.root / "unauthorized.bin", 1024)

    def test_temporary_filesystem_restriction_is_diagnosed(self):
        def restricted(**_kwargs):
            raise PermissionError("read-only filesystem")
        self._fail("temporary_file_create", mkstemp=restricted)

    def test_invalid_font_relative_reference_is_diagnosed(self):
        def bad_css(name, work):
            if name == "fonts/kalam/font.css":
                path = self.root / "bad-font.css"
                path.write_text("@font-face{src:url('../../private.woff2')}")
                return path
            return self._static_file(name, work)
        self._fail("font_reference_validation", static_file=bad_css)

    def test_traceback_and_error_message_do_not_contain_media_url_or_tokens(self):
        url = "https://res.cloudinary.com/test/image/upload/v1/celebration-qr/photos/private/private.jpg?token=secret"
        def response_failure(_url, _destination, _limit):
            raise ValueError("fetch failed at https://private.example/path?token=secret")
        valid_url = "https://res.cloudinary.com/test/image/upload/v1/celebration-qr/photos/private/photo.jpg"
        failure = self._fail("media_download", self._with_photo(valid_url), receive=response_failure)
        self.assertNotIn("private.example", str(failure))
        self.assertNotIn("secret", str(failure))
        self.assertNotIn("private.example", failure.safe_traceback)
        self.assertIn("celebration_export.py", failure.safe_traceback)


if __name__ == "__main__":
    unittest.main()
