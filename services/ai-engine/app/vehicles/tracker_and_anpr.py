from dataclasses import dataclass
from typing import Literal
import numpy as np


@dataclass(frozen=True)
class Point2D:
    x: float
    y: float


@dataclass(frozen=True)
class GateLine:
    start: Point2D
    end: Point2D


def _side(p: Point2D, a: Point2D, b: Point2D) -> float:
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)


def check_line_crossing(
    prev_pt: Point2D,
    curr_pt: Point2D,
    line: GateLine,
) -> Literal["ENTRY", "EXIT"] | None:
    """Detects virtual gate line crossing using signed cross-product orientation."""
    s1 = _side(prev_pt, line.start, line.end)
    s2 = _side(curr_pt, line.start, line.end)

    if s1 == 0 or s2 == 0 or (s1 > 0 and s2 > 0) or (s1 < 0 and s2 < 0):
        return None

    return "ENTRY" if s1 < 0 < s2 else "EXIT"


class VehicleTrackerDeduplicator:
    def __init__(self, cooldown_sec: float = 60.0) -> None:
        self.cooldown_sec = cooldown_sec
        self._last_seen: dict[tuple[str, str], float] = {}

    def should_emit(self, tracker_id: str, direction: str, timestamp_sec: float) -> bool:
        key = (tracker_id, direction)
        prev = self._last_seen.get(key)
        if prev is not None and (timestamp_sec - prev) < self.cooldown_sec:
            return False
        self._last_seen[key] = timestamp_sec
        return True


class AnprOcrEngine:
    """PaddleOCR wrapper with strict confidence gating (never fabricates plate characters)."""

    def __init__(self, min_confidence: float = 0.6) -> None:
        self.min_confidence = min_confidence
        self._ocr = None
        try:
            from paddleocr import PaddleOCR  # type: ignore

            self._ocr = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
        except ImportError:
            self._ocr = None

    def read_plate(self, plate_crop: np.ndarray) -> tuple[str | None, float, bool]:
        if self._ocr is None or plate_crop.size == 0:
            return None, 0.0, False

        result = self._ocr.ocr(plate_crop, cls=True)
        if not result or not result[0]:
            return None, 0.0, False

        best_text, best_conf = "", 0.0
        for line in result[0]:
            text, conf = line[1]
            if float(conf) > best_conf:
                best_text = str(text).replace(" ", "").upper()
                best_conf = float(conf)

        verified = best_conf >= self.min_confidence
        return (best_text or None), best_conf, verified
