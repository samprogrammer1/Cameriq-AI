from typing import Literal


ExtinguisherVisualState = Literal[
    "PRESENT_VISIBLE",
    "PARTIALLY_OBSCURED",
    "COMPLETELY_OBSCURED",
    "MISSING",
    "CAMERA_UNAVAILABLE",
]


class ExtinguisherStateMachine:
    """
    Evaluates fire extinguisher presence, visibility, and front access clearance.
    Enforces Camera Health Gate: never reports MISSING when camera is offline/obstructed.
    """

    def __init__(self, missing_threshold_sec: float = 120.0) -> None:
        self.missing_threshold_sec = missing_threshold_sec
        self._missing_since: dict[str, float] = {}

    def evaluate(
        self,
        station_code: str,
        camera_online: bool,
        camera_obstructed: bool,
        extinguisher_detected: bool,
        visibility_ratio: float,
        access_blocked: bool,
        timestamp_sec: float,
    ) -> dict[str, object]:
        if not camera_online or camera_obstructed:
            return {
                "station_code": station_code,
                "status": "CAMERA_UNAVAILABLE",
                "event": "extinguisher.camera_unavailable",
                "access_blocked": False,
            }

        if extinguisher_detected:
            self._missing_since.pop(station_code, None)
            if visibility_ratio < 0.25:
                return {
                    "station_code": station_code,
                    "status": "COMPLETELY_OBSCURED",
                    "event": "extinguisher.visibility_obstructed",
                    "access_blocked": access_blocked,
                }
            if visibility_ratio < 0.70:
                return {
                    "station_code": station_code,
                    "status": "PARTIALLY_OBSCURED",
                    "event": "extinguisher.visibility_obstructed",
                    "access_blocked": access_blocked,
                }
            return {
                "station_code": station_code,
                "status": "PRESENT_VISIBLE",
                "event": "extinguisher.access_blocked" if access_blocked else "extinguisher.detected",
                "access_blocked": access_blocked,
            }

        # Extinguisher not detected while camera is healthy
        started = self._missing_since.setdefault(station_code, timestamp_sec)
        elapsed = timestamp_sec - started
        if elapsed >= self.missing_threshold_sec:
            return {
                "station_code": station_code,
                "status": "MISSING",
                "event": "extinguisher.missing",
                "missing_duration_sec": round(elapsed, 1),
                "access_blocked": access_blocked,
            }

        return {
            "station_code": station_code,
            "status": "PRESENT_VISIBLE",
            "event": "extinguisher.missing_pending",
            "missing_duration_sec": round(elapsed, 1),
            "access_blocked": access_blocked,
        }


class ExtinguisherLocationTracker:
    """
    Phase 2 Advanced Feature: Cross-camera wrong-location detection.
    Associates a MISSING station on Camera A with an unassigned extinguisher
    appearing on Camera B.
    """

    def check_wrong_location(
        self,
        missing_stations: list[dict[str, str]],
        unassigned_detections: list[dict[str, str]],
    ) -> list[dict[str, str]]:
        alerts: list[dict[str, str]] = []
        if not missing_stations or not unassigned_detections:
            return alerts

        for missing in missing_stations:
            for det in unassigned_detections:
                if det.get("camera_id") != missing.get("camera_id"):
                    alerts.append(
                        {
                            "event": "extinguisher.wrong_location",
                            "station_code": missing["station_code"],
                            "original_camera_id": missing["camera_id"],
                            "detected_camera_id": det["camera_id"],
                        }
                    )
        return alerts
