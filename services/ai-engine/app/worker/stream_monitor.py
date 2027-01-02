import asyncio
from datetime import datetime, timezone
import logging
import os
from pathlib import Path
import time
import cv2
import httpx
import numpy as np
from app.camera_doctor.analyzer import CameraDoctorAnalyzer
from app.config import settings

logger = logging.getLogger("cameriq.stream_monitor")

SNAPSHOT_DIR = Path(__file__).resolve().parents[4] / "snapshots"
SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)


def _load_super_admin_secret() -> str:
    env_val = os.getenv("SUPER_ADMIN_SECRET")
    if env_val:
        return env_val
    root_env = Path(__file__).resolve().parents[4] / ".env"
    if root_env.exists():
        for line in root_env.read_text(encoding="utf-8").splitlines():
            if line.startswith("SUPER_ADMIN_SECRET="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return "cameriq_super_admin_dev_key"


def classify_severity(
    confidence: float, shadow_mode: bool = False, area_ratio: float | None = None
) -> str | None:
    """
    3-Zone Confidence Tiering:
      shadow_mode=True -> always LOW (silent logging during pilot validation, no siren)
      >= 0.80 -> CRITICAL (confirmed fire; siren + voice)
      0.65..0.79 -> HIGH (small confirmed flickering flame with halo; siren + voice)
      0.55..0.64 -> MEDIUM (silent review queue only; no siren)
      < 0.55 -> None (dropped)
    """
    if confidence < 0.55:
        return None
    if shadow_mode:
        return "LOW"
    # Small/initial flame (e.g. matchstick/tuli) -> MEDIUM (green/warning overlay, no full siren)
    if area_ratio is not None and area_ratio < 0.015 and confidence < 0.78:
        return "MEDIUM"
    if confidence >= 0.80 or (area_ratio is not None and area_ratio >= 0.04):
        return "CRITICAL"
    if confidence >= 0.65:
        return "HIGH"
    return "MEDIUM"


def _preferred_onnx_providers() -> list[str]:
    try:
        import onnxruntime as ort

        avail = set(ort.get_available_providers())
    except Exception:
        return ["CPUExecutionProvider"]
    preferred = [
        p
        for p in (
            "CUDAExecutionProvider",
            "DmlExecutionProvider",
            "OpenVINOExecutionProvider",
            "CPUExecutionProvider",
        )
        if p in avail
    ]
    return preferred or ["CPUExecutionProvider"]


def _letterbox_rgb(
    frame_rgb: np.ndarray, target_w: int, target_h: int
) -> tuple[np.ndarray, int, int, int, int]:
    """Resize preserving aspect ratio with 114-gray padding so 16:9 CCTV frames are not squashed."""
    h, w = frame_rgb.shape[:2]
    scale = min(target_w / max(1, w), target_h / max(1, h))
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    resized = cv2.resize(frame_rgb, (nw, nh), interpolation=cv2.INTER_LINEAR)
    pad_x = (target_w - nw) // 2
    pad_y = (target_h - nh) // 2
    canvas = np.full((target_h, target_w, 3), 114, dtype=np.uint8)
    canvas[pad_y : pad_y + nh, pad_x : pad_x + nw] = resized
    return canvas, pad_x, pad_y, nw, nh


class YoloOnnxFireDetector:
    """YOLOv8/YOLO11 ONNX Fire & Smoke detector (auto-uses GPU/OpenVINO when available)."""

    def __init__(self, model_path: str) -> None:
        self.session = None
        self.input_name: str | None = None
        self.input_h: int = 640
        self.input_w: int = 640
        self.class_names: dict[int, str] = {0: "fire", 1: "smoke"}
        path = Path(model_path)
        if path.exists():
            try:
                import ast
                import onnxruntime as ort

                self.session = ort.InferenceSession(str(path), providers=_preferred_onnx_providers())
                inp = self.session.get_inputs()[0]
                self.input_name = inp.name
                if len(inp.shape) == 4:
                    if isinstance(inp.shape[2], int) and inp.shape[2] > 0:
                        self.input_h = int(inp.shape[2])
                    if isinstance(inp.shape[3], int) and inp.shape[3] > 0:
                        self.input_w = int(inp.shape[3])
                meta = self.session.get_modelmeta().custom_metadata_map
                if "names" in meta:
                    parsed = ast.literal_eval(meta["names"])
                    if isinstance(parsed, dict):
                        self.class_names = {int(k): str(v) for k, v in parsed.items()}
                logger.info(
                    "Loaded YOLO ONNX model from %s (input=%dx%d, classes=%s)",
                    path,
                    self.input_w,
                    self.input_h,
                    self.class_names,
                )
            except Exception as exc:
                logger.warning("Failed to load ONNX fire model %s: %s", path, exc)

    @property
    def available(self) -> bool:
        return self.session is not None and self.input_name is not None

    def detect_all(
        self,
        frame_rgb: np.ndarray,
        confidence_threshold: float,
        allow_smoke: bool = False,
        allow_fire: bool = True,
        max_boxes: int = 5,
    ) -> list[tuple[float, dict[str, float], str]]:
        if not self.available or frame_rgb.size == 0 or (not allow_fire and not allow_smoke):
            return []

        letterboxed, pad_x, pad_y, nw, nh = _letterbox_rgb(frame_rgb, self.input_w, self.input_h)
        blob = (letterboxed.astype(np.float32) / 255.0).transpose(2, 0, 1)[None, ...]
        outputs = self.session.run(None, {self.input_name: blob})  # type: ignore[union-attr]
        preds = np.squeeze(outputs[0])
        if preds.ndim == 2 and preds.shape[0] < preds.shape[1]:
            preds = preds.T  # (N, 4 + num_classes)

        if preds.ndim != 2 or preds.shape[1] < 5:
            return []

        boxes_xywh = preds[:, :4]
        class_scores = preds[:, 4:]
        scores = class_scores.copy()
        for cid, cname in self.class_names.items():
            cl = cname.lower()
            if cid < scores.shape[1] and cl not in ("fire", "smoke"):
                scores[:, cid] = 0.0
            if not allow_fire and cid < scores.shape[1] and cl == "fire":
                scores[:, cid] = 0.0
            if not allow_smoke and cid < scores.shape[1] and cl == "smoke":
                scores[:, cid] = 0.0

        best_classes = scores.argmax(axis=1)
        best_scores = scores.max(axis=1)
        thresh = max(0.48 if allow_smoke and not allow_fire else 0.55, confidence_threshold)

        cand_indices = np.where(best_scores >= thresh)[0]
        if len(cand_indices) == 0:
            return []

        order = cand_indices[np.argsort(-best_scores[cand_indices])]
        kept: list[tuple[float, dict[str, float], str]] = []
        for idx in order[:80]:
            conf = float(best_scores[idx])
            cls_id = int(best_classes[idx])
            label = self.class_names.get(cls_id, "fire").lower()
            if label not in ("fire", "smoke"):
                continue
            if label == "smoke" and conf < max(0.48, confidence_threshold):
                continue
            if label == "fire" and conf < max(0.55, confidence_threshold):
                continue

            cx, cy, bw, bh = boxes_xywh[idx]
            x1 = max(0.0, min(1.0, float(((cx - bw / 2.0) - pad_x) / nw)))
            y1 = max(0.0, min(1.0, float(((cy - bh / 2.0) - pad_y) / nh)))
            x2 = max(0.0, min(1.0, float(((cx + bw / 2.0) - pad_x) / nw)))
            y2 = max(0.0, min(1.0, float(((cy + bh / 2.0) - pad_y) / nh)))
            if x2 <= x1 or y2 <= y1:
                continue

            bbox = {
                "x1": round(x1, 4),
                "y1": round(y1, 4),
                "x2": round(x2, 4),
                "y2": round(y2, 4),
            }
            if any(_bbox_iou(bbox, kb) >= 0.40 for _, kb, _ in kept):
                continue
            kept.append((round(min(0.99, conf), 3), bbox, label))
            if len(kept) >= max_boxes:
                break
        return kept

    def detect(
        self,
        frame_rgb: np.ndarray,
        confidence_threshold: float,
        allow_smoke: bool = False,
        allow_fire: bool = True,
    ) -> tuple[bool, float, dict[str, float] | None, str]:
        hits = self.detect_all(
            frame_rgb, confidence_threshold, allow_smoke=allow_smoke, allow_fire=allow_fire, max_boxes=1
        )
        if not hits:
            return False, 0.0, None, "fire"
        conf, bbox, label = hits[0]
        return True, conf, bbox, label


class YoloOnnxCocoDetector:
    """YOLOv8n COCO ONNX detector for Person (class 0) and Vehicle (classes 2,3,5,7)."""

    COCO_LABELS = {0: "person", 2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}

    def __init__(
        self,
        model_path: str,
        labels: dict[int, str] | None = None,
        close_up_person_boost: bool = True,
    ) -> None:
        self.session = None
        self.input_name: str | None = None
        self.input_h: int = 640
        self.input_w: int = 640
        self.labels = labels or self.COCO_LABELS
        self.close_up_person_boost = close_up_person_boost
        path = Path(model_path)
        if path.exists():
            try:
                import onnxruntime as ort

                self.session = ort.InferenceSession(str(path), providers=_preferred_onnx_providers())
                inp = self.session.get_inputs()[0]
                self.input_name = inp.name
                if len(inp.shape) == 4:
                    if isinstance(inp.shape[2], int) and inp.shape[2] > 0:
                        self.input_h = int(inp.shape[2])
                    if isinstance(inp.shape[3], int) and inp.shape[3] > 0:
                        self.input_w = int(inp.shape[3])
                logger.info(
                    "Loaded YOLOv8n COCO ONNX model from %s (input=%dx%d)",
                    path,
                    self.input_w,
                    self.input_h,
                )
            except Exception as exc:
                logger.warning("Failed to load COCO ONNX model %s: %s", path, exc)

    @property
    def available(self) -> bool:
        return self.session is not None and self.input_name is not None

    def detect_classes(
        self,
        frame_rgb: np.ndarray,
        target_class_ids: set[int],
        confidence_threshold: float = 0.45,
        max_boxes: int = 30,
    ) -> list[dict]:
        if not self.available or frame_rgb.size == 0 or not target_class_ids:
            return []

        letterboxed, pad_x, pad_y, nw, nh = _letterbox_rgb(frame_rgb, self.input_w, self.input_h)
        blob = (letterboxed.astype(np.float32) / 255.0).transpose(2, 0, 1)[None, ...]
        outputs = self.session.run(None, {self.input_name: blob})  # type: ignore[union-attr]
        preds = np.squeeze(outputs[0])
        if preds.ndim == 2 and preds.shape[0] < preds.shape[1]:
            preds = preds.T  # (8400, 84)

        if preds.ndim != 2 or preds.shape[1] < 5:
            return []

        boxes_xywh = preds[:, :4]
        class_scores = preds[:, 4:]
        best_classes = class_scores.argmax(axis=1)
        best_scores = class_scores.max(axis=1)

        # Detect full and half-visible/edge persons (>=0.36); tracker filters single-frame foliage <0.45
        thresh = (
            0.36
            if (self.close_up_person_boost and 0 in target_class_ids)
            else max(0.40, confidence_threshold)
        )
        cls_mask = np.isin(best_classes, list(target_class_ids)) & (best_scores >= thresh)
        indices = np.where(cls_mask)[0]

        results: list[dict] = []
        if len(indices) > 0:
            nms_boxes: list[list[int]] = []
            nms_scores: list[float] = []
            nms_meta: list[tuple[int, float, dict[str, float]]] = []
            for idx in indices:
                cx, cy, bw, bh = boxes_xywh[idx]
                x1 = max(0.0, min(1.0, float(((cx - bw / 2.0) - pad_x) / nw)))
                y1 = max(0.0, min(1.0, float(((cy - bh / 2.0) - pad_y) / nh)))
                x2 = max(0.0, min(1.0, float(((cx + bw / 2.0) - pad_x) / nw)))
                y2 = max(0.0, min(1.0, float(((cy + bh / 2.0) - pad_y) / nh)))
                if x2 <= x1 or y2 <= y1:
                    continue
                score = float(best_scores[idx])
                cls_id = int(best_classes[idx])
                nms_boxes.append([int(x1 * 1000), int(y1 * 1000), int((x2 - x1) * 1000), int((y2 - y1) * 1000)])
                nms_scores.append(score)
                nms_meta.append((
                    cls_id,
                    round(min(0.99, score), 3),
                    {"x1": round(x1, 4), "y1": round(y1, 4), "x2": round(x2, 4), "y2": round(y2, 4)},
                ))

            if nms_boxes:
                keep = cv2.dnn.NMSBoxes(nms_boxes, nms_scores, thresh, 0.45)
                if len(keep) > 0:
                    for k in np.array(keep).flatten()[:max_boxes]:
                        cls_id, conf, bbox = nms_meta[int(k)]
                        results.append(
                            {
                                "label": self.labels.get(cls_id, "object"),
                                "confidence": conf,
                                "bbox": bbox,
                            }
                        )

        # Suppress false person boxes (e.g. dogs, scooty backrests) that overlap competing COCO classes
        if self.close_up_person_boost and 0 in target_class_ids and any(r["label"] == "person" for r in results):
            competing_ids = {1, 2, 3, 5, 7, 15, 16, 17, 18, 19, 56, 57}
            comp_mask = np.isin(best_classes, list(competing_ids)) & (best_scores >= 0.35)
            comp_indices = np.where(comp_mask)[0]
            if len(comp_indices) > 0:
                comp_boxes: list[tuple[int, float, dict[str, float]]] = []
                for cidx in comp_indices[:80]:
                    ccx, ccy, cbw, cbh = boxes_xywh[cidx]
                    cx1 = max(0.0, min(1.0, float(((ccx - cbw / 2.0) - pad_x) / nw)))
                    cy1 = max(0.0, min(1.0, float(((ccy - cbh / 2.0) - pad_y) / nh)))
                    cx2 = max(0.0, min(1.0, float(((ccx + cbw / 2.0) - pad_x) / nw)))
                    cy2 = max(0.0, min(1.0, float(((ccy + cbh / 2.0) - pad_y) / nh)))
                    if cx2 > cx1 and cy2 > cy1:
                        comp_boxes.append((
                            int(best_classes[cidx]),
                            float(best_scores[cidx]),
                            {"x1": cx1, "y1": cy1, "x2": cx2, "y2": cy2},
                        ))

                filtered_results: list[dict] = []
                for r in results:
                    if r["label"] != "person":
                        filtered_results.append(r)
                        continue
                    pb = r["bbox"]
                    pconf = float(r["confidence"])
                    is_competing_fp = any(
                        (
                            _bbox_iou(pb, cb) >= 0.35
                            or _box_overlap_ratio(pb, cb) >= 0.50
                        )
                        and (cconf >= pconf * 0.75 or (ccls in (1, 3, 15, 16, 56, 57) and pconf < 0.86))
                        for ccls, cconf, cb in comp_boxes
                    )
                    if not is_competing_fp:
                        filtered_results.append(r)
                results = filtered_results

        return results


def detect_fire_in_rgb(
    frame: np.ndarray, confidence_threshold: float
) -> tuple[bool, float, dict[str, float] | None]:
    """
    Flame chromaticity + outer orange-red halo detector tuned to catch small
    burning paper/matchstick flames while rejecting uniform white/yellow flashlights.
    """
    if frame.size == 0:
        return False, 0.0, None

    h, w = frame.shape[:2]
    r = frame[:, :, 0].astype(np.int16)
    g = frame[:, :, 1].astype(np.int16)
    b = frame[:, :, 2].astype(np.int16)

    # Require genuine luminous yellow-white fire core (rejects red jackets/warm cloth)
    flame_mask = (r > 235) & (g > 150) & (b < 135) & (r > g + 15) & (r - b > 80)
    halo_mask = (r > 190) & (g >= 50) & (g <= 165) & (b < 95) & (r > g + 35)

    flame_ratio = float(flame_mask.mean())
    halo_ratio = float(halo_mask.mean())

    # Sensitive enough for matchstick/burning paper while rejecting large red jackets with tiny glare
    if flame_ratio < 0.00012 or halo_ratio < 0.00006 or halo_ratio > (flame_ratio * 10.0):
        return False, 0.0, None

    ys, xs = np.where(flame_mask | halo_mask)
    bbox = {
        "x1": round(float(xs.min()) / w, 4),
        "y1": round(float(ys.min()) / h, 4),
        "x2": round(float(xs.max() + 1) / w, 4),
        "y2": round(float(ys.max() + 1) / h, 4),
    }

    confidence = min(0.99, round(0.66 + flame_ratio * 30.0, 3))
    if confidence < confidence_threshold:
        return False, confidence, None
    return True, confidence, bbox


def has_luminous_fire_core(
    frame_rgb: np.ndarray,
    bbox: dict[str, float],
) -> bool:
    """
    Post-YOLO physics gate: verifies that a candidate fire bounding box actually
    contains a bright luminous flame core (rejecting matte red jackets, orange
    shirt prints, and warm curtains that YOLO may misclassify).
    """
    if frame_rgb.size == 0:
        return False
    h, w = frame_rgb.shape[:2]
    x1 = max(0, int(bbox["x1"] * w))
    y1 = max(0, int(bbox["y1"] * h))
    x2 = min(w, max(x1 + 2, int(bbox["x2"] * w)))
    y2 = min(h, max(y1 + 2, int(bbox["y2"] * h)))
    roi = frame_rgb[y1:y2, x1:x2]
    if roi.size == 0:
        return False

    r = roi[:, :, 0].astype(np.int16)
    g = roi[:, :, 1].astype(np.int16)
    b = roi[:, :, 2].astype(np.int16)

    # IR / B&W night-vision mode: R, G, B are nearly identical; verify bright non-uniform flame core
    is_ir = float(np.abs(r - g).mean()) < 8.0 and float(np.abs(g - b).mean()) < 8.0
    if is_ir:
        ir_core = int(np.count_nonzero(r > 228))
        ir_flat = float(np.count_nonzero(r > 210)) / float(max(1, roi.shape[0] * roi.shape[1]))
        return ir_core >= 4 and float(np.percentile(r, 98)) >= 235.0 and ir_flat <= 0.70

    # White-hot / orange-yellow flame cores; compressed/AGC CCTV flames retain R>212, G>140, R>=G+15, R-B>=30
    core_mask = ((r > 212) & (g > 140) & (b <= 210) & (r >= g + 15) & (r - b >= 30)) | (
        (r > 240) & (g > 205) & (b > 130) & (b <= 220) & (r - b >= 22)
    )
    halo_mask = (r > 165) & (g >= 35) & (g <= 175) & (b < 145) & (r > g + 22)
    green_mask = (g > r + 8) & (g > b + 8)

    core_pixels = int(np.count_nonzero(core_mask))
    halo_pixels = int(np.count_nonzero(halo_mask))
    green_pixels = int(np.count_nonzero(green_mask))
    glare_pixels = int(np.count_nonzero((b > 185) & ((r - b) < 28)))
    roi_area = float(max(1, roi.shape[0] * roi.shape[1]))
    core_ratio = float(core_pixels) / roi_area
    halo_ratio = float(halo_pixels) / roi_area
    green_ratio = float(green_pixels) / roi_area
    glare_ratio = float(glare_pixels) / roi_area

    if green_ratio > 0.52 or glare_ratio > 0.45:
        return False

    if float(np.percentile(r, 98)) < 212.0:
        return False

    return core_pixels >= 4 and halo_pixels >= 4 and core_ratio >= 0.008 and halo_ratio >= 0.008


def _detect_fire_in_hotspot_crops(
    frame_rgb: np.ndarray,
    yolo: YoloOnnxFireDetector,
    confidence_threshold: float,
    allow_smoke: bool = False,
    allow_fire: bool = True,
) -> tuple[bool, float, dict[str, float] | None, str]:
    """
    Zoom-in ROI pass for distant/small hall fires: scans 4x-downsampled frame in <1ms
    for warm luminous hotspots, crops padded patches around up to 2 spots, and runs YOLO.
    """
    if frame_rgb.size == 0 or not getattr(yolo, "available", False):
        return False, 0.0, None, "fire"

    h, w = frame_rgb.shape[:2]
    if h < 120 or w < 120:
        return False, 0.0, None, "fire"

    small = frame_rgb[::4, ::4]
    sr = small[:, :, 0].astype(np.int16)
    sg = small[:, :, 1].astype(np.int16)
    sb = small[:, :, 2].astype(np.int16)
    hot = (sr > 215) & (sg > 110) & (sr - sb > 65)
    ys, xs = np.where(hot)
    if len(xs) < 2 or len(xs) > (small.shape[0] * small.shape[1] * 0.20):
        return False, 0.0, None, "fire"

    crop_size = max(240, min(max(h, w), int(min(h, w) * 0.42)))
    best: tuple[bool, float, dict[str, float] | None, str] = (False, 0.0, None, "fire")
    centers: list[tuple[int, int]] = [(int(xs[0] * 4), int(ys[0] * 4))]
    if len(xs) > 4:
        far_idx = int(np.argmax((xs - xs[0]) ** 2 + (ys - ys[0]) ** 2))
        fx, fy = int(xs[far_idx] * 4), int(ys[far_idx] * 4)
        if abs(fx - centers[0][0]) > crop_size * 0.5 or abs(fy - centers[0][1]) > crop_size * 0.5:
            centers.append((fx, fy))

    for cx, cy in centers:
        half = crop_size // 2
        x1 = max(0, min(w - crop_size, cx - half))
        y1 = max(0, min(h - crop_size, cy - half))
        x2 = min(w, x1 + crop_size)
        y2 = min(h, y1 + crop_size)
        crop = frame_rgb[y1:y2, x1:x2]
        if crop.size == 0:
            continue
        det, conf, cbox, lbl = yolo.detect(crop, confidence_threshold, allow_smoke=allow_smoke, allow_fire=allow_fire)
        if det and cbox is not None and conf > best[1]:
            cw = float(max(1, x2 - x1))
            ch = float(max(1, y2 - y1))
            mapped = {
                "x1": round(max(0.0, min(1.0, (x1 + cbox["x1"] * cw) / w)), 4),
                "y1": round(max(0.0, min(1.0, (y1 + cbox["y1"] * ch) / h)), 4),
                "x2": round(max(0.0, min(1.0, (x1 + cbox["x2"] * cw) / w)), 4),
                "y2": round(max(0.0, min(1.0, (y1 + cbox["y2"] * ch) / h)), 4),
            }
            best = (True, conf, mapped, lbl)
    return best


def is_flickering_flame(
    prev_frame: np.ndarray | None,
    curr_frame: np.ndarray,
    bbox: dict[str, float],
    min_flicker_diff: float = 2.5,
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


class _CameraGrabber:
    def __init__(self, rtsp_url: str) -> None:
        import threading

        self.rtsp_url = rtsp_url
        self._lock = threading.Lock()
        self._latest_bgr: np.ndarray | None = None
        self._failed = False
        self._stopped = False
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def _run(self) -> None:
        os.environ.setdefault("OPENCV_LOG_LEVEL", "SILENT")
        os.environ.setdefault("OPENCV_FFMPEG_LOGLEVEL", "-8")
        os.environ.setdefault(
            "OPENCV_FFMPEG_CAPTURE_OPTIONS",
            "rtsp_transport;tcp|fflags;nobuffer|flags;low_delay|max_delay;0|reorder_queue_size;0|loglevel;quiet",
        )
        cap = cv2.VideoCapture(self.rtsp_url, cv2.CAP_FFMPEG)
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        if not cap.isOpened():
            cap.release()
            self._failed = True
            return
        try:
            while not self._stopped:
                ok, bgr = cap.read()
                if not ok or bgr is None:
                    self._failed = True
                    break
                with self._lock:
                    self._latest_bgr = bgr
        finally:
            cap.release()

    def get_latest(self) -> tuple[bool, np.ndarray | None]:
        with self._lock:
            return self._failed, self._latest_bgr

    def stop(self) -> None:
        self._stopped = True


class PersistentStreamReader:
    """Maintains a background frame-draining RTSP reader per camera for zero-lag inference."""

    def __init__(self, retry_cooldown_sec: float = 10.0) -> None:
        self._grabbers: dict[str, _CameraGrabber] = {}
        self._retry_after: dict[str, float] = {}
        self._fail_counts: dict[str, int] = {}
        self.retry_cooldown_sec = retry_cooldown_sec

    def in_cooldown(self, camera_id: str) -> bool:
        return time.monotonic() < self._retry_after.get(camera_id, 0.0)

    def read_rgb(self, camera_id: str, rtsp_url: str, width: int = 640, height: int = 360) -> np.ndarray | None:
        if self.in_cooldown(camera_id):
            return None

        grabber = self._grabbers.get(camera_id)
        if grabber is None or grabber.rtsp_url != rtsp_url:
            if grabber is not None:
                grabber.stop()
            grabber = _CameraGrabber(rtsp_url)
            self._grabbers[camera_id] = grabber

        failed, bgr = grabber.get_latest()
        if failed:
            grabber.stop()
            self._grabbers.pop(camera_id, None)
            fails = self._fail_counts.get(camera_id, 0) + 1
            self._fail_counts[camera_id] = fails
            backoff = min(30.0, self.retry_cooldown_sec * min(fails, 3))
            self._retry_after[camera_id] = time.monotonic() + backoff
            if fails == 1:
                logger.info(
                    "Stream offline/unavailable for camera %s (%s); retrying silently in %.0fs",
                    camera_id,
                    rtsp_url,
                    backoff,
                )
            return None

        if bgr is None:
            return None

        self._retry_after.pop(camera_id, None)
        self._fail_counts.pop(camera_id, None)
        resized = cv2.resize(bgr, (width, height), interpolation=cv2.INTER_LINEAR)
        return cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)

    def close_all(self) -> None:
        for grabber in self._grabbers.values():
            grabber.stop()
        self._grabbers.clear()
        self._retry_after.clear()
        self._fail_counts.clear()


async def grab_rgb_frame(rtsp_url: str, width: int = 640, height: int = 360) -> np.ndarray | None:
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
            risk_level = str(det.get("riskLevel", "")).upper()
            severity = str(det.get("severity", "")).upper()
            if risk_level == "LOW_FLAME" or severity in ("LOW", "MEDIUM"):
                color = (94, 197, 34)  # Emerald green (BGR) for small/normal flame
            elif "fire" in str(det.get("label", "")).lower() or severity in ("HIGH", "CRITICAL"):
                color = (68, 68, 239)  # Red (BGR) for danger fire
            else:
                color = (24, 185, 245)  # Amber (BGR) for smoke/other
            cv2.rectangle(img, (x1, y1), (x2, y2), color, 2)
            status_tag = "DANGER" if color == (68, 68, 239) else "SMALL"
            label_text = f"#{idx} {det.get('label', 'object')} {det.get('confidence', 0):.2f} {status_tag}"
            (tw, th), _ = cv2.getTextSize(label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 1)
            cv2.rectangle(img, (x1, max(0, y1 - th - 8)), (x1 + tw + 10, y1), color, -1)
            cv2.putText(
                img,
                label_text,
                (x1 + 5, max(12, y1 - 4)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (255, 255, 255),
                1,
                cv2.LINE_AA,
            )
        cv2.imwrite(str(annotated_path), img)
        return str(annotated_path) if annotated_path.exists() else str(raw_path)
    except Exception:
        return str(raw_path)


def save_rgb_snapshot(
    frame_rgb: np.ndarray,
    camera_id: str,
    detections: list[dict] | None = None,
) -> tuple[str | None, str | None]:
    try:
        ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        raw_path = SNAPSHOT_DIR / f"{camera_id}_{ts}.jpg"
        annotated_path = SNAPSHOT_DIR / f"{camera_id}_{ts}_annotated.jpg"
        bgr = cv2.cvtColor(frame_rgb, cv2.COLOR_RGB2BGR)
        cv2.imwrite(str(raw_path), bgr, [cv2.IMWRITE_JPEG_QUALITY, 90])
        if not raw_path.exists():
            return None, None
        ann = annotate_snapshot_file(raw_path, annotated_path, detections or [])
        return str(raw_path), ann
    except Exception:
        return None, None


def _prune_old_snapshots(max_files: int = 200, max_age_sec: float = 7 * 86400) -> None:
    """Keep disk usage bounded by removing snapshots older than 7 days or beyond max_files."""
    try:
        files = sorted(SNAPSHOT_DIR.glob("*.jpg"), key=lambda p: p.stat().st_mtime, reverse=True)
        cutoff = time.time() - max_age_sec
        for idx, p in enumerate(files):
            if idx >= max_files or p.stat().st_mtime < cutoff:
                p.unlink(missing_ok=True)
    except Exception:
        pass


def _encode_snapshot_base64(snapshot_path: str | None, max_width: int = 768) -> str | None:
    """Read and resize annotated snapshot JPEG to <= ~100KB base64 for cloud event ingestion."""
    if not snapshot_path:
        return None
    try:
        import base64

        img = cv2.imread(snapshot_path)
        if img is None:
            return None
        h, w = img.shape[:2]
        if w > max_width:
            nh = max(1, int(round(h * (max_width / w))))
            img = cv2.resize(img, (max_width, nh), interpolation=cv2.INTER_AREA)
        ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 75])
        if not ok:
            return None
        return base64.b64encode(buf.tobytes()).decode("ascii")
    except Exception:
        return None


