from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field


# ---------- Auth ----------

class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=100)
    job_role: Optional[str] = None
    experience_level: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    job_role: Optional[str] = None
    experience_level: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Interview ----------

class StartInterviewRequest(BaseModel):
    job_role: str = Field(min_length=2, max_length=150)
    experience_level: str = "Mid-level"
    num_coding_questions: int = Field(default=2, ge=0, le=6)
    language: str = "python"


class TestCaseOut(BaseModel):
    input: str
    expected_output: str
    hidden: bool = False


class ExampleOut(BaseModel):
    input: str
    output: str
    explanation: Optional[str] = None


class QuestionOut(BaseModel):
    id: int
    round_number: int
    order_index: int
    question_text: str
    question_type: str
    difficulty: Optional[str] = None
    language: Optional[str] = None
    starter_code: Optional[str] = None
    constraints: Optional[str] = None
    examples: Optional[List[ExampleOut]] = None
    visible_test_cases: Optional[List[TestCaseOut]] = None

    class Config:
        from_attributes = True


class QuestionWithAnswerOut(QuestionOut):
    answer_text: Optional[str] = None
    score: Optional[float] = None
    passed_tests: Optional[int] = None
    total_tests: Optional[int] = None


class SessionStateResponse(BaseModel):
    session_id: int
    job_role: str
    experience_level: Optional[str]
    status: str
    current_round: int
    language: str
    round1_questions: List[QuestionWithAnswerOut]
    round2_questions: List[QuestionWithAnswerOut]


class CodeRunRequest(BaseModel):
    question_id: int
    code: str
    language: str


class TestCaseResult(BaseModel):
    input: str
    expected_output: str
    actual_output: str
    passed: bool
    hidden: bool = False
    stderr: Optional[str] = None


class CodeRunResponse(BaseModel):
    results: List[TestCaseResult]
    passed_count: int
    total_count: int


class CodeSubmitResponse(BaseModel):
    question_id: int
    score: float
    passed_tests: int
    total_tests: int
    feedback: str
    results: List[TestCaseResult]


class StartInterviewResponse(BaseModel):
    session_id: int
    job_role: str
    round: int
    questions: List[QuestionOut]


class SubmitAnswerRequest(BaseModel):
    question_id: int
    answer_text: str
    input_mode: str = "text"  # text | voice


class SubmitAnswerResponse(BaseModel):
    question_id: int
    score: float
    feedback: str


class StartRound2Response(BaseModel):
    session_id: int
    round: int
    questions: List[QuestionOut]


class FinishInterviewResponse(BaseModel):
    session_id: int
    overall_score: float
    round1_score: float
    round2_score: float
    strengths: List[str]
    weaknesses: List[str]
    recommendation: str


class IntegrityReport(BaseModel):
    tab_switch_count: int = 0
    paste_attempt_count: int = 0


class QAItem(BaseModel):
    round_number: int
    question_text: str
    question_type: str
    answer_text: Optional[str]
    score: Optional[float]
    feedback: Optional[str]


class SessionSummary(BaseModel):
    id: int
    job_role: str
    experience_level: Optional[str]
    status: str
    overall_score: Optional[float]
    round1_score: Optional[float]
    round2_score: Optional[float]
    started_at: datetime
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True


class SessionDetail(SessionSummary):
    strengths: Optional[str]
    weaknesses: Optional[str]
    recommendation: Optional[str]
    tab_switch_count: int
    paste_attempt_count: int
    integrity_flag: bool
    qa: List[QAItem]


class DashboardStats(BaseModel):
    total_interviews: int
    average_score: float
    best_score: float
    sessions: List[SessionSummary]


# ---------- Resume Analyzer ----------

class LearningPathItem(BaseModel):
    skill: str
    why_it_matters: str
    how_to_learn: str


class ResumeAnalysisResult(BaseModel):
    id: int
    file_name: Optional[str]
    target_role: str
    match_score: float
    matched_skills: List[str]
    missing_skills: List[str]
    learning_path: List[LearningPathItem]
    resume_tips: List[str]
    career_advice: str
    suggested_next_roles: List[str]
    created_at: datetime

    class Config:
        from_attributes = True


class ResumeAnalysisSummary(BaseModel):
    id: int
    file_name: Optional[str]
    target_role: str
    match_score: Optional[float]
    created_at: datetime

    class Config:
        from_attributes = True
