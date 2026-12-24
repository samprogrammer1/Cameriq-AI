from dataclasses import dataclass
from typing import Literal
import numpy as np


def detect_yellow_line_ratio(frame: np.ndarray) -> float:
    """Identifies yellow floor markings using RGB chromaticity segmentation."""
    if frame.size == 0:
        return 0.0
    r = frame[:, :, 0].astype(np.int16)
    g = frame[:, :, 1].astype(np.int16)
    b = frame[:, :, 2].astype(np.int16)
    yellow_mask = (r > 160) & (g > 140) & (b < 105) & (np.abs(r - g) < 55)
    return round(float(yellow_mask.mean()), 4)


@dataclass
class TrackedObstruction:
    first_seen_ts: float
    last_seen_ts: float
    confirmed: bool = False


class ObstructionStateMachine:
    """
    Time-based obstruction engine with occlusion grace period.
    Prevents resetting duration timers on brief camera glitches or pass-through occlusions.
    """

    def __init__(
        self,
        max_duration_sec: float = 300.0,
        occlusion_grace_sec: float = 20.0,
        min_overlap_pct: float = 30.0,
    ) -> None:
        self.max_duration_sec = max_duration_sec
        self.occlusion_grace_sec = occlusion_grace_sec
        self.min_overlap_pct = min_overlap_pct
        self._active: dict[tuple[str, str], TrackedObstruction] = {}

    def update(
        self,
        zone_id: str,
        tracker_id: str,
        overlap_pct: float,
        timestamp_sec: float,
    ) -> Literal[
        "CLEAR",
        "zone.obstruction_started",
        "OCCUPIED_MONITORING",
        "OCCLUDED_GRACE",
        "zone.obstruction_confirmed",
        "zone.obstruction_cleared",
    ]:
        key = (zone_id, tracker_id)
        entry = self._active.get(key)

        if overlap_pct >= self.min_overlap_pct:
            if entry is None:
                self._active[key] = TrackedObstruction(
                    first_seen_ts=timestamp_sec,
                    last_seen_ts=timestamp_sec,
                    confirmed=False,
                )
                return "zone.obstruction_started"

            entry.last_seen_ts = timestamp_sec
            duration = timestamp_sec - entry.first_seen_ts
            if not entry.confirmed and duration >= self.max_duration_sec:
                entry.confirmed = True
                return "zone.obstruction_confirmed"
            return "OCCUPIED_MONITORING"

        # Object not overlapping right now
        if entry is None:
            return "CLEAR"

        gap = timestamp_sec - entry.last_seen_ts
        if gap <= self.occlusion_grace_sec:
            return "OCCLUDED_GRACE"

        del self._active[key]
        return "zone.obstruction_cleared"
