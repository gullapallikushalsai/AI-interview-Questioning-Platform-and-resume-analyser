from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.config import settings
from app.routers import auth, interview, results, resume

Base.metadata.create_all(bind=engine)

app = FastAPI(title="AI Interview Platform API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(interview.router)
app.include_router(results.router)
app.include_router(resume.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "groq_configured": bool(settings.GROQ_API_KEY)}
