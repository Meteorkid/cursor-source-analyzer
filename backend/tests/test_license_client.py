import importlib.util
import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from license_client import LicenseClient, LicenseError, PRODUCT_ID  # noqa: E402

NOW = datetime(2026, 12, 17, tzinfo=timezone.utc)
OFFICIAL = {"CURSOR_SOURCE_ANALYZER_OFFICIAL_BUILD": "1"}
SOURCE = {"CURSOR_SOURCE_ANALYZER_OFFICIAL_BUILD": "0"}


def lease(days=7, kind="trial"):
    return {"lease": {"type": kind,
                      "expiresAt": (NOW + timedelta(days=days)).isoformat()},
            "deviceToken": "tok-1"}


class LicenseClientTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.state = Path(self.tmp.name) / "license.json"
        self.now = NOW
        self.calls = []

    def tearDown(self):
        self.tmp.cleanup()

    def client(self, handler, env=OFFICIAL):
        def transport(url, body):
            self.calls.append((url, dict(body)))
            return handler(url, body)
        return LicenseClient(state_path=self.state, env=dict(env),
                             transport=transport, clock=lambda: self.now)

    def test_source_build_unrestricted_and_offline(self):
        def boom(url, body):
            raise AssertionError("source build must not call license server")
        status = self.client(boom, env=SOURCE).ensure()
        self.assertTrue(status["allowed"])
        self.assertEqual(status["mode"], "source")

    def test_official_trial_request_and_status(self):
        client = self.client(lambda url, body: lease())
        status = client.ensure()
        self.assertTrue(status["allowed"])
        self.assertEqual(status["mode"], "trial")
        url, body = self.calls[0]
        self.assertTrue(url.endswith("/trial"))
        self.assertEqual(body["productId"], PRODUCT_ID)
        self.assertRegex(body["deviceId"], r"^[a-f0-9]{64}$")
        self.assertTrue(body["deviceName"])
        self.assertNotIn("deviceToken", status)  # 不向前端泄露

    def test_activate_sends_code(self):
        client = self.client(lambda url, body: lease(days=365, kind="activated"))
        status = client.activate(" CODE-123 ")
        self.assertEqual(status["mode"], "activated")
        url, body = self.calls[0]
        self.assertTrue(url.endswith("/activate"))
        self.assertEqual(body["code"], "CODE-123")

    def test_device_limit_message(self):
        def reject(url, body):
            raise LicenseError("激活设备已达上限（最多 3 台），请先在旧设备上解绑再激活。", status=409)
        with self.assertRaises(LicenseError) as ctx:
            self.client(reject).activate("X")
        self.assertIn("3 台", str(ctx.exception))

    def test_offline_lease_then_lock(self):
        # 服务端 lease 带最长 7 天离线期：期内离线可用，到期锁定
        client = self.client(lambda url, body: lease(days=7, kind="lifetime"))
        client.activate("CODE")
        self.now = NOW + timedelta(days=6)
        self.assertTrue(client.status()["allowed"])
        self.assertEqual(client.status()["mode"], "activated")
        self.now = NOW + timedelta(days=8)  # lease 到期：锁定但保留配置
        status = client.status()
        self.assertFalse(status["allowed"])
        self.assertIn("activate", status["activationCommand"])
        self.assertTrue(json.loads(self.state.read_text())["deviceId"])

    def test_trial_expiry_locks_without_grace(self):
        client = self.client(lambda url, body: lease(days=7))
        client.ensure()
        self.now = NOW + timedelta(days=8)
        self.assertFalse(client.status()["allowed"])

    def test_server_rejection_on_refresh_locks(self):
        client = self.client(lambda url, body: lease(days=7, kind="annual"))
        client.activate("CODE")
        self.now = NOW + timedelta(days=8)

        def reject(url, body):
            raise LicenseError("授权已被拒绝。", status=403)
        client2 = self.client(reject)
        status = client2.ensure(force=True)
        self.assertFalse(status["allowed"])
        self.assertEqual(status["mode"], "locked")

    def test_network_failure_within_lease_still_allowed(self):
        client = self.client(lambda url, body: lease(days=7, kind="annual"))
        client.activate("CODE")
        self.now = NOW + timedelta(days=6, hours=12)  # 临近到期触发 refresh

        def offline(url, body):
            raise LicenseError("无法连接授权服务器，请检查网络后重试。")
        status = self.client(offline).ensure(force=True)
        self.assertTrue(status["allowed"])  # 离线期内不误锁
        self.assertEqual(status["mode"], "activated")

    def test_deactivate_clears_lease_keeps_device(self):
        client = self.client(lambda url, body: lease(days=365, kind="activated"))
        client.activate("CODE")
        device_id = client.device_id
        client.deactivate()
        url, body = self.calls[-1]
        self.assertTrue(url.endswith("/deactivate"))
        self.assertEqual(body["deviceToken"], "tok-1")
        saved = json.loads(self.state.read_text())
        self.assertEqual(saved["deviceId"], device_id)
        self.assertNotIn("deviceToken", saved)
        self.assertNotIn("lease", saved)

    def test_base_url_configurable(self):
        env = {**OFFICIAL, "CURSOR_SOURCE_ANALYZER_LICENSE_BASE_URL": "https://example.test/lic/"}
        self.client(lambda url, body: lease(), env=env).ensure()
        self.assertEqual(self.calls[0][0], "https://example.test/lic/trial")