def _point_in_polygon(px: float, py: float, points: list[dict]) -> bool:
    inside = False
    n = len(points)
    if n < 3:
        return False
    j = n - 1
    for i in range(n):
        xi, yi = float(points[i].get("x", 0.0)), float(points[i].get("y", 0.0))
        xj, yj = float(points[j].get("x", 0.0)), float(points[j].get("y", 0.0))
        if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / ((yj - yi) or 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def _box_in_exclusion(bbox: dict[str, float], exclusion_zones: list[dict]) -> bool:
    if not exclusion_zones:
        return False
    cx = (bbox["x1"] + bbox["x2"]) * 0.5
    cy = (bbox["y1"] + bbox["y2"]) * 0.5
    for z in exclusion_zones:
        pts = z.get("points") if isinstance(z, dict) else None
        if isinstance(pts, list) and _point_in_polygon(cx, cy, pts):
            return True
    return False


def _is_valid_person_box(bbox: dict[str, float], confidence: float = 1.0) -> bool:
    bw = max(0.0, bbox["x2"] - bbox["x1"])
    bh = max(0.0, bbox["y2"] - bbox["y1"])
    area = bw * bh
    if area < 0.0015 or area > 0.90:
        return False
    aspect = bw / max(1e-5, bh)
    if aspect < 0.12 or aspect > 1.65:
        return False
    # Narrow vertical strips (tree trunks, poles) require high confidence
    if aspect < 0.24 and confidence < 0.72:
        return False
    # High-elevation small/medium boxes (tree canopies, roofs) require high confidence
    if bbox["y2"] < 0.45 and area < 0.04 and confidence < 0.68:
        return False
    return True


def _is_foliage_box(frame_rgb: np.ndarray, bbox: dict[str, float], confidence: float) -> bool:
    """Reject medium-confidence person boxes dominated by green tree foliage."""
    if confidence >= 0.74 or frame_rgb.size == 0:
        return False
    h, w = frame_rgb.shape[:2]
    x1 = max(0, int(bbox["x1"] * w))
    y1 = max(0, int(bbox["y1"] * h))
    x2 = min(w, max(x1 + 2, int(bbox["x2"] * w)))
    y2 = min(h, max(y1 + 2, int(bbox["y2"] * h)))
    roi = frame_rgb[y1:y2, x1:x2]
    if roi.size == 0:
        return False
    r = roi[:, :, 0].astype(np.int16)
    g = roi[:, :, 1].astype(np.int16)
    b = roi[:, :, 2].astype(np.int16)
    green_ratio = float(np.count_nonzero((g > r + 6) & (g > b + 6))) / float(max(1, roi.shape[0] * roi.shape[1]))
    return green_ratio >= 0.45


def _bbox_iou(a: dict[str, float], b: dict[str, float]) -> float:
    ix1 = max(a["x1"], b["x1"])
    iy1 = max(a["y1"], b["y1"])
    ix2 = min(a["x2"], b["x2"])
    iy2 = min(a["y2"], b["y2"])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    if inter <= 0.0:
        return 0.0
    area_a = max(0.0, a["x2"] - a["x1"]) * max(0.0, a["y2"] - a["y1"])
    area_b = max(0.0, b["x2"] - b["x1"]) * max(0.0, b["y2"] - b["y1"])
    return inter / max(1e-6, area_a + area_b - inter)


def _box_overlap_ratio(inner: dict[str, float], outer: dict[str, float]) -> float:
    """Fraction of `inner` box area covered by `outer` box."""
    ix1 = max(inner["x1"], outer["x1"])
    iy1 = max(inner["y1"], outer["y1"])
    ix2 = min(inner["x2"], outer["x2"])
    iy2 = min(inner["y2"], outer["y2"])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    area_inner = max(1e-6, (inner["x2"] - inner["x1"]) * (inner["y2"] - inner["y1"]))
    return inter / area_inner


class _TemporalBoxTracker:
    """IoU + velocity-predicted smoothing with static false-positive suppression."""

    def __init__(self, iou_thresh: float = 0.08, alpha: float = 0.86) -> None:
        self._iou_thresh = iou_thresh
        self._alpha = alpha
        self._tracks: dict[str, list[dict]] = {}

    def update(self, camera_id: str, detections: list[dict], high_conf_pass: float = 0.68) -> list[dict]:
        prev = self._tracks.get(camera_id, [])
        now = time.monotonic()
        prev = [t for t in prev if (now - t["ts"]) < 2.0]
        used: set[int] = set()
        next_tracks: list[dict] = []
        confirmed: list[dict] = []

        for det in detections:
            box = det["bbox"]
            best_idx = -1
            best_iou = 0.0
            for idx, tr in enumerate(prev):
                if idx in used:
                    continue
                iou = _bbox_iou(box, tr["bbox"])
                if iou >= self._iou_thresh and iou > best_iou:
                    best_iou = iou
                    best_idx = idx

            cx = (box["x1"] + box["x2"]) * 0.5
            cy = (box["y1"] + box["y2"]) * 0.5
            bw = box["x2"] - box["x1"]
            bh = box["y2"] - box["y1"]

            if best_idx >= 0:
                used.add(best_idx)
                tr = prev[best_idx]
                dt = max(0.05, now - tr["ts"])
                pcx = (tr["raw"]["x1"] + tr["raw"]["x2"]) * 0.5
                pcy = (tr["raw"]["y1"] + tr["raw"]["y2"]) * 0.5
                vx = max(-0.5, min(0.5, (cx - pcx) / dt))
                vy = max(-0.5, min(0.5, (cy - pcy) / dt))
                # Slight 0.08s forward velocity lead compensates for RTSP/render latency
                lead = 0.08
                pred_cx = max(bw * 0.5, min(1.0 - bw * 0.5, cx + vx * lead))
                pred_cy = max(bh * 0.5, min(1.0 - bh * 0.5, cy + vy * lead))
                a = self._alpha
                pb = tr["bbox"]
                smooth = {
                    "x1": round(max(0.0, min(1.0, a * (pred_cx - bw * 0.5) + (1.0 - a) * pb["x1"])), 4),
                    "y1": round(max(0.0, min(1.0, a * (pred_cy - bh * 0.5) + (1.0 - a) * pb["y1"])), 4),
                    "x2": round(max(0.0, min(1.0, a * (pred_cx + bw * 0.5) + (1.0 - a) * pb["x2"])), 4),
                    "y2": round(max(0.0, min(1.0, a * (pred_cy + bh * 0.5) + (1.0 - a) * pb["y2"])), 4),
                }
                hits = tr["hits"] + 1
                anchor = tr.get("anchor", box)
                if _bbox_iou(box, anchor) >= 0.82:
                    static_since = tr.get("static_since", now)
                else:
                    anchor = box
                    static_since = now
            else:
                smooth = box
                hits = 1
                anchor = box
                static_since = now

            next_tracks.append(
                {
                    "bbox": smooth,
                    "raw": box,
                    "hits": hits,
                    "ts": now,
                    "anchor": anchor,
                    "static_since": static_since,
                }
            )
            # Suppress completely stationary <0.88 detections (chairs, tree trunks, poles) after 8s
            is_static_fp = (now - static_since) >= 8.0 and det["confidence"] < 0.88
            if not is_static_fp and (hits >= 2 or det["confidence"] >= high_conf_pass):
                confirmed.append({**det, "bbox": smooth})

        self._tracks[camera_id] = next_tracks
        return confirmed


class _ZoneIntrusionMonitor:
    """Detects foreground motion/object occupancy inside configured polygon zones."""

    def __init__(self) -> None:
        self._bg_sub: dict[str, cv2.BackgroundSubtractorMOG2] = {}
        self._bg_gray: dict[str, np.ndarray] = {}
        self._warmup: dict[str, int] = {}
        self._hits: dict[tuple[str, str], int] = {}
        self._entered_at: dict[tuple[str, str], float] = {}

    def evaluate(
        self,
        camera_id: str,
        frame_rgb: np.ndarray,
        zones: list[dict],
        object_boxes: list[dict] | None = None,
    ) -> list[dict]:
        if not zones or frame_rgb.size == 0:
            return []

        sub = self._bg_sub.get(camera_id)
        curr_gray = cv2.cvtColor(frame_rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
        if sub is None:
            sub = cv2.createBackgroundSubtractorMOG2(
                history=120, varThreshold=60, detectShadows=True
            )
            self._bg_sub[camera_id] = sub
            self._bg_gray[camera_id] = curr_gray
            self._warmup[camera_id] = 0

        bgr = cv2.cvtColor(frame_rgb, cv2.COLOR_RGB2BGR)
        raw_fg = sub.apply(bgr)
        # With detectShadows=True, 255 = real foreground, 127 = cast shadow
        fg = np.where(raw_fg == 255, 255, 0).astype(np.uint8)
        bg_gray = self._bg_gray.get(camera_id)
        if bg_gray is None or bg_gray.shape != curr_gray.shape:
            bg_gray = curr_gray
            self._bg_gray[camera_id] = bg_gray

        self._warmup[camera_id] = self._warmup.get(camera_id, 0) + 1
        if self._warmup[camera_id] < 6:
            self._bg_gray[camera_id] = 0.85 * bg_gray + 0.15 * curr_gray
            return []

        kernel = np.ones((5, 5), np.uint8)
        fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, kernel)
        fg = cv2.dilate(fg, kernel, iterations=1)

        h, w = frame_rgb.shape[:2]
        if (float(np.count_nonzero(fg > 0)) / float(max(1, h * w))) > 0.60:
            # Global lighting/exposure shift across whole frame — not a localized intrusion
            self._bg_gray[camera_id] = 0.75 * bg_gray + 0.25 * curr_gray
            for z in zones:
                zid = str(z.get("id") or z.get("name") or "")
                if zid:
                    self._hits[(camera_id, zid)] = 0
                    self._entered_at.pop((camera_id, zid), None)
            return []

        curr_edges = np.abs(cv2.Laplacian(curr_gray, cv2.CV_32F, ksize=3))
        bg_edges = np.abs(cv2.Laplacian(bg_gray, cv2.CV_32F, ksize=3))

        now = time.monotonic()
        alerts: list[dict] = []

        for idx, z in enumerate(zones):
            pts = z.get("polygonJson") or z.get("polygon") or z.get("points") or []
            if len(pts) < 3:
                continue
            zone_id = str(z.get("id") or z.get("name") or f"zone-{idx}")
            zone_name = str(z.get("name") or f"Zone {idx + 1}")
            zone_type = str(z.get("zoneType") or "RESTRICTED").upper()
            min_overlap = float(z.get("minOverlapPct", 25))
            max_dur = float(z.get("maxDurationSec", 0))

            poly_px = np.array(
                [[int(float(p["x"]) * w), int(float(p["y"]) * h)] for p in pts],
                dtype=np.int32,
            )
            zone_mask = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(zone_mask, [poly_px], 255)
            zone_area = float(np.count_nonzero(zone_mask))
            if zone_area <= 0:
                continue

            overlap_mask = (fg > 0) & (zone_mask > 0)
            overlap_pixels = float(np.count_nonzero(overlap_mask))
            overlap_pct = (overlap_pixels / zone_area) * 100.0
            threshold_pct = max(15.0, min_overlap * 0.6)
            zkey = (camera_id, zone_id)

            appearance_diff = (
                float(np.abs(curr_gray[overlap_mask] - bg_gray[overlap_mask]).mean())
                if overlap_pixels > 0
                else 0.0
            )
            edge_diff = (
                float(np.abs(curr_edges[overlap_mask] - bg_edges[overlap_mask]).mean())
                if overlap_pixels > 0
                else 0.0
            )

            # Check if a verified YOLO object (person/vehicle) center is inside this polygon
            yolo_in_zone = False
            if object_boxes:
                for ob in object_boxes:
                    bb = ob.get("bbox")
                    if bb and _point_in_polygon((bb["x1"] + bb["x2"]) * 0.5, (bb["y1"] + bb["y2"]) * 0.5, pts):
                        yolo_in_zone = True
                        break

            # Pure lighting/shadow changes lack structural edge change unless confirmed by YOLO
            structural_ok = yolo_in_zone or (appearance_diff >= 20.0 and edge_diff >= 10.0)

            if overlap_pct >= threshold_pct and structural_ok:
                hits = self._hits.get(zkey, 0) + 1
                self._hits[zkey] = hits
                if hits < (2 if yolo_in_zone else 3):
                    continue
                entered = self._entered_at.setdefault(zkey, now)
                elapsed = now - entered
                is_red_zone = (
                    zone_type in ("RESTRICTED", "EMERGENCY_EXIT", "NO_STORAGE", "INTRUSION")
                    or "red" in zone_name.lower()
                )
                immediate = is_red_zone or max_dur <= 10
                is_danger = bool(immediate or elapsed >= max_dur)
                overlap_u8 = (overlap_mask.astype(np.uint8)) * 255
                contours, _ = cv2.findContours(overlap_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                if contours:
                    best_c = max(contours, key=cv2.contourArea)
                    cx, cy, cw, ch = cv2.boundingRect(best_c)
                    bbox = {
                        "x1": round(float(cx) / w, 4),
                        "y1": round(float(cy) / h, 4),
                        "x2": round(float(cx + cw) / w, 4),
                        "y2": round(float(cy + ch) / h, 4),
                    }
                else:
                    ys, xs = np.where(overlap_mask)
                    bbox = {
                        "x1": round(float(xs.min()) / w, 4),
                        "y1": round(float(ys.min()) / h, 4),
                        "x2": round(float(xs.max() + 1) / w, 4),
                        "y2": round(float(ys.max() + 1) / h, 4),
                    }
                conf = min(0.98, round(0.70 + min(0.28, overlap_pct / 100.0), 3))
                alerts.append(
                    {
                        "zoneId": zone_id,
                        "zoneName": zone_name,
                        "zoneType": zone_type,
                        "isDanger": is_danger,
                        "confidence": conf,
                        "overlapPct": round(overlap_pct, 1),
                        "elapsedSec": round(elapsed, 1),
                        "bbox": bbox,
                    }
                )
            else:
                self._hits[zkey] = 0
                self._entered_at.pop(zkey, None)

        return alerts


class _ExtinguisherMonitor:
    """
    4-state Reference Visibility Engine (VISIBLE -> SUSPECTED_LOST -> VISIBILITY_LOST -> RECOVERED)
    using Normalized Cross-Correlation + HSV Histogram similarity on any registered ROI.
    """

    def __init__(self, ref_dir: Path | None = None) -> None:
        self._ref_dir = ref_dir
        if self._ref_dir is not None:
            self._ref_dir.mkdir(parents=True, exist_ok=True)
        self._ref_gray: dict[tuple[str, str], np.ndarray] = {}
        self._ref_hist: dict[tuple[str, str], np.ndarray] = {}
        self._ref_bbox_sig: dict[tuple[str, str], str] = {}
        self._missing_since: dict[tuple[str, str], float] = {}
        self._lost_notified: dict[tuple[str, str], bool] = {}

    def _ref_path(self, camera_id: str, st_id: str) -> Path | None:
        if self._ref_dir is None:
            return None
        safe_cam = "".join(c if c.isalnum() or c in "-_" else "_" for c in camera_id)
        safe_st = "".join(c if c.isalnum() or c in "-_" else "_" for c in st_id)
        return self._ref_dir / f"{safe_cam}_{safe_st}.npz"

    def _load_ref(self, camera_id: str, st_id: str, bbox_sig: str) -> bool:
        ekey = (camera_id, st_id)
        if ekey in self._ref_gray and self._ref_bbox_sig.get(ekey) == bbox_sig:
            return True
        path = self._ref_path(camera_id, st_id)
        if path is not None and path.exists():
            try:
                data = np.load(path)
                if str(data["bbox_sig"].item()) == bbox_sig:
                    self._ref_gray[ekey] = data["gray"]
                    self._ref_hist[ekey] = data["hist"]
                    self._ref_bbox_sig[ekey] = bbox_sig
                    return True
            except Exception:
                pass
        return False

    def _save_ref(self, camera_id: str, st_id: str, bbox_sig: str, gray: np.ndarray, hist: np.ndarray) -> None:
        ekey = (camera_id, st_id)
        self._ref_gray[ekey] = gray
        self._ref_hist[ekey] = hist
        self._ref_bbox_sig[ekey] = bbox_sig
        path = self._ref_path(camera_id, st_id)
        if path is not None:
            try:
                np.savez(path, gray=gray, hist=hist, bbox_sig=np.array(bbox_sig))
            except Exception:
                pass

    @staticmethod
    def _extract_features(roi_rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        patch = cv2.resize(roi_rgb, (64, 64), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(patch, cv2.COLOR_RGB2GRAY).astype(np.float32)
        hsv = cv2.cvtColor(patch, cv2.COLOR_RGB2HSV)
        hist = cv2.calcHist([hsv], [0, 1], None, [16, 16], [0, 180, 0, 256])
        cv2.normalize(hist, hist, 0, 1, cv2.NORM_MINMAX)
        return gray, hist

    @staticmethod
    def _edge_similarity(curr_gray: np.ndarray, ref_gray: np.ndarray) -> float:
        gx1 = cv2.Sobel(curr_gray, cv2.CV_32F, 1, 0, ksize=3)
        gy1 = cv2.Sobel(curr_gray, cv2.CV_32F, 0, 1, ksize=3)
        gx2 = cv2.Sobel(ref_gray, cv2.CV_32F, 1, 0, ksize=3)
        gy2 = cv2.Sobel(ref_gray, cv2.CV_32F, 0, 1, ksize=3)
        mag1 = cv2.magnitude(gx1, gy1)
        mag2 = cv2.magnitude(gx2, gy2)
        return max(0.0, float(cv2.matchTemplate(mag1, mag2, cv2.TM_CCOEFF_NORMED)[0][0]))

    def evaluate(
        self,
        camera_id: str,
        frame_rgb: np.ndarray,
        extinguishers: list[dict],
        person_boxes: list[dict] | None = None,
    ) -> list[dict]:
        if not extinguishers or frame_rgb.size == 0:
            return []

        h, w = frame_rgb.shape[:2]
        now = time.monotonic()
        results: list[dict] = []

        for st in extinguishers:
            bbox = st.get("stationBbox") or st.get("stationBboxJson")
            if not isinstance(bbox, dict):
                continue
            st_id = str(st.get("id") or st.get("stationCode") or "fe")
            code = str(st.get("stationCode") or "OBJ")
            thresh_sec = float(st.get("missingThresholdSec", 30))

            bx1 = float(bbox.get("x1", 0.4))
            by1 = float(bbox.get("y1", 0.3))
            bx2 = float(bbox.get("x2", 0.5))
            by2 = float(bbox.get("y2", 0.6))
            x1 = max(0, int(bx1 * w))
            y1 = max(0, int(by1 * h))
            x2 = min(w, max(x1 + 2, int(bx2 * w)))
            y2 = min(h, max(y1 + 2, int(by2 * h)))

            roi = frame_rgb[y1:y2, x1:x2]
            if roi.size == 0:
                continue

            curr_gray, curr_hist = self._extract_features(roi)
            ekey = (camera_id, st_id)
            bbox_sig = f"{bx1:.4f}_{by1:.4f}_{bx2:.4f}_{by2:.4f}"
            if not self._load_ref(camera_id, st_id, bbox_sig):
                self._save_ref(camera_id, st_id, bbox_sig, curr_gray, curr_hist)
                results.append(
                    {
                        "stationId": st_id,
                        "stationCode": code,
                        "state": "VISIBLE",
                        "visibilityScore": 1.0,
                        "elapsedSec": 0.0,
                        "bbox": {"x1": bx1, "y1": by1, "x2": bx2, "y2": by2},
                    }
                )
                continue

            ref_gray = self._ref_gray[ekey]
            ref_hist = self._ref_hist[ekey]
            ncc = float(cv2.matchTemplate(curr_gray, ref_gray, cv2.TM_CCOEFF_NORMED)[0][0])
            hist_sim = float(cv2.compareHist(curr_hist, ref_hist, cv2.HISTCMP_CORREL))
            edge_sim = self._edge_similarity(curr_gray, ref_gray)
            vis_score = max(
                0.0,
                min(1.0, 0.45 * max(0.0, ncc) + 0.30 * max(0.0, hist_sim) + 0.25 * edge_sim),
            )

            roi_box = {"x1": bx1, "y1": by1, "x2": bx2, "y2": by2}
            person_occluding = bool(
                person_boxes and any(_bbox_iou(roi_box, p["bbox"]) > 0.05 for p in person_boxes)
            )
            # Passing person gets grace window before firing VISIBILITY_LOST; unoccluded removal confirms in <=1s
            if person_boxes is None:
                effective_thresh = thresh_sec
            elif person_occluding:
                effective_thresh = max(thresh_sec, 6.0)
            else:
                effective_thresh = min(thresh_sec, 1.0)

            if vis_score < 0.55 or edge_sim < 0.40:
                since = self._missing_since.setdefault(ekey, now)
                elapsed = now - since
                is_lost = elapsed >= effective_thresh
                if is_lost:
                    self._lost_notified[ekey] = True
                results.append(
                    {
                        "stationId": st_id,
                        "stationCode": code,
                        "state": "VISIBILITY_LOST" if is_lost else "SUSPECTED_LOST",
                        "visibilityScore": round(vis_score, 3),
                        "elapsedSec": round(elapsed, 1),
                        "bbox": roi_box,
                    }
                )
            else:
                was_lost = self._lost_notified.pop(ekey, False)
                self._missing_since.pop(ekey, None)
                results.append(
                    {
                        "stationId": st_id,
                        "stationCode": code,
                        "state": "RECOVERED" if was_lost else "VISIBLE",
                        "visibilityScore": round(vis_score, 3),
                        "elapsedSec": 0.0,
                        "bbox": {"x1": bx1, "y1": by1, "x2": bx2, "y2": by2},
                    }
                )

        return results


_LOW_LIGHT_LUT = np.clip(
    (np.arange(256, dtype=np.float32) / 255.0) ** (1.0 / 1.38) * 255.0, 0, 255
).astype(np.uint8)


def _enhance_low_light_rgb(frame: np.ndarray) -> np.ndarray:
    """Apply fast LUT gamma lift (1.38) on dark frames (mean < 80) for night person detection."""
    if frame is None or frame.size == 0 or frame.dtype != np.uint8:
        return frame
    if float(frame.mean()) >= 80.0:
        return frame
    return _LOW_LIGHT_LUT[frame]


class StreamMonitorWorker:
    """
    Polls active cameras, reads continuous RTSP frames via PersistentStreamReader,
    runs YOLO ONNX Fire/Smoke (when weights exist) + flicker verification,
    plus live polygon zone intrusion, ExtinguisherGuard, and Person/Vehicle tracking.
    """

    def __init__(
        self,
        alert_interval_sec: float = 60.0,
        required_hits: int = 2,
        on_live_boxes=None,
    ) -> None:
        self.alert_interval_sec = alert_interval_sec
        self.required_hits = required_hits
        self._on_live_boxes = on_live_boxes
        self._last_alert_at: dict[tuple[str, str], float] = {}
        self._last_coco_at: dict[tuple[str, str], float] = {}
        self._consecutive_hits: dict[tuple[str, str], int] = {}
        self._prev_frame: dict[str, np.ndarray] = {}
        self._last_label: dict[str, str] = {}
        self._running = False
        self._reader = PersistentStreamReader()
        self._yolo = YoloOnnxFireDetector(settings.fire_onnx_path)
        self._coco = YoloOnnxCocoDetector(settings.yolo_coco_path)
        self._ppe = YoloOnnxCocoDetector(
            settings.ppe_onnx_path,
            labels={0: "Without Helmet", 1: "With Helmet"},
            close_up_person_boost=False,
        )
        self._zone_monitor = _ZoneIntrusionMonitor()
        self._extinguisher_monitor = _ExtinguisherMonitor(ref_dir=SNAPSHOT_DIR / "extinguisher_refs")
        self._last_heartbeat_flush: float = 0.0
        self._camera_online_state: dict[str, bool] = {}
        self._pending_heartbeats: dict[str, bool] = {}
        self._heartbeat_state_changed: bool = False
        self._person_tracker = _TemporalBoxTracker()
        self._prev_fire_bbox: dict[str, dict[str, float]] = {}
        self._fire_frame_count: dict[str, int] = {}
        self._last_fire_alert_meta: dict[str, tuple[float, int]] = {}

    def _record_camera_heartbeat(self, camera_id: str, online: bool) -> None:
        prev = self._camera_online_state.get(camera_id)
        if prev != online:
            self._camera_online_state[camera_id] = online
            self._pending_heartbeats[camera_id] = online
            self._heartbeat_state_changed = True
        elif online:
            self._pending_heartbeats[camera_id] = True

    async def _flush_heartbeats(self, client: httpx.AsyncClient, headers: dict[str, str]) -> None:
        if not self._pending_heartbeats:
            return
        now = time.monotonic()
        if not self._heartbeat_state_changed and (now - self._last_heartbeat_flush) < 25.0:
            return
        payload = {
            "statuses": [
                {"cameraId": cam_id, "online": is_online}
                for cam_id, is_online in self._pending_heartbeats.items()
            ]
        }
        try:
            resp = await client.post(
                f"{settings.api_base_url}/ai-models/worker-heartbeat",
                headers=headers,
                json=payload,
            )
            if resp.status_code < 400:
                self._pending_heartbeats.clear()
                self._heartbeat_state_changed = False
                self._last_heartbeat_flush = now
        except Exception as exc:
            logger.debug("Worker heartbeat flush error: %s", exc)

    def evaluate_frame_with_temporal_gate(
        self,
        camera_id: str,
        frame: np.ndarray,
        confidence_threshold: float,
        allow_smoke: bool = False,
        allow_fire: bool = True,
    ) -> tuple[bool, float, dict[str, float] | None]:
        detected = False
        confidence = 0.0
        bbox = None
        label = "fire"
        used_yolo = False
        if self._yolo.available:
            detected, confidence, bbox, label = self._yolo.detect(
                frame, confidence_threshold, allow_smoke=allow_smoke, allow_fire=allow_fire
            )
            if not detected:
                detected, confidence, bbox, label = _detect_fire_in_hotspot_crops(
                    frame, self._yolo, confidence_threshold, allow_smoke=allow_smoke, allow_fire=allow_fire
                )
            used_yolo = detected
        if not detected and allow_fire:
            detected, confidence, bbox = detect_fire_in_rgb(frame, confidence_threshold)
            label = "fire"
            used_yolo = False

        self._last_label[camera_id] = label
        prev = self._prev_frame.get(camera_id)
        self._prev_frame[camera_id] = frame

        key = (camera_id, "fire-detector-v1")
        if not detected or bbox is None:
            self._consecutive_hits[key] = 0
            return False, 0.0, None

        # Post-YOLO physics gate: reject matte red jackets / orange shirt prints lacking a luminous fire core
        if label == "fire" and not has_luminous_fire_core(frame, bbox):
            prev_hits = self._consecutive_hits.get(key, 0)
            self._consecutive_hits[key] = max(0, prev_hits - 1) if (used_yolo and prev_hits >= 1) else 0
            return False, 0.0, None

        # Small night-time glare / streetlamps (<3% frame) must exceed 0.62 confidence
        area_ratio = max(0.0, (bbox["x2"] - bbox["x1"]) * (bbox["y2"] - bbox["y1"]))
        if used_yolo and label == "fire" and area_ratio < 0.03 and float(frame.mean()) < 90.0 and confidence < 0.62:
            self._consecutive_hits[key] = 0
            return False, confidence, None

        # Require temporal flicker for fire unless YOLO confidence >= 0.90; smoke drifts smoothly at >= 0.55
        has_flicker = is_flickering_flame(prev, frame, bbox, min_flicker_diff=2.0)
        flicker_ok = (
            (used_yolo and label == "smoke" and confidence >= 0.55)
            or (used_yolo and confidence >= 0.90)
            or has_flicker
        )
        if not flicker_ok:
            # Static light source / red jacket / wooden wall / skin -> reset hits
            self._consecutive_hits[key] = 0
            return False, confidence, None

        # Static parked headlight/ground-glow at night has near-zero box jitter AND near-zero internal flicker
        prev_fb = self._prev_fire_bbox.get(camera_id)
        self._prev_fire_bbox[camera_id] = bbox
        if used_yolo and label == "fire" and confidence < 0.90 and float(frame.mean()) < 90.0 and prev_fb is not None:
            prev_area = max(1e-6, (prev_fb["x2"] - prev_fb["x1"]) * (prev_fb["y2"] - prev_fb["y1"]))
            area_jitter = abs(area_ratio - prev_area) / prev_area
            if _bbox_iou(bbox, prev_fb) >= 0.92 and area_jitter < 0.035 and not has_flicker:
                self._consecutive_hits[key] = 0
                return False, confidence, None

        hits = self._consecutive_hits.get(key, 0) + 1
        self._consecutive_hits[key] = hits
        if hits < self.required_hits:
            return False, confidence, None

        return True, confidence, bbox

    async def run_forever(self) -> None:
        self._running = True
        worker_key = _load_super_admin_secret()
        headers = {"x-super-admin-key": worker_key}
        cached_streams: list[dict] = []
        last_streams_fetch = 0.0

        async with httpx.AsyncClient(timeout=15.0) as client:
            while self._running:
                try:
                    now = time.monotonic()
                    if not cached_streams or (now - last_streams_fetch) >= 15.0:
                        org_filter = settings.organization_id.strip()
                        streams_url = (
                            f"{settings.api_base_url}/ai-models/active-streams?organizationId={org_filter}"
                            if org_filter
                            else f"{settings.api_base_url}/ai-models/active-streams"
                        )
                        resp = await client.get(streams_url, headers=headers)
                        if resp.status_code == 200:
                            fetched = resp.json()
                            cached_streams = (
                                [c for c in fetched if c.get("organizationId") == org_filter]
                                if org_filter
                                else fetched
                            )
                            last_streams_fetch = now
                        elif resp.status_code in (401, 403):
                            logger.warning("AI Worker auth rejected (%s) — check SUPER_ADMIN_SECRET", resp.status_code)
                    if cached_streams:
                        await asyncio.gather(
                            *(self._process_camera(client, headers, cam) for cam in cached_streams),
                            return_exceptions=True,
                        )
                        await self._flush_heartbeats(client, headers)
                except Exception as exc:
                    logger.debug("Stream monitor poll error: %s", exc)

                any_candidate = any(v > 0 for v in self._consecutive_hits.values())
                await asyncio.sleep(0.06 if any_candidate else 0.14)

    def stop(self) -> None:
        self._running = False
        self._reader.close_all()

    async def _process_camera(self, client: httpx.AsyncClient, headers: dict[str, str], cam: dict) -> None:
        camera_id: str = cam["cameraId"]
        organization_id: str = cam["organizationId"]
        rtsp_url: str = cam["rtspUrl"]
        configs: list[dict] = cam.get("configs", [])
        monitoring_zones: list[dict] = list(cam.get("monitoringZones") or [])

        # Include detectionZones for zone-based models; route extinguisher-guard-v1 zones to ExtinguisherMonitor
        config_zones: list[dict] = []
        extinguishers: list[dict] = list(cam.get("extinguishers") or [])
        for cfg in configs:
            slug = str(cfg.get("modelSlug", "cfg"))
            for idx, z in enumerate(cfg.get("detectionZones") or []):
                pts = z.get("points") if isinstance(z, dict) else None
                if not isinstance(pts, list) or len(pts) < 3:
                    continue
                if slug == "extinguisher-guard-v1":
                    xs = [float(p.get("x", 0.0)) for p in pts]
                    ys = [float(p.get("y", 0.0)) for p in pts]
                    z_name = str(z.get("name") or f"Zone {idx + 1}")
                    extinguishers.append(
                        {
                            "id": f"zone:{camera_id}:{z_name}",
                            "stationCode": z_name,
                            "bbox": {
                                "x1": max(0.0, min(xs)),
                                "y1": max(0.0, min(ys)),
                                "x2": min(1.0, max(xs)),
                                "y2": min(1.0, max(ys)),
                            },
                            "visibilityThresholdSec": 2.0,
                        }
                    )
                else:
                    config_zones.append(
                        {
                            "id": f"{slug}:{z.get('name', 'zone')}",
                            "name": z.get("name", "Detection Zone"),
                            "zoneType": "RESTRICTED",
                            "minOverlapPct": 20,
                            "maxDurationSec": 0,
                            "points": pts,
                        }
                    )

        all_zones = monitoring_zones + config_zones
        fire_cfg = next((c for c in configs if c.get("modelSlug") == "fire-detector-v1"), None)
        smoke_cfg = next((c for c in configs if c.get("modelSlug") == "smoke-detector-v1"), None)
        ext_cfg = next((c for c in configs if c.get("modelSlug") == "extinguisher-guard-v1"), None)
        person_cfg = next((c for c in configs if c.get("modelSlug") == "person-detector-v1"), None)
        vehicle_cfg = next((c for c in configs if c.get("modelSlug") == "vehicle-detector-v1"), None)
        ppe_cfg = next((c for c in configs if c.get("modelSlug") == "ppe-safety-v1"), None)
        if (
            not fire_cfg
            and not smoke_cfg
            and not all_zones
            and not (extinguishers and configs)
            and not person_cfg
            and not vehicle_cfg
            and not ppe_cfg
        ):
            return

        if self._reader.in_cooldown(camera_id):
            self._record_camera_heartbeat(camera_id, False)
            return

        frame = await asyncio.to_thread(self._reader.read_rgb, camera_id, rtsp_url)
        if frame is None and not self._reader.in_cooldown(camera_id):
            frame = await grab_rgb_frame(rtsp_url)
        if frame is None:
            self._record_camera_heartbeat(camera_id, False)
            return

        self._record_camera_heartbeat(camera_id, True)

        doctor_report = await asyncio.to_thread(CameraDoctorAnalyzer().analyze, camera_id, frame)
        if doctor_report.obstruction_detected:
            logger.info("Skipping AI on obstructed/blank camera %s", camera_id)
            return

        exclusion_zones: list[dict] = []
        for cfg in configs:
            for ez in cfg.get("exclusionZones") or []:
                if isinstance(ez, dict) and len(ez.get("points") or []) >= 3:
                    exclusion_zones.append(ez)

        live_boxes: list[dict] = []
        verified_persons: list[dict] | None = None
        vehicle_boxes: list[dict] | None = None
        need_person = bool(person_cfg or ppe_cfg or extinguishers or all_zones or fire_cfg)
        need_vehicle = bool(vehicle_cfg or fire_cfg)
        if (need_person or need_vehicle) and self._coco.available:
            query_classes: set[int] = set()
            if need_person:
                query_classes.add(0)
            if need_vehicle:
                query_classes.update({2, 3, 5, 7})
            p_thresh = float((person_cfg or ppe_cfg or {}).get("confidenceThreshold", 0.45))
            v_thresh = float((vehicle_cfg or {}).get("confidenceThreshold", 0.40))
            coco_thresh = min(p_thresh if need_person else 1.0, v_thresh if need_vehicle else 1.0)
            coco_frame = _enhance_low_light_rgb(frame)
            raw_coco = await asyncio.to_thread(self._coco.detect_classes, coco_frame, query_classes, coco_thresh)

            if need_person:
                filtered_persons = [
                    h
                    for h in raw_coco
                    if h.get("label") == "person"
                    and h.get("confidence", 0.0) >= p_thresh
                    and _is_valid_person_box(h["bbox"], h["confidence"])
                    and not _is_foliage_box(frame, h["bbox"], h["confidence"])
                    and not _box_in_exclusion(h["bbox"], exclusion_zones)
                ]
                verified_persons = self._person_tracker.update(camera_id, filtered_persons)

            if need_vehicle:
                vehicle_boxes = [
                    h
                    for h in raw_coco
                    if h.get("label") in ("car", "motorcycle", "bus", "truck")
                    and h.get("confidence", 0.0) >= v_thresh
                    and not _box_in_exclusion(h["bbox"], exclusion_zones)
                ]

        tasks = []
        if fire_cfg or smoke_cfg:
            fire_cnt = self._fire_frame_count.get(camera_id, 0) + 1
            self._fire_frame_count[camera_id] = fire_cnt
            if (fire_cnt % 2) == 1:
                active_fire_cfg = fire_cfg or smoke_cfg
                assert active_fire_cfg is not None
                tasks.append(
                    self._run_fire_check(
                        client,
                        headers,
                        camera_id,
                        organization_id,
                        active_fire_cfg,
                        frame,
                        allow_smoke=bool(smoke_cfg),
                        allow_fire=bool(fire_cfg),
                        person_boxes=verified_persons,
                        vehicle_boxes=vehicle_boxes,
                        exclusion_zones=exclusion_zones,
                        live_boxes_sink=live_boxes,
                    )
                )

        if all_zones and configs:
            zone_cfg = next((c for c in configs if c.get("modelSlug") in ("yellow-guard-v1", "intrusion-detector-v1")), configs[0])
            tasks.append(
                self._run_zone_check(
                    client,
                    headers,
                    camera_id,
                    organization_id,
                    zone_cfg["modelId"],
                    all_zones,
                    frame,
                    object_boxes=verified_persons,
                    live_boxes_sink=live_boxes,
                )
            )

        if extinguishers and configs:
            effective_ext_cfg = ext_cfg or configs[0]
            tasks.append(
                self._run_extinguisher_check(
                    client,
                    headers,
                    camera_id,
                    organization_id,
                    effective_ext_cfg["modelId"],
                    extinguishers,
                    frame,
                    person_boxes=verified_persons,
                    live_boxes_sink=live_boxes,
                )
            )

        if person_cfg and self._coco.available:
            tasks.append(
                self._run_coco_check(
                    client,
                    headers,
                    camera_id,
                    organization_id,
                    person_cfg,
                    {0},
                    frame,
                    precomputed_hits=verified_persons,
                    exclusion_zones=exclusion_zones,
                    live_boxes_sink=live_boxes,
                )
            )

        if vehicle_cfg and self._coco.available:
            tasks.append(
                self._run_coco_check(
                    client,
                    headers,
                    camera_id,
                    organization_id,
                    vehicle_cfg,
                    {2, 3, 5, 7},
                    frame,
                    precomputed_hits=vehicle_boxes,
                    exclusion_zones=exclusion_zones,
                    live_boxes_sink=live_boxes,
                )
            )

        if ppe_cfg and self._ppe.available and verified_persons:
            tasks.append(
                self._run_ppe_check(
                    client,
                    headers,
                    camera_id,
                    organization_id,
                    ppe_cfg,
                    frame,
                    person_boxes=verified_persons,
                    exclusion_zones=exclusion_zones,
                    live_boxes_sink=live_boxes,
                )
            )

        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)

        if person_cfg or vehicle_cfg or ppe_cfg or fire_cfg or smoke_cfg or extinguishers or all_zones:
            if self._on_live_boxes is not None:
                try:
                    await self._on_live_boxes(camera_id, live_boxes)
                except Exception:
                    pass

            async def _send_live_boxes() -> None:
                try:
                    await client.post(
                        f"{settings.api_base_url}/events/worker-live-boxes",
                        headers=headers,
                        json={
                            "organizationId": organization_id,
                            "cameraId": camera_id,
                            "detections": live_boxes,
                        },
                    )
                except Exception:
                    pass

            asyncio.create_task(_send_live_boxes())

    async def _run_fire_check(
        self,
        client: httpx.AsyncClient,
        headers: dict[str, str],
        camera_id: str,
        organization_id: str,
        fire_cfg: dict,
        frame: np.ndarray,
        allow_smoke: bool = False,
        allow_fire: bool = True,
        person_boxes: list[dict] | None = None,
        vehicle_boxes: list[dict] | None = None,
        exclusion_zones: list[dict] | None = None,
        live_boxes_sink: list[dict] | None = None,
    ) -> None:
        confirmed, confidence, bbox = self.evaluate_frame_with_temporal_gate(
            camera_id,
            frame,
            float(fire_cfg.get("confidenceThreshold", 0.45)),
            allow_smoke=allow_smoke,
            allow_fire=allow_fire,
        )
        if not confirmed:
            return

        label = self._last_label.get(camera_id, "fire")
        fire_min_conf = max(0.62, float(fire_cfg.get("confidenceThreshold", 0.62)))
        if label == "fire" and confidence < fire_min_conf:
            self._consecutive_hits[(camera_id, "fire-detector-v1")] = 0
            logger.info(
                "[FIRE SUPPRESSED] camera=%s conf=%.2f min_conf=%.2f reason=below_62_floor",
                camera_id,
                confidence,
                fire_min_conf,
            )
            return

        if bbox and exclusion_zones and _box_in_exclusion(bbox, exclusion_zones):
            logger.info("[FIRE SUPPRESSED] camera=%s conf=%.2f reason=exclusion_zone", camera_id, confidence)
            return

        if (
            label == "fire"
            and bbox
            and person_boxes
            and confidence < 0.88
            and any(_box_overlap_ratio(bbox, p["bbox"]) >= 0.40 for p in person_boxes)
        ):
            self._consecutive_hits[(camera_id, "fire-detector-v1")] = 0
            logger.info("[FIRE SUPPRESSED] camera=%s conf=%.2f reason=person_clothing_overlap", camera_id, confidence)
            return

        if (
            label == "fire"
            and bbox
            and vehicle_boxes
            and confidence < 0.92
            and any(
                _box_overlap_ratio(bbox, v["bbox"]) >= 0.30
                or _box_overlap_ratio(v["bbox"], bbox) >= 0.35
                or _bbox_iou(bbox, v["bbox"]) >= 0.15
                for v in vehicle_boxes
            )
        ):
            self._consecutive_hits[(camera_id, "fire-detector-v1")] = 0
            logger.info("[FIRE SUPPRESSED] camera=%s conf=%.2f reason=vehicle_light_overlap", camera_id, confidence)
            return

        area_ratio = (
            max(0.0, (bbox["x2"] - bbox["x1"]) * (bbox["y2"] - bbox["y1"]))
            if bbox
            else None
        )
        severity = classify_severity(confidence, shadow_mode=settings.shadow_mode, area_ratio=area_ratio)
        if severity is None:
            return

        now = time.monotonic()
        risk_level = "LOW_FLAME" if severity in ("LOW", "MEDIUM") else "DANGER"
        detections: list[dict] = (
            [
                {
                    "label": label,
                    "modelSlug": "fire-detector-v1",
                    "confidence": confidence,
                    "severity": severity,
                    "riskLevel": risk_level,
                    "bbox": bbox,
                }
            ]
            if bbox
            else []
        )

        # Collect additional independent fire/smoke spots (e.g. 2+ fires in one camera)
        if bbox and self._yolo.available and hasattr(self._yolo, "detect_all"):
            extra_hits = self._yolo.detect_all(
                frame,
                fire_min_conf,
                allow_smoke=allow_smoke,
                allow_fire=allow_fire,
                max_boxes=5,
            )
            for econf, ebox, elabel in extra_hits:
                if _bbox_iou(ebox, bbox) >= 0.30:
                    continue
                if elabel == "fire" and (econf < fire_min_conf or not has_luminous_fire_core(frame, ebox)):
                    continue
                if exclusion_zones and _box_in_exclusion(ebox, exclusion_zones):
                    continue
                if elabel == "fire" and person_boxes and econf < 0.88 and any(_box_overlap_ratio(ebox, p["bbox"]) >= 0.40 for p in person_boxes):
                    continue
                if elabel == "fire" and vehicle_boxes and econf < 0.92 and any(_box_overlap_ratio(ebox, v["bbox"]) >= 0.30 or _bbox_iou(ebox, v["bbox"]) >= 0.15 for v in vehicle_boxes):
                    continue
                earea = max(0.0, (ebox["x2"] - ebox["x1"]) * (ebox["y2"] - ebox["y1"]))
                esev = classify_severity(econf, shadow_mode=settings.shadow_mode, area_ratio=earea) or severity
                detections.append(
                    {
                        "label": elabel,
                        "modelSlug": "fire-detector-v1",
                        "confidence": econf,
                        "severity": esev,
                        "riskLevel": "LOW_FLAME" if esev in ("LOW", "MEDIUM") else "DANGER",
                        "bbox": ebox,
                    }
                )

        show_live_box = (label == "smoke" and confidence >= 0.55) or (confidence >= 0.62)
        if detections and show_live_box:
            if live_boxes_sink is not None:
                live_boxes_sink.extend(detections)
            else:
                try:
                    await client.post(
                        f"{settings.api_base_url}/events/worker-live-boxes",
                        headers=headers,
                        json={
                            "organizationId": organization_id,
                            "cameraId": camera_id,
                            "detections": detections,
                        },
                    )
                except Exception:
                    pass

        key = (camera_id, "fire-detector-v1")
        last_ts = self._last_alert_at.get(key)
        prev_area, prev_cnt = getattr(self, "_last_fire_alert_meta", {}).get(camera_id, (0.0, 0))
        cur_area = area_ratio or 0.0
        escalated = (prev_cnt > 0 and len(detections) > prev_cnt) or (prev_area > 0.0 and cur_area >= prev_area * 1.8)
        if last_ts is not None and (now - last_ts) < self.alert_interval_sec and not escalated:
            return

        self._last_alert_at[key] = now
        if hasattr(self, "_last_fire_alert_meta"):
            self._last_fire_alert_meta[camera_id] = (cur_area, len(detections))
        raw_snap, annotated_snap = await asyncio.to_thread(
            save_rgb_snapshot, frame, camera_id, detections
        )
        snap_b64 = await asyncio.to_thread(_encode_snapshot_base64, annotated_snap)

        payload = {
            "organizationId": organization_id,
            "cameraId": camera_id,
            "modelId": fire_cfg["modelId"],
            "eventType": "fire_detected" if label == "fire" else "smoke_detected",
            "severity": severity,
            "confidence": confidence,
            "occurredAt": datetime.now(timezone.utc).isoformat(),
            "metadata": {
                "source": "yolo_onnx" if self._yolo.available else "continuous_rtsp_rgb",
                "riskLevel": risk_level,
                "intervalSec": self.alert_interval_sec,
                "temporalConfirmed": True,
                "detections": detections,
            },
            **(
                {"snapshotKeyRaw": raw_snap, "snapshotKeyAnnotated": annotated_snap}
                if raw_snap and annotated_snap
                else {}
            ),
            **({"snapshotBase64": snap_b64} if snap_b64 else {}),
        }

        await client.post(f"{settings.api_base_url}/events/worker-ingest", headers=headers, json=payload)
        logger.warning(
            "FIRE CONFIRMED on camera %s (label=%s, severity=%s, risk=%s, conf=%.2f, snapshot=%s)",
            camera_id,
            label,
            severity,
            risk_level,
            confidence,
            annotated_snap,
        )

    async def _run_zone_check(
        self,
        client: httpx.AsyncClient,
        headers: dict[str, str],
        camera_id: str,
        organization_id: str,
        model_id: str,
        zones: list[dict],
        frame: np.ndarray,
        object_boxes: list[dict] | None = None,
        live_boxes_sink: list[dict] | None = None,
    ) -> None:
        zone_alerts = self._zone_monitor.evaluate(camera_id, frame, zones, object_boxes=object_boxes)
        if not zone_alerts:
            return

        now = time.monotonic()
        for alert in zone_alerts:
            is_danger = bool(alert.get("isDanger", True))
            severity = "LOW" if settings.shadow_mode else ("HIGH" if is_danger else "MEDIUM")
            risk_level = "DANGER" if is_danger else "LOW_FLAME"
            detections = [
                {
                    "label": f"{alert['zoneName']} ({alert['zoneType']})",
                    "modelSlug": "yellow-guard-v1",
                    "confidence": alert["confidence"],
                    "severity": severity,
                    "riskLevel": risk_level,
                    "bbox": alert["bbox"],
                }
            ]

            if live_boxes_sink is not None:
                live_boxes_sink.extend(detections)
            elif not is_danger:
                await client.post(
                    f"{settings.api_base_url}/events/worker-live-boxes",
                    headers=headers,
                    json={
                        "organizationId": organization_id,
                        "cameraId": camera_id,
                        "detections": detections,
                    },
                )

            # Green/yellow pass-through: live box only, zero snapshot & zero DB/siren spam
            if not is_danger:
                continue

            key = (camera_id, f"zone:{alert['zoneId']}:danger")
            last_ts = self._last_alert_at.get(key)
            if last_ts is not None and (now - last_ts) < self.alert_interval_sec:
                continue

            self._last_alert_at[key] = now
            raw_snap, annotated_snap = await asyncio.to_thread(
                save_rgb_snapshot, frame, camera_id, detections
            )
            snap_b64 = await asyncio.to_thread(_encode_snapshot_base64, annotated_snap)
            await asyncio.to_thread(_prune_old_snapshots)
            event_type = (
                "zone_intrusion"
                if alert["zoneType"] in ("RESTRICTED", "EMERGENCY_EXIT", "INTRUSION")
                or "red" in str(alert["zoneName"]).lower()
                else "yellow_line_obstruction"
            )
            payload = {
                "organizationId": organization_id,
                "cameraId": camera_id,
                "modelId": model_id,
                "eventType": event_type,
                "severity": severity,
                "confidence": alert["confidence"],
                "occurredAt": datetime.now(timezone.utc).isoformat(),
                "metadata": {
                    "source": "zone_intrusion_monitor",
                    "zoneName": alert["zoneName"],
                    "zoneType": alert["zoneType"],
                    "overlapPct": alert["overlapPct"],
                    "elapsedSec": alert["elapsedSec"],
                    "riskLevel": risk_level,
                    "detections": detections,
                },
                **(
                    {"snapshotKeyRaw": raw_snap, "snapshotKeyAnnotated": annotated_snap}
                    if raw_snap and annotated_snap
                    else {}
                ),
                **({"snapshotBase64": snap_b64} if snap_b64 else {}),
            }
            await client.post(f"{settings.api_base_url}/events/worker-ingest", headers=headers, json=payload)
            logger.warning(
                "ZONE ALERT on camera %s (zone=%s, risk=%s, overlap=%.1f%%, elapsed=%.1fs, snapshot=%s)",
                camera_id,
                alert["zoneName"],
                risk_level,
                alert["overlapPct"],
                alert["elapsedSec"],
                annotated_snap,
            )

    async def _run_coco_check(
        self,
        client: httpx.AsyncClient,
        headers: dict[str, str],
        camera_id: str,
        organization_id: str,
        cfg: dict,
        class_ids: set[int],
        frame: np.ndarray,
        precomputed_hits: list[dict] | None = None,
        exclusion_zones: list[dict] | None = None,
        live_boxes_sink: list[dict] | None = None,
    ) -> None:
        """Stream live Person/Vehicle bounding boxes over WebSocket without saving snapshots or DB rows."""
        model_slug = str(cfg.get("modelSlug", "person-detector-v1"))
        now = time.monotonic()
        ckey = (camera_id, model_slug)
        if precomputed_hits is None and (now - self._last_coco_at.get(ckey, 0.0)) < 0.4:
            return
        self._last_coco_at[ckey] = now

        if precomputed_hits is not None:
            hits = precomputed_hits
        else:
            threshold = float(cfg.get("confidenceThreshold", 0.45))
            raw_hits = await asyncio.to_thread(self._coco.detect_classes, frame, class_ids, threshold)
            hits = [
                h
                for h in raw_hits
                if not (exclusion_zones and _box_in_exclusion(h["bbox"], exclusion_zones))
            ]

        detections = [
            {
                "label": h["label"],
                "modelSlug": model_slug,
                "confidence": h["confidence"],
                "severity": "LOW",
                "bbox": h["bbox"],
            }
            for h in hits
        ]

        if live_boxes_sink is not None:
            live_boxes_sink.extend(detections)
            return

        await client.post(
            f"{settings.api_base_url}/events/worker-live-boxes",
            headers=headers,
            json={
                "organizationId": organization_id,
                "cameraId": camera_id,
                "detections": detections,
            },
        )

    async def _run_extinguisher_check(
        self,
        client: httpx.AsyncClient,
        headers: dict[str, str],
        camera_id: str,
        organization_id: str,
        model_id: str,
        extinguishers: list[dict],
        frame: np.ndarray,
        person_boxes: list[dict] | None = None,
        live_boxes_sink: list[dict] | None = None,
    ) -> None:
        ext_states = await asyncio.to_thread(
            self._extinguisher_monitor.evaluate, camera_id, frame, extinguishers, person_boxes
        )
        if not ext_states:
            return

        live_boxes: list[dict] = []
        for st in ext_states:
            state = st["state"]
            score = round(float(st.get("visibilityScore", 0.0)), 2)
            if state in ("VISIBLE", "RECOVERED"):
                label = f"{st['stationCode']} {state}"
                risk_level = "LOW_FLAME"
                sev = "LOW"
            elif state == "SUSPECTED_LOST":
                label = f"{st['stationCode']} BLOCKED ({st['elapsedSec']:.0f}s)"
                risk_level = "MEDIUM"
                sev = "MEDIUM"
            else:
                label = f"{st['stationCode']} VISIBILITY LOST"
                risk_level = "DANGER"
                sev = "HIGH"

            live_boxes.append(
                {
                    "label": label,
                    "modelSlug": "extinguisher-guard-v1",
                    "confidence": score,
                    "severity": sev,
                    "riskLevel": risk_level,
                    "bbox": st["bbox"],
                }
            )

        if live_boxes_sink is not None:
            live_boxes_sink.extend(live_boxes)
        else:
            try:
                await client.post(
                    f"{settings.api_base_url}/events/worker-live-boxes",
                    headers=headers,
                    json={
                        "organizationId": organization_id,
                        "cameraId": camera_id,
                        "detections": live_boxes,
                    },
                )
            except Exception:
                pass

        now = time.monotonic()
        for st in ext_states:
            if st["state"] != "VISIBILITY_LOST":
                continue

            key = (camera_id, f"ext:{st['stationId']}")
            last_ts = self._last_alert_at.get(key)
            if last_ts is not None and (now - last_ts) < self.alert_interval_sec:
                continue

            self._last_alert_at[key] = now
            severity = "LOW" if settings.shadow_mode else "HIGH"
            score = round(float(st.get("visibilityScore", 0.0)), 2)
            detections = [
                {
                    "label": f"{st['stationCode']} VISIBILITY LOST",
                    "modelSlug": "extinguisher-guard-v1",
                    "confidence": max(0.5, round(1.0 - score, 2)),
                    "severity": severity,
                    "riskLevel": "DANGER",
                    "bbox": st["bbox"],
                }
            ]
            raw_snap, annotated_snap = await asyncio.to_thread(
                save_rgb_snapshot, frame, camera_id, detections
            )
            snap_b64 = await asyncio.to_thread(_encode_snapshot_base64, annotated_snap)
            await asyncio.to_thread(_prune_old_snapshots)
            payload = {
                "organizationId": organization_id,
                "cameraId": camera_id,
                "modelId": model_id,
                "eventType": "extinguisher_missing",
                "severity": severity,
                "confidence": max(0.5, round(1.0 - score, 2)),
                "occurredAt": datetime.now(timezone.utc).isoformat(),
                "metadata": {
                    "source": "extinguisher_guard_monitor",
                    "stationCode": st["stationCode"],
                    "state": st["state"],
                    "elapsedSec": st["elapsedSec"],
                    "visibilityScore": st["visibilityScore"],
                    "riskLevel": "DANGER",
                    "detections": detections,
                },
                **(
                    {"snapshotKeyRaw": raw_snap, "snapshotKeyAnnotated": annotated_snap}
                    if raw_snap and annotated_snap
                    else {}
                ),
                **({"snapshotBase64": snap_b64} if snap_b64 else {}),
            }
            await client.post(f"{settings.api_base_url}/events/worker-ingest", headers=headers, json=payload)
            logger.warning(
                "EXTINGUISHER ALERT on camera %s (station=%s, state=%s, elapsed=%.1fs, score=%.2f, snapshot=%s)",
                camera_id,
                st["stationCode"],
                st["state"],
                st["elapsedSec"],
                st["visibilityScore"],
                annotated_snap,
            )

    def _detect_ppe_on_person_heads(
        self,
        frame: np.ndarray,
        person_boxes: list[dict],
        threshold: float,
    ) -> list[dict]:
        """Two-stage PPE: crop upper 40% head ROI of each verified person so gate lights/pillars never trigger."""
        fh, fw = frame.shape[:2]
        if fh == 0 or fw == 0 or not person_boxes:
            return []
        results: list[dict] = []
        for p in person_boxes:
            pb = p["bbox"]
            pw = max(0.0, pb["x2"] - pb["x1"])
            ph = max(0.0, pb["y2"] - pb["y1"])
            if pw <= 0.0 or ph <= 0.0:
                continue
            hx1 = max(0, int((pb["x1"] - 0.04 * pw) * fw))
            hx2 = min(fw, int((pb["x2"] + 0.04 * pw) * fw))
            hy1 = max(0, int((pb["y1"] - 0.04 * ph) * fh))
            hy2 = min(fh, int((pb["y1"] + 0.42 * ph) * fh))
            if (hx2 - hx1) < 16 or (hy2 - hy1) < 16:
                continue
            head_crop = frame[hy1:hy2, hx1:hx2]
            crop_hits = self._ppe.detect_classes(head_crop, {0, 1}, threshold, max_boxes=3)
            if not crop_hits:
                continue
            best = max(crop_hits, key=lambda d: d["confidence"])
            cb = best["bbox"]
            cw = (hx2 - hx1) / fw
            ch = (hy2 - hy1) / fh
            ox = hx1 / fw
            oy = hy1 / fh
            results.append(
                {
                    "label": best["label"],
                    "confidence": best["confidence"],
                    "bbox": {
                        "x1": round(max(0.0, min(1.0, ox + cb["x1"] * cw)), 4),
                        "y1": round(max(0.0, min(1.0, oy + cb["y1"] * ch)), 4),
                        "x2": round(max(0.0, min(1.0, ox + cb["x2"] * cw)), 4),
                        "y2": round(max(0.0, min(1.0, oy + cb["y2"] * ch)), 4),
                    },
                }
            )
        return results

    async def _run_ppe_check(
        self,
        client: httpx.AsyncClient,
        headers: dict[str, str],
        camera_id: str,
        organization_id: str,
        cfg: dict,
        frame: np.ndarray,
        person_boxes: list[dict] | None = None,
        exclusion_zones: list[dict] | None = None,
        live_boxes_sink: list[dict] | None = None,
    ) -> None:
        """Runs Two-Stage Person-Gated Helmet/PPE detector: With Helmet=Green live box, Without Helmet=Red alert."""
        now = time.monotonic()
        ckey = (camera_id, "ppe-safety-v1")
        if person_boxes is None and (now - self._last_coco_at.get(ckey, 0.0)) < 0.4:
            return
        self._last_coco_at[ckey] = now

        threshold = float(cfg.get("confidenceThreshold", 0.5))
        if person_boxes is not None:
            hits = await asyncio.to_thread(
                self._detect_ppe_on_person_heads, frame, person_boxes, threshold
            )
        else:
            raw_hits = await asyncio.to_thread(self._ppe.detect_classes, frame, {0, 1}, threshold)
            hits = [
                h
                for h in raw_hits
                if not (exclusion_zones and _box_in_exclusion(h["bbox"], exclusion_zones))
            ]

        detections = []
        violations = []
        for h in hits:
            is_violation = h["label"].lower().startswith("without")
            det = {
                "label": h["label"],
                "modelSlug": "ppe-safety-v1",
                "confidence": h["confidence"],
                "severity": "HIGH" if is_violation else "LOW",
                "riskLevel": "DANGER" if is_violation else "LOW_FLAME",
                "bbox": h["bbox"],
            }
            detections.append(det)
            if is_violation:
                violations.append(det)

        if live_boxes_sink is not None:
            live_boxes_sink.extend(detections)
        else:
            await client.post(
                f"{settings.api_base_url}/events/worker-live-boxes",
                headers=headers,
                json={
                    "organizationId": organization_id,
                    "cameraId": camera_id,
                    "detections": detections,
                },
            )

        if not violations:
            self._consecutive_hits[ckey] = 0
            return

        ppe_hits = self._consecutive_hits.get(ckey, 0) + 1
        self._consecutive_hits[ckey] = ppe_hits
        if ppe_hits < 2:
            return

        last_ts = self._last_alert_at.get(ckey)
        if last_ts is not None and (now - last_ts) < self.alert_interval_sec:
            return

        self._last_alert_at[ckey] = now
        severity = "LOW" if settings.shadow_mode else "HIGH"
        raw_snap, annotated_snap = await asyncio.to_thread(
            save_rgb_snapshot, frame, camera_id, violations
        )
        snap_b64 = await asyncio.to_thread(_encode_snapshot_base64, annotated_snap)
        await asyncio.to_thread(_prune_old_snapshots)
        payload = {
            "organizationId": organization_id,
            "cameraId": camera_id,
            "modelId": cfg["modelId"],
            "eventType": "ppe_no_helmet",
            "severity": severity,
            "confidence": max(v["confidence"] for v in violations),
            "occurredAt": datetime.now(timezone.utc).isoformat(),
            "metadata": {
                "source": "yolo26n_ppe_onnx",
                "riskLevel": "DANGER",
                "detections": violations,
            },
            **(
                {"snapshotKeyRaw": raw_snap, "snapshotKeyAnnotated": annotated_snap}
                if raw_snap and annotated_snap
                else {}
            ),
            **({"snapshotBase64": snap_b64} if snap_b64 else {}),
        }
        await client.post(f"{settings.api_base_url}/events/worker-ingest", headers=headers, json=payload)
        logger.warning("PPE NO-HELMET ALERT on camera %s (snapshot=%s)", camera_id, annotated_snap)
