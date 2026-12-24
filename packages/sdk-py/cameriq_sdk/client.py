from typing import Any
import httpx


class CameriqClient:
    """Official Python SDK for Cameriq AI Control Plane."""

    def __init__(self, base_url: str, token: str, timeout: float = 10.0) -> None:
        self.base_url = base_url.rstrip("/")
        self._headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        }
        self._timeout = timeout

    def list_cameras(self) -> list[dict[str, Any]]:
        with httpx.Client(timeout=self._timeout) as client:
            res = client.get(f"{self.base_url}/cameras", headers=self._headers)
            res.raise_for_status()
            return res.json()

    def list_events(self, severity: str | None = None, status: str | None = None) -> list[dict[str, Any]]:
        params = {k: v for k, v in {"severity": severity, "status": status}.items() if v}
        with httpx.Client(timeout=self._timeout) as client:
            res = client.get(f"{self.base_url}/events", headers=self._headers, params=params)
            res.raise_for_status()
            return res.json()

    def ask_assistant(self, message: str) -> dict[str, Any]:
        with httpx.Client(timeout=self._timeout) as client:
            res = client.post(
                f"{self.base_url}/assistant/chat",
                headers=self._headers,
                json={"message": message},
            )
            res.raise_for_status()
            return res.json()
