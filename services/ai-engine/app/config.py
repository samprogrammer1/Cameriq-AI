from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    service_name: str = "cameriq-ai-engine"
    environment: str = "development"
    simulation_mode: bool = False
    shadow_mode: bool = False
    redis_url: str = "redis://localhost:6379/0"
    api_base_url: str = "http://localhost:4000/api/v1"

    model_config = {"env_prefix": "AI_"}


settings = Settings()
