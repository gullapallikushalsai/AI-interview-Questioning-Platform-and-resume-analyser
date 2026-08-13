import json
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, groq_client
from app.auth import get_current_user

router = APIRouter(prefix="/api/resume", tags=["resume"])

ALLOWED_EXTENSIONS = {"pdf", "docx", "txt"}
MAX_FILE_SIZE_MB = 8


def _extract_text(filename: str, content: bytes) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext == "pdf":
        try:
            from pypdf import PdfReader
            reader = PdfReader(BytesIO(content))
            text = "\n".join((page.extract_text() or "") for page in reader.pages)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Couldn't read this PDF: {e}")
    elif ext == "docx":
        try:
            import docx
            document = docx.Document(BytesIO(content))
            text = "\n".join(p.text for p in document.paragraphs)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Couldn't read this DOCX: {e}")
    elif ext == "txt":
        text = content.decode("utf-8", errors="ignore")
    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Please upload a .pdf, .docx, or .txt resume.",
        )

    text = text.strip()
    if len(text) < 40:
        raise HTTPException(
            status_code=422,
            detail="Couldn't extract enough text from this file. If it's a scanned/image PDF, try a text-based export instead.",
        )
    return text


@router.post("/analyze", response_model=schemas.ResumeAnalysisResult)
async def analyze_resume(
    target_role: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    if not target_role.strip():
        raise HTTPException(status_code=400, detail="Please provide a target job role.")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File too large. Max size is {MAX_FILE_SIZE_MB}MB.")

    resume_text = _extract_text(file.filename or "resume.txt", content)
    result = groq_client.analyze_resume(resume_text, target_role)

    record = models.ResumeAnalysis(
        user_id=user.id,
        file_name=file.filename,
        target_role=target_role,
        match_score=result.get("match_score", 0.0),
        matched_skills=json.dumps(result.get("matched_skills", [])),
        missing_skills=json.dumps(result.get("missing_skills", [])),
        learning_path=json.dumps(result.get("learning_path", [])),
        resume_tips=json.dumps(result.get("resume_tips", [])),
        career_advice=result.get("career_advice", ""),
        suggested_next_roles=json.dumps(result.get("suggested_next_roles", [])),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return _to_result(record)


@router.get("/history", response_model=list[schemas.ResumeAnalysisSummary])
def resume_history(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    records = (
        db.query(models.ResumeAnalysis)
        .filter(models.ResumeAnalysis.user_id == user.id)
        .order_by(models.ResumeAnalysis.created_at.desc())
        .all()
    )
    return [schemas.ResumeAnalysisSummary.model_validate(r) for r in records]


@router.get("/{analysis_id}", response_model=schemas.ResumeAnalysisResult)
def get_resume_analysis(analysis_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    record = db.query(models.ResumeAnalysis).filter(models.ResumeAnalysis.id == analysis_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    if record.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your resume analysis.")
    return _to_result(record)


def _to_result(record: models.ResumeAnalysis) -> schemas.ResumeAnalysisResult:
    return schemas.ResumeAnalysisResult(
        id=record.id,
        file_name=record.file_name,
        target_role=record.target_role,
        match_score=record.match_score or 0.0,
        matched_skills=json.loads(record.matched_skills or "[]"),
        missing_skills=json.loads(record.missing_skills or "[]"),
        learning_path=json.loads(record.learning_path or "[]"),
        resume_tips=json.loads(record.resume_tips or "[]"),
        career_advice=record.career_advice or "",
        suggested_next_roles=json.loads(record.suggested_next_roles or "[]"),
        created_at=record.created_at,
    )