@unittest.skipUnless(importlib.util.find_spec("flask"), "flask not installed")
class FlaskGateTest(unittest.TestCase):
    def test_locked_official_build_blocks_api_but_not_status(self):
        import os
        with tempfile.TemporaryDirectory() as tmp:
            env = {**os.environ, **OFFICIAL,
                   "CURSOR_SOURCE_ANALYZER_LICENSE_HOME": tmp,
                   "CURSOR_SOURCE_ANALYZER_LICENSE_BASE_URL": "http://127.0.0.1:9"}
            # 子进程隔离，避免 app 模块级 LicenseClient 状态串扰
            import subprocess
            code = (
                "import app; c = app.app.test_client();"
                "print(c.get('/api/license/status').status_code);"
                "r = c.get('/api/overview'); print(r.status_code);"
                "print(r.get_json()['error'])"
            )
            # 本地试用兜底会放行 7 天；预置已过期试用以验证锁定
            Path(tmp, "license.json").write_text(json.dumps({
                "deviceId": "dev-1", "deviceName": "test",
                "leaseKind": "trial",
                "leaseExpiresAt": "2020-01-01T00:00:00Z",
                "deviceToken": "tok",
            }))
            result = subprocess.run(
                [sys.executable, "-c", code], cwd=str(Path(__file__).resolve().parents[1]),
                env=env, capture_output=True, text=True, timeout=60)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.splitlines(), ["200", "403", "license_locked"])


if __name__ == "__main__":
    unittest.main()


class Msl1LeaseTest(unittest.TestCase):
    setUp = LicenseClientTest.setUp
    tearDown = LicenseClientTest.tearDown
    client = LicenseClientTest.client

    def test_msl1_signed_lease_payload(self):
        import base64
        payload = {"version": 1, "productId": PRODUCT_ID, "deviceId": "x" * 64,
                   "licenseId": "lic", "kind": "lifetime",
                   "issuedAt": int(NOW.timestamp()),
                   "expiresAt": int((NOW + timedelta(days=7)).timestamp()),
                   "entitlementExpiresAt": None}
        encoded = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
        client = self.client(lambda url, body: {"lease": f"MSL1.{encoded}.sig",
                                                 "deviceToken": "tok-1"})
        status = client.activate("CODE")
        self.assertTrue(status["allowed"])
        self.assertIn("永久", status["message"])
        client.refresh()
        url, body = self.calls[-1]
        self.assertTrue(url.endswith("/refresh"))
        self.assertEqual(body["deviceToken"], "tok-1")
        self.assertNotIn("deviceName", body)
