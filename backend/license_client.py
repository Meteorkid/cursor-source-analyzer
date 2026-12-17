"""官方包 7 天试用 / 激活码授权客户端（仅标准库，无密钥）。

区分官方包与自行构建：
- 官方包打包时设置环境变量 ``CURSOR_SOURCE_ANALYZER_OFFICIAL_BUILD=1``，
  或在仓库根目录 / backend 目录放入 ``official-build.json`` 标记文件
  （该文件不进源码仓库，只随官方包分发）。
- 两者都没有时视为 MIT 源码自行构建，不做任何试用/激活限制。

授权服务（base URL 可用环境变量
``CURSOR_SOURCE_ANALYZER_LICENSE_BASE_URL`` 覆盖，客户端不含任何密钥）：
    POST {base}/trial|activate|refresh|deactivate
    body: productId / deviceId / deviceName，
          activate 另加 code，refresh/deactivate 另加 deviceToken
    返回: lease + deviceToken

到期后锁定业务接口，但保留本地配置（deviceId 等）与激活命令入口。
服务端 lease（MSL1 签名串）本身带最长 7 天离线期：离线可用至 lease
到期，到期需联网 refresh；服务器明确拒绝（4xx，限流除外）则立即锁定。
本地只读取 lease payload 的到期/类型做判定，不验签（无公钥下发），
refresh 时以服务器结果为准。
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import platform
import re
import secrets
import socket
import sys
import tempfile
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

PRODUCT_ID = "cursor-source-analyzer"
DEFAULT_BASE_URL = "https://www.imagentx.top/api/software-licenses"
TRIAL_DAYS = 7
OFFLINE_LEASE_DAYS = 7  # 服务端 lease 离线期上限
MAX_DEVICES = 3
ACTIVATION_COMMAND = "python3 backend/license_client.py activate <激活码>"

_HERE = Path(__file__).resolve().parent
_ROOT = _HERE.parent


class LicenseError(Exception):
    """带中文提示的授权错误；status 为 HTTP 状态码（网络错误为 None）。"""

    def __init__(self, message: str, status: int | None = None):
        super().__init__(message)
        self.status = status

    @property
    def is_server_rejection(self) -> bool:
        # 408/429 是暂时性失败，不应把用户锁死
        return self.status is not None and 400 <= self.status < 500 \
            and self.status not in (408, 429)


def is_official_build(env: dict | None = None) -> bool:
    env = os.environ if env is None else env
    flag = str(env.get("CURSOR_SOURCE_ANALYZER_OFFICIAL_BUILD", "")).strip().lower()
    if flag in ("1", "true", "yes", "official"):
        return True
    if flag in ("0", "false", "no", "source"):
        return False
    return (_ROOT / "official-build.json").is_file() or (_HERE / "official-build.json").is_file()


def base_url(env: dict | None = None) -> str:
    env = os.environ if env is None else env
    url = (
        env.get("CURSOR_SOURCE_ANALYZER_LICENSE_BASE_URL")
        or env.get("IMAGENTX_LICENSE_BASE_URL")
        or DEFAULT_BASE_URL
    )
    return str(url).rstrip("/")


def default_state_path(env: dict | None = None) -> Path:
    env = os.environ if env is None else env
    override = env.get("CURSOR_SOURCE_ANALYZER_LICENSE_HOME")
    if override:
        return Path(override).expanduser() / "license.json"
    system = platform.system()
    if system == "Darwin":
        root = Path.home() / "Library" / "Application Support"
    elif system == "Windows":
        root = Path(env.get("APPDATA") or Path.home())
    else:
        root = Path(env.get("XDG_CONFIG_HOME") or Path.home() / ".config")
    return root / "cursor-source-analyzer" / "license.json"


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_time(value) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        ts = value / 1000 if value > 10_000_000_000 else value
        try:
            return datetime.fromtimestamp(ts, tz=timezone.utc)
        except (OverflowError, OSError, ValueError):
            return None
    text = str(value).strip()
    if not text:
        return None
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).astimezone(timezone.utc) \
            if ("+" in text or text.endswith("Z")) else \
            datetime.fromisoformat(text).replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _iso(dt: datetime | None) -> str | None:
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z") if dt else None


def _lease_fields(lease) -> dict:
    """把 lease（对象 / JSON 字符串 / JWT）归一成普通 dict。"""
    if isinstance(lease, dict):
        return lease
    if isinstance(lease, str) and lease.strip():
        text = lease.strip()
        try:
            parsed = json.loads(text)
            if isinstance(parsed, dict):
                return parsed
        except ValueError:
            pass
        parts = text.split(".")
        if len(parts) == 3:  # JWT：只读 exp 等声明做本地到期判断，不验签
            try:
                payload = parts[1] + "=" * (-len(parts[1]) % 4)
                parsed = json.loads(base64.urlsafe_b64decode(payload))
                if isinstance(parsed, dict):
                    return parsed
            except Exception:
                pass
    return {}


def _first(fields: dict, *keys):
    for key in keys:
        if fields.get(key) not in (None, ""):
            return fields[key]
    return None


class LicenseClient:
    def __init__(self, state_path: Path | None = None, env: dict | None = None,
                 transport=None, clock=None):
        self.env = os.environ if env is None else env
        self.state_path = Path(state_path) if state_path else default_state_path(self.env)
        self.transport = transport or self._http_post
        self.clock = clock or _now
        self.official = is_official_build(self.env)
        self.state = self._load()
        self._ensured_at: datetime | None = None

    # ---------- 本地状态 ----------
    def _load(self) -> dict:
        try:
            data = json.loads(self.state_path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            return {}

    def _save(self) -> None:
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=str(self.state_path.parent), prefix=".license-")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(self.state, fh, ensure_ascii=False, indent=2)
            os.chmod(tmp, 0o600)
            os.replace(tmp, self.state_path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise

    @property
    def device_id(self) -> str:
        # 服务端要求 deviceId 为 64 位小写 hex
        if not re.fullmatch(r"[a-f0-9]{64}", str(self.state.get("deviceId") or "")):
            self.state["deviceId"] = secrets.token_hex(32)
            for key in ("lease", "leaseKind", "leaseExpiresAt", "deviceToken", "lockedReason"):
                self.state.pop(key, None)
            self.state.setdefault("deviceName", socket.gethostname() or platform.node() or "未知设备")
            self._save()
        return self.state["deviceId"]

    @property
    def device_name(self) -> str:
        return (self.state.get("deviceName") or socket.gethostname() or "未知设备")[:100]

    # ---------- 服务调用 ----------
    def _http_post(self, url: str, body: dict) -> dict:
        request = urllib.request.Request(
            url,
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json",
                     "User-Agent": f"{PRODUCT_ID}-license-client"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=8) as response:
                raw = response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as exc:
            raw = exc.read().decode("utf-8", "replace") if exc.fp else ""
            raise LicenseError(self._server_message(raw, exc.code), status=exc.code) from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            raise LicenseError("无法连接授权服务器，请检查网络后重试。") from exc
        try:
            data = json.loads(raw) if raw.strip() else {}
        except ValueError as exc:
            raise LicenseError("授权服务器返回了无法解析的数据，请稍后重试。") from exc
        return data if isinstance(data, dict) else {}

    @staticmethod
    def _server_message(raw: str, status: int) -> str:
        detail = ""
        try:
            data = json.loads(raw)
            if isinstance(data, dict):
                detail = str(_first(data, "message", "error", "detail") or "")
                if isinstance(data.get("error"), dict):
                    detail = str(_first(data["error"], "message", "detail") or detail)
        except ValueError:
            pass
        hints = {
            400: "请求不被授权服务器接受，请核对激活码后重试。",
            401: "激活码无效或已失效，请核对后重试。",
            403: "授权已被拒绝（可能已到期、被撤销或试用已结束）。",
            404: "授权服务器未找到该产品或设备记录。",
            409: f"激活设备已达上限（最多 {MAX_DEVICES} 台），请先在旧设备上解绑再激活。",
            429: "请求太频繁，请稍后再试。",
        }
        if detail and any("\u4e00" <= ch <= "\u9fff" for ch in detail):
            return detail  # 服务端已返回中文提示，直接用
        base = hints.get(status, f"授权服务器返回错误（HTTP {status}），请稍后重试。")
        return f"{base}（服务器提示：{detail}）" if detail else base

    def _call(self, action: str, extra: dict | None = None) -> dict:
        body = {"productId": PRODUCT_ID, "deviceId": self.device_id}
        if action in ("trial", "activate"):  # refresh/deactivate 只带 deviceToken
            body["deviceName"] = self.device_name
        body.update(extra or {})
        data = self.transport(f"{base_url(self.env)}/{action}", body)
        if isinstance(data.get("data"), dict):  # 容忍 {data: {...}} 包装
            merged = dict(data["data"])
            merged.setdefault("deviceToken", data.get("deviceToken"))
            data = merged
        return data

    def _store_lease(self, data: dict, kind_hint: str) -> None:
        lease = data.get("lease") if "lease" in data else data
        fields = _lease_fields(lease)
        now = self.clock()
        expires = _parse_time(_first(fields, "expiresAt", "expires_at", "expiry",
                                     "validUntil", "valid_until", "exp"))
        kind = str(_first(fields, "type", "kind", "plan", "status") or kind_hint).lower()
        if expires is None:
            # lease 不带可读到期时间时，按服务端 7 天离线期计，到期再 refresh
            expires = now + timedelta(days=OFFLINE_LEASE_DAYS)
        entitlement = _parse_time(_first(fields, "entitlementExpiresAt"))
        self.state.update({
            "lease": lease,
            "leaseKind": "trial" if "trial" in kind else "activated",
            "leaseExpiresAt": _iso(expires),
            "entitlementExpiresAt": _iso(entitlement),
            "lastVerifiedAt": _iso(now),
            "lockedReason": None,
        })
        token = data.get("deviceToken") or _first(fields, "deviceToken")
        if token:
            self.state["deviceToken"] = token
        self._save()

    # ---------- 状态判定 ----------
    def status(self) -> dict:
        """纯本地判定，不发网络请求；不泄露 deviceToken。"""
        if not self.official:
            return {"officialBuild": False, "allowed": True, "mode": "source",
                    "message": "MIT 源码自行构建，不受试用/激活限制。"}
        now = self.clock()
        expires = _parse_time(self.state.get("leaseExpiresAt"))
        kind = self.state.get("leaseKind")
        base = {"officialBuild": True, "productId": PRODUCT_ID,
                "activationCommand": ACTIVATION_COMMAND, "maxDevices": MAX_DEVICES,
                "expiresAt": _iso(expires)}
        if self.state.get("lockedReason"):
            return {**base, "allowed": False, "mode": "locked",
                    "message": self.state["lockedReason"]}
        if expires and now < expires:
            days = max(0, (expires - now).days)
            if kind == "trial":
                message = f"试用中，至 {_iso(expires)}（约剩 {days} 天）。"
            else:
                entitlement = self.state.get("entitlementExpiresAt")
                suffix = f"权益至 {entitlement}" if entitlement else "权益为永久"
                message = (f"已激活（{suffix}），离线授权至 {_iso(expires)}，"
                           "到期联网自动刷新。")
            return {**base, "allowed": True, "mode": kind or "activated",
                    "message": message}
        if not expires and self.state.get("localTrialStartedAt"):
            started = _parse_time(self.state["localTrialStartedAt"])
            if started and now < started + timedelta(days=TRIAL_DAYS):
                return {**base, "allowed": True, "mode": "trial",
                        "expiresAt": _iso(started + timedelta(days=TRIAL_DAYS)),
                        "message": "离线试用中，联网后将与授权服务器同步 7 天试用。"}
        return {**base, "allowed": False, "mode": "locked",
                "message": "试用已结束或授权已到期，功能已锁定；配置已保留，"
                           f"请运行激活命令：{ACTIVATION_COMMAND}"}

    def ensure(self, force: bool = False) -> dict:
        """官方包启动/请求前调用：无 lease 时领 7 天试用，到期尝试 refresh。

        网络失败不误锁：试用走本地 7 天兜底，正式授权在 lease 离线期内继续可用；
        服务器明确拒绝（4xx）才锁定。结果节流缓存，避免每请求打服务器。
        """
        if not self.official:
            return self.status()
        now = self.clock()
        if not force and self._ensured_at and now - self._ensured_at < timedelta(minutes=10):
            return self.status()
        self._ensured_at = now
        current = self.status()
        expires = _parse_time(self.state.get("leaseExpiresAt"))
        needs_trial = not expires and not self.state.get("deviceToken")
        needs_refresh = bool(self.state.get("deviceToken")) and (
            not expires or expires - now < timedelta(days=1))
        try:
            if needs_trial and not self.state.get("lockedReason"):
                self._store_lease(self._call("trial"), "trial")
                self.state.pop("localTrialStartedAt", None)
                self._save()
            elif needs_refresh:
                self._store_lease(
                    self._call("refresh", {"deviceToken": self.state["deviceToken"]}),
                    self.state.get("leaseKind") or "activated")
        except LicenseError as exc:
            if exc.is_server_rejection:
                self.state["lockedReason"] = (
                    f"{exc} 功能已锁定；配置已保留，请运行激活命令：{ACTIVATION_COMMAND}")
                self._save()
            elif needs_trial and not self.state.get("localTrialStartedAt"):
                self.state["localTrialStartedAt"] = _iso(now)
                self._save()
            # 其余网络失败：lease 未到期则继续可用（离线期），已到期则锁定
        return self.status()

    # ---------- CLI 动作 ----------
    def activate(self, code: str) -> dict:
        code = (code or "").strip()
        if not code:
            raise LicenseError("请提供激活码，例如：" + ACTIVATION_COMMAND)
        data = self._call("activate", {"code": code})
        self.state.pop("localTrialStartedAt", None)
        self._store_lease(data, "activated")
        return self.status()

    def refresh(self) -> dict:
        token = self.state.get("deviceToken")
        if not token:
            raise LicenseError("本机尚无授权记录，请先试用或激活：" + ACTIVATION_COMMAND)
        self._store_lease(self._call("refresh", {"deviceToken": token}),
                          self.state.get("leaseKind") or "activated")
        return self.status()

    def deactivate(self, force_local: bool = False) -> dict:
        token = self.state.get("deviceToken")
        if token and not force_local:
            self._call("deactivate", {"deviceToken": token})
        # 解绑只清授权，保留 deviceId/配置，方便重新激活
        for key in ("lease", "leaseKind", "leaseExpiresAt", "deviceToken",
                    "lockedReason", "localTrialStartedAt", "lastVerifiedAt"):
            self.state.pop(key, None)
        self._save()
        return self.status()


def _print_status(status: dict) -> None:
    print(status["message"])
    if status.get("officialBuild"):
        print(f"状态：{status['mode']}；最多可激活 {MAX_DEVICES} 台设备，可随时解绑换机。")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="license_client.py",
        description="Cursor Source Analyzer 官方包试用/激活（MIT 自行构建不受限制）")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("status", help="查看试用/激活状态")
    sub.add_parser("trial", help="领取/同步 7 天试用")
    act = sub.add_parser("activate", help="用激活码激活本机")
    act.add_argument("code", help="购买官方包后获得的激活码")
    sub.add_parser("refresh", help="联网刷新授权")
    deact = sub.add_parser("deactivate", help="解绑本机（释放一个设备名额）")
    deact.add_argument("--force-local", action="store_true",
                       help="仅清本地记录（服务器名额可能未释放，慎用）")
    args = parser.parse_args(argv)

    client = LicenseClient()
    if not client.official and args.command in ("trial", "activate", "refresh", "deactivate"):
        print("当前是 MIT 源码自行构建，不受试用/激活限制，无需激活。")
        print("如需官方包授权，请在官方包目录中运行本命令。")
        return 0
    try:
        if args.command == "status":
            _print_status(client.ensure())
        elif args.command == "trial":
            _print_status(client.ensure(force=True))
        elif args.command == "activate":
            _print_status(client.activate(args.code))
            print("激活成功，重启服务后即可使用全部功能。")
        elif args.command == "refresh":
            _print_status(client.refresh())
        elif args.command == "deactivate":
            client.deactivate(force_local=args.force_local)
            print("已解绑本机，本地配置已保留；重新激活请运行：" + ACTIVATION_COMMAND)
    except LicenseError as exc:
        print(f"失败：{exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
