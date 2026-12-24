import asyncio
from datetime import datetime, timezone
import logging
import os
from pathlib import Path
import time
import httpx
import numpy as np
from app.camera_doctor.analyzer import CameraDoctorAnalyzer
from app.config import settings

logger = logging.getLogger("cameriq.stream_monitor")

SNAPSHOT_DIR = Path("snapshots")
SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)


def classify_severity(confidence: float, shadow_mode: bool = False) -> str | None:
    """
    3-Zone Confidence Tiering:
      shadow_mode=True -> always LOW (silent logging during 7-day pilot validation, no siren)
      >= 0.80 -> CRITICAL (large confirmed fire; siren + voice)
      0.65..0.79 -> HIGH (small confirmed flickering flame with halo; siren + voice)
      0.55..0.64 -> MEDIUM (silent review queue only; no siren)
      < 0.55 -> None (dropped)
    """
    if confidence < 0.55:
        return None
    if shadow_mode:
        return "LOW"
    if confidence >= 0.80:
        return "CRITICAL"
    if confidence >= 0.65:
        return "HIGH"
    return "MEDIUM"


def detect_fire_in_rgb(
    frame: np.ndarray, confidence_threshold: float
) -> tuple[bool, float, dict[str, float] | None]:
    """
    Deterministic RGB flame chromaticity + outer orange-red halo detector.
    Rejects uniform white/yellow flashlights lacking an orange-red outer flame halo.
    Returns (detected, confidence, normalized_bbox). Never fabricates detections on normal scenes.
    """
    if frame.size == 0:
        return False, 0.0, None

    h, w = frame.shape[:2]
    r = frame[:, :, 0].astype(np.int16)
    g = frame[:, :, 1].astype(np.int16)
    b = frame[:, :, 2].astype(np.int16)

    flame_mask = (r > 200) & (g > 75) & (b < 150) & (r > g + 15) & (g > b + 15)
    halo_mask = (r > 190) & (g >= 50) & (g <= 155) & (b < 95) & (r > g + 35)

    flame_ratio = float(flame_mask.mean())
    halo_ratio = float(halo_mask.mean())

    # Require at least 0.12% flame pixels AND an orange-red outer halo
    if flame_ratio < 0.0012 or halo_ratio < 0.0004:
        return False, 0.0, None

    ys, xs = np.where(flame_mask)
    bbox = {
        "x1": round(float(xs.min()) / w, 4),
        "y1": round(float(ys.min()) / h, 4),
        "x2": round(float(xs.max() + 1) / w, 4),
        "y2": round(float(ys.max() + 1) / h, 4),
    }

    confidence = min(0.99, round(0.65 + flame_ratio * 25.0, 3))
    if confidence < confidence_threshold:
        return False, confidence, None
    return True, confidence, bbox


def is_flickering_flame(
    prev_frame: np.ndarray | None,
    curr_frame: np.ndarray,
    bbox: dict[str, float],
    min_flicker_diff: float = 3.5,
) -> bool:
    """
    Rejects static warm bulbs / street lights by requiring temporal pixel variation
    inside the candidate bounding box between consecutive frames.
    """
    if prev_frame is None or prev_frame.shape != curr_frame.shape:
        return False

    h, w = curr_frame.shape[:2]
    x1 = max(0, int(bbox["x1"] * w))
    y1 = max(0, int(bbox["y1"] * h))
    x2 = min(w, max(x1 + 1, int(bbox["x2"] * w)))
    y2 = min(h, max(y1 + 1, int(bbox["y2"] * h)))

    roi_prev = prev_frame[y1:y2, x1:x2].astype(np.float32)
    roi_curr = curr_frame[y1:y2, x1:x2].astype(np.float32)
    mean_abs_diff = float(np.abs(roi_curr - roi_prev).mean())
    return mean_abs_diff >= min_flicker_diff


