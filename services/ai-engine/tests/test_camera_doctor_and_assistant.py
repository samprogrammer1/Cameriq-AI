import asyncio
import numpy as np
from app.camera_doctor.analyzer import CameraDoctorAnalyzer
from app.llm.assistant import AssistantQueryRequest, AssistantWorkflow


def test_camera_doctor_detects_dark_and_obstructed_frame() -> None:
    analyzer = CameraDoctorAnalyzer()
    dark_flat = np.zeros((720, 1280, 3), dtype=np.uint8)
    report = analyzer.analyze("cam-5", dark_flat)
    assert report.obstruction_detected is True
    assert report.night_visibility == "Poor"
    assert report.health_score < 50
    assert "Original footage is preserved untouched" in report.evidence_integrity_note


def test_assistant_filters_out_unauthorized_cameras() -> None:
    workflow = AssistantWorkflow()
    req = AssistantQueryRequest(
        organization_id="org-1",
        user_id="user-hr",
        query="What happened yesterday?",
        authorized_camera_ids=["cam-1"],
        verified_events=[
            {"id": "e1", "camera_id": "cam-1", "severity": "HIGH"},
            {"id": "e2", "camera_id": "cam-secret", "severity": "CRITICAL"},
        ],
    )
    res = asyncio.run(workflow.run(req))
    assert res.verified_event_count == 1
    assert res.citations == ["e1"]
