from pydantic import BaseModel, Field
from app.models.base import DetectionResult


class Point(BaseModel):
    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)


class PolygonZone(BaseModel):
    name: str
    points: list[Point]


def point_in_polygon(px: float, py: float, polygon: list[Point]) -> bool:
    """Ray-casting algorithm for normalized [0..1] polygon containment."""
    if len(polygon) < 3:
        return False

    inside = False
    j = len(polygon) - 1
    for i in range(len(polygon)):
        xi, yi = polygon[i].x, polygon[i].y
        xj, yj = polygon[j].x, polygon[j].y
        intersects = ((yi > py) != (yj > py)) and (
            px < (xj - xi) * (py - yi) / ((yj - yi) or 1e-12) + xi
        )
        if intersects:
            inside = not inside
        j = i
    return inside


def filter_detections_by_zones(
    detections: list[DetectionResult],
    frame_width: int,
    frame_height: int,
    detection_zones: list[PolygonZone],
    exclusion_zones: list[PolygonZone],
) -> list[DetectionResult]:
    if frame_width <= 0 or frame_height <= 0:
        return []

    filtered: list[DetectionResult] = []
    for det in detections:
        cx = ((det.bbox.x1 + det.bbox.x2) / 2.0) / frame_width
        cy = ((det.bbox.y1 + det.bbox.y2) / 2.0) / frame_height

        if any(point_in_polygon(cx, cy, z.points) for z in exclusion_zones):
            continue

        if detection_zones and not any(point_in_polygon(cx, cy, z.points) for z in detection_zones):
            continue

        filtered.append(det)

    return filtered
