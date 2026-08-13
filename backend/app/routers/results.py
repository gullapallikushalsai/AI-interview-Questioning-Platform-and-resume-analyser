from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas
from app.auth import get_current_user

router = APIRouter(prefix="/api/results", tags=["results"])


@router.get("/dashboard", response_model=schemas.DashboardStats)
def dashboard(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    sessions = (
        db.query(models.InterviewSession)
        .filter(models.InterviewSession.user_id == user.id)
        .order_by(models.InterviewSession.started_at.desc())
        .all()
    )
    completed = [s for s in sessions if s.overall_score is not None]
    avg = round(sum(s.overall_score for s in completed) / len(completed), 2) if completed else 0.0
    best = round(max((s.overall_score for s in completed), default=0.0), 2)

    return schemas.DashboardStats(
        total_interviews=len(sessions),
        average_score=avg,
        best_score=best,
        sessions=[schemas.SessionSummary.model_validate(s) for s in sessions],
    )


@router.get("/{session_id}", response_model=schemas.SessionDetail)
def session_detail(session_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    session = db.query(models.InterviewSession).filter(models.InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    if session.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your interview session.")

    questions = (
        db.query(models.Question)
        .filter(models.Question.session_id == session.id)
        .order_by(models.Question.round_number, models.Question.order_index)
        .all()
    )
    qa = [
        schemas.QAItem(
            round_number=q.round_number,
            question_text=q.question_text,
            question_type=q.question_type,
            answer_text=q.answer.answer_text if q.answer else None,
            score=q.answer.score if q.answer else None,
            feedback=q.answer.feedback if q.answer else None,
        )
        for q in questions
    ]

    data = schemas.SessionDetail(
        id=session.id,
        job_role=session.job_role,
        experience_level=session.experience_level,
        status=session.status,
        overall_score=session.overall_score,
        round1_score=session.round1_score,
        round2_score=session.round2_score,
        started_at=session.started_at,
        completed_at=session.completed_at,
        strengths=session.strengths,
        weaknesses=session.weaknesses,
        recommendation=session.recommendation,
        tab_switch_count=session.tab_switch_count,
        paste_attempt_count=session.paste_attempt_count,
        integrity_flag=session.integrity_flag,
        qa=qa,
    )
    return data
