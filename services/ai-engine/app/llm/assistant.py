from typing import Any
from pydantic import BaseModel, Field
from app.llm.provider import get_llm_provider


class AssistantQueryRequest(BaseModel):
    organization_id: str
    user_id: str
    query: str
    authorized_camera_ids: list[str]
    verified_events: list[dict[str, Any]] = Field(default_factory=list)


class AssistantQueryResponse(BaseModel):
    answer: str
    provider: str
    verified_event_count: int
    scoped_camera_count: int
    citations: list[str]


class AssistantWorkflow:
    """Permission-scoped multi-step assistant workflow (never accesses unauthorized cameras)."""

    async def run(self, req: AssistantQueryRequest) -> AssistantQueryResponse:
        allowed_set = set(req.authorized_camera_ids)
        # Defense-in-depth: filter out any event whose camera_id is not in authorized_camera_ids
        scoped_events = [e for e in req.verified_events if e.get("camera_id") in allowed_set]

        critical_count = sum(1 for e in scoped_events if e.get("severity") == "CRITICAL")
        provider = get_llm_provider()

        answer = await provider.summarize(
            system_prompt="Summarize only verified events from authorized cameras.",
            user_prompt=req.query,
            context={
                "total_events": len(scoped_events),
                "authorized_camera_count": len(allowed_set),
                "critical_count": critical_count,
            },
        )

        return AssistantQueryResponse(
            answer=answer,
            provider=provider.provider_name,
            verified_event_count=len(scoped_events),
            scoped_camera_count=len(allowed_set),
            citations=[str(e.get("id")) for e in scoped_events[:10] if e.get("id")],
        )
