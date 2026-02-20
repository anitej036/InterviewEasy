from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    secret_key: str
    access_token_expire_minutes: int = 480
    upload_dir: str = "./uploads"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    project_name: str = "InterviewEasy"
    anthropic_api_key: str = ""
    llm_analysis_model: str = "claude-haiku-4-5-20251001"
    llm_review_model: str = "claude-sonnet-4-6"

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
