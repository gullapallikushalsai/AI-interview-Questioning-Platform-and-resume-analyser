from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Text, DateTime, ForeignKey, Boolean
)
from sqlalchemy.orm import relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    job_role = Column(String(150), nullable=True)
    experience_level = Column(String(50), nullable=True)  # Fresher / Mid / Senior
    created_at = Column(DateTime, default=datetime.utcnow)

    sessions = relationship("InterviewSession", back_populates="user", cascade="all, delete-orphan")


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_role = Column(String(150), nullable=False)
    experience_level = Column(String(50), nullable=True)
    language = Column(String(30), default="python")
    num_coding_questions = Column(Integer, default=2)
    status = Column(String(30), default="in_progress")  # in_progress, round1_done, completed
    current_round = Column(Integer, default=1)
    overall_score = Column(Float, nullable=True)
    round1_score = Column(Float, nullable=True)
    round2_score = Column(Float, nullable=True)
    strengths = Column(Text, nullable=True)
    weaknesses = Column(Text, nullable=True)
    recommendation = Column(Text, nullable=True)
    tab_switch_count = Column(Integer, default=0)
    paste_attempt_count = Column(Integer, default=0)
    integrity_flag = Column(Boolean, default=False)
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="sessions")
    questions = relationship("Question", back_populates="session", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("interview_sessions.id"), nullable=False)
    round_number = Column(Integer, nullable=False)  # 1 or 2
    order_index = Column(Integer, nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(String(30), nullable=False)  # coding, knowledge, personal, job_related
    difficulty = Column(String(20), nullable=True)  # easy, medium, hard

    # -- coding-question specific fields (null for non-coding questions) --
    language = Column(String(30), nullable=True)
    starter_code = Column(Text, nullable=True)
    test_cases = Column(Text, nullable=True)  # JSON list of {input, expected_output, hidden}
    constraints = Column(Text, nullable=True)
    examples = Column(Text, nullable=True)  # JSON list of {input, output, explanation}

    session = relationship("InterviewSession", back_populates="questions")
    answer = relationship("Answer", back_populates="question", uselist=False, cascade="all, delete-orphan")


class Answer(Base):
    __tablename__ = "answers"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("questions.id"), nullable=False)
    answer_text = Column(Text, nullable=True)
    input_mode = Column(String(20), default="text")  # text, voice, or code
    score = Column(Float, nullable=True)
    feedback = Column(Text, nullable=True)
    passed_tests = Column(Integer, nullable=True)
    total_tests = Column(Integer, nullable=True)
    answered_at = Column(DateTime, default=datetime.utcnow)

    question = relationship("Question", back_populates="answer")


class ResumeAnalysis(Base):
    __tablename__ = "resume_analyses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    file_name = Column(String(255), nullable=True)
    target_role = Column(String(150), nullable=False)
    match_score = Column(Float, nullable=True)
    matched_skills = Column(Text, nullable=True)       # JSON-encoded list
    missing_skills = Column(Text, nullable=True)        # JSON-encoded list
    learning_path = Column(Text, nullable=True)         # JSON-encoded list of {skill, why, resources}
    resume_tips = Column(Text, nullable=True)            # JSON-encoded list
    career_advice = Column(Text, nullable=True)
    suggested_next_roles = Column(Text, nullable=True)  # JSON-encoded list
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User")
