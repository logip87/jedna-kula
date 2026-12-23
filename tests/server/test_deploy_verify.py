"""Deployment verification contracts; no FTP, credentials or network access."""
import importlib.util
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import urllib.parse
import urllib.request


spec = importlib.util.spec_from_file_location(
    "cal_ftp", Path(__file__).resolve().parents[2] / "scripts" / "cal-ftp.py"
)
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


class VerifyDeployment(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.files = {
            "index.html": b"<html>current release</html>",
            "assets/app.hash.js": b"console.log('current release')",
            "sw.js": b"// current worker",
            "manifest.webmanifest": b'{"display":"standalone"}',
            ".htaccess": b"Require all denied",
            ".vite/manifest.json": b'{"private":"build metadata"}',
            "assets/.private/metadata.json": b"private",
            "api/analytics.php": b"<?php echo 'executed';",
        }
        for name, content in self.files.items():
            target = self.root / "dist" / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
        self.requested = []
        self.responses = {}
        project = patch.object(deploy, "PROJECT", self.root)
        site = patch.object(deploy, "SITE_URL", "https://example.invalid")
        network = patch.object(deploy.urllib.request, "urlopen", self.respond)
        delay = patch.object(deploy.time, "sleep")
        for replacement in (project, site, network, delay):
            replacement.start()
            self.addCleanup(replacement.stop)

    def respond(self, request, timeout):
        self.assertEqual(timeout, 30)
        url = request.full_url if isinstance(request, urllib.request.Request) else request
        name = urllib.parse.unquote(urllib.parse.urlsplit(url).path).lstrip("/")
        self.requested.append(name)
        content = self.responses.get(name)
        if content is None:
            content = self.files["index.html"] if name in ("lessons", "training", "rules") else self.files[name]
        return io.BytesIO(content)

    def test_public_assets_and_routes_are_verified_without_private_metadata(self):
        deploy.verify()
        self.assertCountEqual(self.requested, [
            "index.html", "assets/app.hash.js", "sw.js", "manifest.webmanifest",
            "lessons", "training", "rules",
        ])

    def test_changed_public_asset_fails_verification(self):
        self.responses["assets/app.hash.js"] = b"stale release"
        with self.assertRaisesRegex(RuntimeError, "assets/app.hash.js"):
            deploy.verify()

    def test_stale_spa_response_is_retried_with_a_new_cache_key(self):
        requests = []

        def respond(request, timeout):
            url = urllib.parse.urlsplit(request.full_url)
            if url.path == "/training":
                requests.append(url.query)
                if len(requests) == 1:
                    return io.BytesIO(b"stale entry point")
            return self.respond(request, timeout)

        with patch.object(deploy.urllib.request, "urlopen", respond):
            deploy.verify()
        self.assertEqual(len(set(requests)), 2)
        self.assertTrue(all(query.startswith("deploy-check=") for query in requests))

    def test_wrong_spa_fallback_fails_verification(self):
        self.responses["training"] = b"not the entry point"
        with self.assertRaisesRegex(RuntimeError, "SPA fallback: /training"):
            deploy.verify()

    def test_plain_http_is_rejected_before_any_request(self):
        with patch.object(deploy, "SITE_URL", "http://example.invalid"):
            with self.assertRaisesRegex(RuntimeError, "HTTPS"):
                deploy.verify()
        self.assertEqual(self.requested, [])


if __name__ == "__main__":
    unittest.main()