async def grab_rgb_frame(rtsp_url: str, width: int = 320, height: int = 180) -> np.ndarray | None:
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-rtsp_transport",
        "tcp",
        "-analyzeduration",
        "500000",
        "-probesize",
        "500000",
        "-i",
        rtsp_url,
        "-frames:v",
        "1",
        "-vf",
        f"scale={width}:{height}",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "pipe:1",
    ]
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, _ = await asyncio.wait_for(proc.communicate(), timeout=10.0)
        expected_bytes = width * height * 3
        if proc.returncode != 0 or len(stdout) != expected_bytes:
            return None
        return np.frombuffer(stdout, dtype=np.uint8).reshape((height, width, 3))
    except Exception:
        return None


def annotate_snapshot_file(raw_path: Path, annotated_path: Path, detections: list[dict]) -> str:
    try:
        import cv2
        img = cv2.imread(str(raw_path))
        if img is None:
            return str(raw_path)
        h, w = img.shape[:2]
        for idx, det in enumerate(detections, start=1):
            bbox = det.get("bbox")
            if not bbox:
                continue
            x1 = max(0, int(bbox["x1"] * w))
            y1 = max(0, int(bbox["y1"] * h))
            x2 = min(w - 1, int(bbox["x2"] * w))
            y2 = min(h - 1, int(bbox["y2"] * h))
            color = (59, 68, 239) if "fire" in str(det.get("label", "")).lower() else (24, 185, 245)
            cv2.rectangle(img, (x1, y1), (x2, y2), color, 2)
            label_text = f"#{idx} {det.get('label', 'object')} {det.get('confidence', 0):.2f}"
            (tw, th), _ = cv2.getTextSize(label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
            cv2.rectangle(img, (x1, max(0, y1 - th - 8)), (x1 + tw + 10, y1), color, -1)
            cv2.putText(img, label_text, (x1 + 5, max(12, y1 - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        cv2.imwrite(str(annotated_path), img)
        return str(annotated_path) if annotated_path.exists() else str(raw_path)
    except Exception:
        return str(raw_path)


async def capture_jpeg_snapshot(
    rtsp_url: str,
    camera_id: str,
    detections: list[dict] | None = None,
) -> tuple[str | None, str | None]:
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    raw_path = SNAPSHOT_DIR / f"{camera_id}_{ts}.jpg"
    annotated_path = SNAPSHOT_DIR / f"{camera_id}_{ts}_annotated.jpg"
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-rtsp_transport",
        "tcp",
        "-analyzeduration",
        "500000",
        "-probesize",
        "500000",
        "-i",
        rtsp_url,
        "-frames:v",
        "1",
        "-q:v",
        "2",
        str(raw_path),
    ]
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL,
        )
        await asyncio.wait_for(proc.communicate(), timeout=10.0)
        if not raw_path.exists():
            return None, None
        ann = annotate_snapshot_file(raw_path, annotated_path, detections or [])
        return str(raw_path), ann
    except Exception:
        return None, None


class StreamMonitorWorker:
    """
    Production-grade RTSP monitor with:
    1. Temporal flicker check (rejects static warm night bulbs)
    2. Multi-frame confirmation (requires 2+ consecutive flickering hits)
    3. 60-second periodic snapshot & alert interval while fire remains active
    """

    def __init__(self, alert_interval_sec: float = 60.0, required_hits: int = 3) -> None:
        self.alert_interval_sec = alert_interval_sec
        self.required_hits = required_hits
        self._last_alert_at: dict[tuple[str, str], float] = {}
        self._prev_frame: dict[str, np.ndarray] = {}
        self._consecutive_hits: dict[tuple[str, str], int] = {}
        self._running = False

    def evaluate_frame_with_temporal_gate(
        self,
        camera_id: str,
        frame: np.ndarray,
        confidence_threshold: float,
    ) -> tuple[bool, float, dict[str, float] | None]:
        detected, confidence, bbox = detect_fire_in_rgb(frame, confidence_threshold)
        prev = self._prev_frame.get(camera_id)
        self._prev_frame[camera_id] = frame

        key = (camera_id, "fire-detector-v1")
        if not detected or bbox is None:
            self._consecutive_hits[key] = 0
            return False, 0.0, None

        if not is_flickering_flame(prev, frame, bbox):
            # Static light source (e.g. warm night bulb) -> reset hits
            self._consecutive_hits[key] = 0
            return False, confidence, None

        hits = self._consecutive_hits.get(key, 0) + 1
        self._consecutive_hits[key] = hits
        if hits < self.required_hits:
            return False, confidence, None

        return True, confidence, bbox

    async def run_forever(self) -> None:
        self._running = True
        worker_key = os.getenv("SUPER_ADMIN_SECRET", "cameriq_super_admin_dev_key")
        headers = {"x-super-admin-key": worker_key}

        async with httpx.AsyncClient(timeout=5.0) as client:
            while self._running:
                try:
                    resp = await client.get(f"{settings.api_base_url}/ai-models/active-streams", headers=headers)
                    if resp.status_code == 200:
                        streams = resp.json()
                        for cam in streams:
                            await self._process_camera(client, headers, cam)
                except Exception as exc:
                    logger.debug("Stream monitor poll error: %s", exc)

                any_candidate = any(v > 0 for v in self._consecutive_hits.values())
                await asyncio.sleep(0.35 if any_candidate else 1.5)

    def stop(self) -> None:
        self._running = False

    async def _process_camera(self, client: httpx.AsyncClient, headers: dict[str, str], cam: dict) -> None:
        camera_id: str = cam["cameraId"]
        organization_id: str = cam["organizationId"]
        rtsp_url: str = cam["rtspUrl"]
        configs: list[dict] = cam.get("configs", [])

        fire_cfg = next((c for c in configs if c.get("modelSlug") == "fire-detector-v1"), None)
        if not fire_cfg:
            return

        frame = await grab_rgb_frame(rtsp_url)
        if frame is None:
            return

        doctor_report = CameraDoctorAnalyzer().analyze(camera_id, frame)
        if doctor_report.obstruction_detected:
            logger.info("Skipping AI on obstructed/blank camera %s", camera_id)
            return

        confirmed, confidence, bbox = self.evaluate_frame_with_temporal_gate(
            camera_id, frame, float(fire_cfg.get("confidenceThreshold", 0.45))
        )
        if not confirmed:
            return

        severity = classify_severity(confidence, shadow_mode=settings.shadow_mode)
        if severity is None:
            return

        now = time.monotonic()
        key = (camera_id, "fire-detector-v1")
        last_ts = self._last_alert_at.get(key)
        if last_ts is not None and (now - last_ts) < self.alert_interval_sec:
            return

        self._last_alert_at[key] = now
        detections = (
            [
                {
                    "label": "fire",
                    "modelSlug": "fire-detector-v1",
                    "confidence": confidence,
                    "bbox": bbox,
                }
            ]
            if bbox
            else []
        )
        raw_snap, annotated_snap = await capture_jpeg_snapshot(rtsp_url, camera_id, detections)

        payload = {
            "organizationId": organization_id,
            "cameraId": camera_id,
            "modelId": fire_cfg["modelId"],
            "eventType": "fire_detected",
            "severity": severity,
            "confidence": confidence,
            "occurredAt": datetime.now(timezone.utc).isoformat(),
            "metadata": {
                "source": "rtsp_stream_monitor",
                "intervalSec": self.alert_interval_sec,
                "temporalConfirmed": True,
                "detections": detections,
            },
            **(
                {"snapshotKeyRaw": raw_snap, "snapshotKeyAnnotated": annotated_snap}
                if raw_snap and annotated_snap
                else {}
            ),
        }

        await client.post(f"{settings.api_base_url}/events/worker-ingest", headers=headers, json=payload)
        logger.warning("FIRE CONFIRMED on camera %s (conf=%.2f, snapshot=%s)", camera_id, confidence, annotated_snap)
