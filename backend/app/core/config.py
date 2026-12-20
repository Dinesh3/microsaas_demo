from typing import List, Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_NAME: str = "AI Business Operations Agent"
    DATABASE_URL: str = "sqlite:///./microsaas.db"
    SECRET_KEY: str = "insecure-dev-key-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    FIRST_ADMIN_EMAIL: str = "admin@example.com"
    FIRST_ADMIN_PASSWORD: str = "Admin@12345"
    FIRST_ADMIN_NAME: str = "Business Owner"

    BACKEND_CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.1-flash-lite"
    ENVIRONMENT: Literal["development", "test", "production"] = "development"

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.BACKEND_CORS_ORIGINS.split(",") if o.strip()]

    @model_validator(mode="after")
    def validate_production_secrets(self):
        if self.ENVIRONMENT == "production":
            if len(self.SECRET_KEY) < 32 or self.SECRET_KEY in {
                "insecure-dev-key-change-me",
                "change-this-to-a-long-random-string",
            }:
                raise ValueError("Production SECRET_KEY must be a unique value of at least 32 characters")
            if len(self.FIRST_ADMIN_PASSWORD) < 12 or self.FIRST_ADMIN_PASSWORD == "Admin@12345":
                raise ValueError("Production FIRST_ADMIN_PASSWORD must be at least 12 characters and not the development default")
        return self

    class Config:
        env_file = ".env"


settings = Settings()
