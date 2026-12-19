from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    app_name: str = "ClarityFlow API"
    frontend_origin: str = "http://localhost:5173"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:8766"

    @property
    def allowed_origins(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        if self.frontend_origin and self.frontend_origin not in origins:
            origins.insert(0, self.frontend_origin)
        return origins

settings = Settings()
