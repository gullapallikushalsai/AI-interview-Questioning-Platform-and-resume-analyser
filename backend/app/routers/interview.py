import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, groq_client, code_executor
from app.auth import get_current_user

router = APIRouter(prefix="/api/interview", tags=["interview"])

KNOWLEDGE_QUESTIONS_PER_ROUND1 = 5


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _get_owned_session(db: Session, session_id: int, user: models.User) -> models.InterviewSession:
    session = db.query(models.InterviewSession).filter(models.InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    if session.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your interview session.")
    return session


def _question_out(q: models.Question) -> schemas.QuestionOut:
    test_cases = json.loads(q.test_cases) if q.test_cases else []
    visible = [schemas.TestCaseOut(**tc) for tc in test_cases if not tc.get("hidden")]
    examples = json.loads(q.examples) if q.examples else []
    return schemas.QuestionOut(
        id=q.id,
        round_number=q.round_number,
        order_index=q.order_index,
        question_text=q.question_text,
        question_type=q.question_type,
        difficulty=q.difficulty,
        language=q.language,
        starter_code=q.starter_code,
        constraints=q.constraints,
        examples=[schemas.ExampleOut(**e) for e in examples] if examples else None,
        visible_test_cases=visible if visible else None,
    )


def _question_with_answer_out(q: models.Question) -> schemas.QuestionWithAnswerOut:
    base = _question_out(q).model_dump()
    base.update({
        "answer_text": q.answer.answer_text if q.answer else None,
        "score": q.answer.score if q.answer else None,
        "passed_tests": q.answer.passed_tests if q.answer else None,
        "total_tests": q.answer.total_tests if q.answer else None,
    })
    return schemas.QuestionWithAnswerOut(**base)


def _build_round1_questions(db: Session, session: models.InterviewSession):
    questions = []

    if session.num_coding_questions > 0:
        raw_coding = groq_client.generate_coding_questions(
            session.job_role, session.experience_level or "Mid-level",
            session.num_coding_questions, session.language,
        )
        for idx, q in enumerate(raw_coding):
            test_cases = q.get("test_cases", [])
            question = models.Question(
                session_id=session.id,
                round_number=1,
                order_index=idx,
                question_text=q.get("question_text", "Solve the given problem."),
                question_type="coding",
                difficulty=q.get("difficulty", "medium"),
                language=session.language,
                starter_code=code_executor.default_starter_code(session.language),
                test_cases=json.dumps(test_cases),
                constraints=q.get("constraints", ""),
                examples=json.dumps(q.get("examples", [])),
            )
            db.add(question)
            questions.append(question)

    raw_knowledge = groq_client.generate_knowledge_questions(
        session.job_role, session.experience_level or "Mid-level", KNOWLEDGE_QUESTIONS_PER_ROUND1
    )
    for idx, q in enumerate(raw_knowledge):
        question = models.Question(
            session_id=session.id,
            round_number=1,
            order_index=session.num_coding_questions + idx,
            question_text=q.get("question_text", "Describe your experience related to this role."),
            question_type="knowledge",
            difficulty=q.get("difficulty", "medium"),
        )
        db.add(question)
        questions.append(question)

    return questions


def _load_test_cases(q: models.Question, hidden_included: bool):
    test_cases = json.loads(q.test_cases) if q.test_cases else []
    if hidden_included:
        return test_cases
    return [tc for tc in test_cases if not tc.get("hidden")]


async def _run_against_tests(language: str, code: str, test_cases: list) -> list[schemas.TestCaseResult]:
    results = []
    for tc in test_cases:
        exec_result = await code_executor.run_code(language, code, stdin=tc.get("input", ""))
        actual = (exec_result.get("stdout") or "").strip()
        expected = (tc.get("expected_output") or "").strip()
        passed = (actual == expected) and not exec_result.get("error") and exec_result.get("exit_code", 0) == 0
        results.append(schemas.TestCaseResult(
            input=tc.get("input", ""),
            expected_output=expected,
            actual_output=actual if not exec_result.get("error") else (exec_result.get("error") or ""),
            passed=passed,
            hidden=tc.get("hidden", False),
            stderr=exec_result.get("stderr") or exec_result.get("error"),
        ))
    return results


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("/{session_id}", response_model=schemas.SessionStateResponse)
def get_session_state(
    session_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    session = _get_owned_session(db, session_id, user)
    questions = (
        db.query(models.Question)
        .filter(models.Question.session_id == session.id)
        .order_by(models.Question.round_number, models.Question.order_index)
        .all()
    )

    round1 = [_question_with_answer_out(q) for q in questions if q.round_number == 1]
    round2 = [_question_with_answer_out(q) for q in questions if q.round_number == 2]

    return schemas.SessionStateResponse(
        session_id=session.id,
        job_role=session.job_role,
        experience_level=session.experience_level,
        status=session.status,
        current_round=session.current_round,
        language=session.language,
        round1_questions=round1,
        round2_questions=round2,
    )


@router.post("/start", response_model=schemas.StartInterviewResponse)
def start_interview(
    payload: schemas.StartInterviewRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    session = models.InterviewSession(
        user_id=user.id,
        job_role=payload.job_role,
        experience_level=payload.experience_level,
        language=payload.language,
        num_coding_questions=payload.num_coding_questions,
        status="in_progress",
        current_round=1,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    questions = _build_round1_questions(db, session)
    db.commit()
    for q in questions:
        db.refresh(q)

    return schemas.StartInterviewResponse(
        session_id=session.id,
        job_role=session.job_role,
        round=1,
        questions=[_question_out(q) for q in questions],
    )


@router.post("/{session_id}/round2", response_model=schemas.StartRound2Response)
def start_round2(
    session_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    session = _get_owned_session(db, session_id, user)

    raw_questions = groq_client.generate_round2_questions(session.job_role, session.experience_level or "Mid-level")

    questions = []
    for idx, q in enumerate(raw_questions):
        question = models.Question(
            session_id=session.id,
            round_number=2,
            order_index=idx,
            question_text=q.get("question_text", "Tell me about yourself."),
            question_type=q.get("question_type", "personal"),
            difficulty=q.get("difficulty", "medium"),
        )
        db.add(question)
        questions.append(question)

    session.current_round = 2
    session.status = "round1_done"
    db.commit()
    for q in questions:
        db.refresh(q)

    return schemas.StartRound2Response(
        session_id=session.id,
        round=2,
        questions=[_question_out(q) for q in questions],
    )


@router.post("/answer", response_model=schemas.SubmitAnswerResponse)
def submit_answer(
    payload: schemas.SubmitAnswerRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    question = db.query(models.Question).filter(models.Question.id == payload.question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found.")

    session = db.query(models.InterviewSession).filter(models.InterviewSession.id == question.session_id).first()
    if session.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your interview session.")

    result = groq_client.evaluate_answer(
        question.question_text, question.question_type, payload.answer_text, session.job_role
    )

    existing = db.query(models.Answer).filter(models.Answer.question_id == question.id).first()
    if existing:
        existing.answer_text = payload.answer_text
        existing.input_mode = payload.input_mode
        existing.score = result["score"]
        existing.feedback = result["feedback"]
    else:
        existing = models.Answer(
            question_id=question.id,
            answer_text=payload.answer_text,
            input_mode=payload.input_mode,
            score=result["score"],
            feedback=result["feedback"],
        )
        db.add(existing)
    db.commit()

    return schemas.SubmitAnswerResponse(
        question_id=question.id, score=result["score"], feedback=result["feedback"]
    )


@router.post("/code/run", response_model=schemas.CodeRunResponse)
async def run_code(
    payload: schemas.CodeRunRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    question = db.query(models.Question).filter(models.Question.id == payload.question_id).first()
    if not question or question.question_type != "coding":
        raise HTTPException(status_code=404, detail="Coding question not found.")
    session = db.query(models.InterviewSession).filter(models.InterviewSession.id == question.session_id).first()
    if session.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your interview session.")

    visible_cases = _load_test_cases(question, hidden_included=False)
    results = await _run_against_tests(payload.language, payload.code, visible_cases)
    passed = sum(1 for r in results if r.passed)

    return schemas.CodeRunResponse(results=results, passed_count=passed, total_count=len(results))


@router.post("/code/submit", response_model=schemas.CodeSubmitResponse)
async def submit_code(
    payload: schemas.CodeRunRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    question = db.query(models.Question).filter(models.Question.id == payload.question_id).first()
    if not question or question.question_type != "coding":
        raise HTTPException(status_code=404, detail="Coding question not found.")
    session = db.query(models.InterviewSession).filter(models.InterviewSession.id == question.session_id).first()
    if session.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your interview session.")

    all_cases = _load_test_cases(question, hidden_included=True)
    results = await _run_against_tests(payload.language, payload.code, all_cases) if all_cases else []
    passed = sum(1 for r in results if r.passed)
    total = len(results) if results else 1
    score = round((passed / total) * 10, 2) if results else 0.0

    feedback = groq_client.review_code_quality(
        question.question_text, payload.code, payload.language, passed, total, session.job_role
    )

    existing = db.query(models.Answer).filter(models.Answer.question_id == question.id).first()
    if existing:
        existing.answer_text = payload.code
        existing.input_mode = "code"
        existing.score = score
        existing.feedback = feedback
        existing.passed_tests = passed
        existing.total_tests = total
    else:
        existing = models.Answer(
            question_id=question.id,
            answer_text=payload.code,
            input_mode="code",
            score=score,
            feedback=feedback,
            passed_tests=passed,
            total_tests=total,
        )
        db.add(existing)
    db.commit()

    return schemas.CodeSubmitResponse(
        question_id=question.id, score=score, passed_tests=passed, total_tests=total,
        feedback=feedback, results=results,
    )


@router.post("/{session_id}/integrity", status_code=204)
def report_integrity(
    session_id: int,
    payload: schemas.IntegrityReport,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    session = _get_owned_session(db, session_id, user)
    session.tab_switch_count += payload.tab_switch_count
    session.paste_attempt_count += payload.paste_attempt_count
    if session.tab_switch_count >= 1 or session.paste_attempt_count >= 1:
        session.integrity_flag = True
    db.commit()
    return None


@router.post("/{session_id}/finish", response_model=schemas.FinishInterviewResponse)
def finish_interview(
    session_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    session = _get_owned_session(db, session_id, user)
    questions = db.query(models.Question).filter(models.Question.session_id == session.id).all()

    qa_pairs = []
    round1_scores, round2_scores = [], []
    for q in questions:
        ans = q.answer
        score = ans.score if ans else 0.0
        qa_pairs.append({
            "round_number": q.round_number,
            "question_text": q.question_text,
            "question_type": q.question_type,
            "answer_text": ans.answer_text if ans else "",
            "score": score,
        })
        if q.round_number == 1:
            round1_scores.append(score)
        else:
            round2_scores.append(score)

    round1_avg = round(sum(round1_scores) / len(round1_scores), 2) if round1_scores else 0.0
    round2_avg = round(sum(round2_scores) / len(round2_scores), 2) if round2_scores else 0.0
    overall = round((round1_avg + round2_avg) / 2, 2) if (round1_scores or round2_scores) else 0.0

    summary = groq_client.generate_final_summary(session.job_role, qa_pairs)

    session.round1_score = round1_avg
    session.round2_score = round2_avg
    session.overall_score = overall
    session.strengths = "\n".join(summary.get("strengths", []))
    session.weaknesses = "\n".join(summary.get("weaknesses", []))
    session.recommendation = summary.get("recommendation", "")
    session.status = "completed"
    session.completed_at = datetime.utcnow()
    db.commit()

    return schemas.FinishInterviewResponse(
        session_id=session.id,
        overall_score=overall,
        round1_score=round1_avg,
        round2_score=round2_avg,
        strengths=summary.get("strengths", []),
        weaknesses=summary.get("weaknesses", []),
        recommendation=summary.get("recommendation", ""),
    )
