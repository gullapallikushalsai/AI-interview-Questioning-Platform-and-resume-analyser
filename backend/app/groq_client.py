"""
Thin wrapper around the Groq API used to:
  1. Generate role-specific interview questions (Round 1 - technical, Round 2 - HR/behavioral)
  2. Evaluate a candidate's answer and produce a score + feedback
  3. Produce a final summary (strengths / weaknesses / recommendation)

All calls ask the model to respond with strict JSON so the backend can
parse deterministically. If the API key is missing or a call fails, we
fall back to sensible offline defaults so the app never hard-crashes.
"""
import json
import re
from typing import List, Dict, Any

from groq import Groq
from app.config import settings

_client = Groq(api_key=settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None


def _extract_json(text: str):
    """Groq models occasionally wrap JSON in prose or code fences - strip that."""
    text = text.strip()
    text = re.sub(r"^```(json)?", "", text).strip()
    text = re.sub(r"```$", "", text).strip()
    match = re.search(r"(\[.*\]|\{.*\})", text, re.DOTALL)
    if match:
        text = match.group(1)
    return json.loads(text)


def _chat(system: str, user: str, temperature: float = 0.7) -> str:
    if _client is None:
        raise RuntimeError("GROQ_API_KEY is not configured on the server (.env)")
    completion = _client.chat.completions.create(
        model=settings.GROQ_MODEL,
        temperature=temperature,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    )
    return completion.choices[0].message.content


# ---------------------------------------------------------------------------
# Round 1: Technical round (coding + role knowledge)
# ---------------------------------------------------------------------------

def generate_coding_questions(job_role: str, experience_level: str, count: int, language: str) -> List[Dict[str, Any]]:
    system = (
        "You are a principal engineer who writes assessment-platform coding questions "
        "(like the coding rounds on Amazon/HackerRank OA style assessments). "
        "You design questions with unambiguous, deterministic test cases. "
        "Always respond with ONLY valid JSON, no prose, no markdown fences."
    )
    user = f"""
Create exactly {count} DSA/coding interview questions for a "{job_role}" candidate at
"{experience_level}" level, to be solved in {language}.

Each question must be a self-contained programming problem (like a LeetCode/HackerRank problem):
clear input format, clear output format, and deterministic test cases where the program reads
input from STDIN and prints the answer to STDOUT.

Return ONLY a JSON array of exactly {count} objects, each shaped exactly like:
{{
  "title": "short title",
  "question_text": "full problem statement including what the program should read from stdin and print to stdout",
  "constraints": "constraints as a short string, e.g. '1 <= n <= 10^5'",
  "difficulty": "easy" | "medium" | "hard",
  "examples": [
    {{"input": "stdin text for this example", "output": "expected stdout text", "explanation": "short explanation"}}
  ],
  "test_cases": [
    {{"input": "stdin text", "expected_output": "expected stdout text (exact match)", "hidden": false}},
    {{"input": "stdin text", "expected_output": "expected stdout text (exact match)", "hidden": true}}
  ]
}}

Rules:
- Include exactly 2 example test cases (hidden: false) that also appear as the first 2 entries of test_cases.
- Include 4-6 total test_cases per question (2 visible/example + 2-4 hidden), covering edge cases.
- expected_output must be EXACT text the program should print (trailing newline not required to match).
- Vary difficulty across the {count} questions (mix of easy/medium/hard, harder for senior level).
- Keep problems solvable within ~15-20 minutes and self-contained (no external libraries beyond
  the standard library of {language}).
"""
    try:
        raw = _chat(system, user, temperature=0.75)
        data = _extract_json(raw)
        if isinstance(data, list) and len(data) > 0:
            return data[:count]
    except Exception:
        pass
    return _fallback_coding_questions(job_role, count, language)


def generate_knowledge_questions(job_role: str, experience_level: str, count: int) -> List[Dict[str, Any]]:
    system = (
        "You are a senior technical interviewer at a top tech company. "
        "You design sharp, role-specific interview questions. "
        "Always respond with ONLY valid JSON, no prose, no markdown fences."
    )
    user = f"""
Create exactly {count} Round-1 conceptual/technical-knowledge interview questions for a candidate
applying for the role: "{job_role}" at experience level: "{experience_level}".

Questions must be specific to the tools, frameworks, languages, or domain concepts used in this
role (not generic). Vary difficulty across "easy", "medium", "hard".

Return ONLY a JSON array of exactly {count} objects shaped like:
{{"question_text": "...", "question_type": "knowledge", "difficulty": "easy" | "medium" | "hard"}}
"""
    try:
        raw = _chat(system, user, temperature=0.8)
        data = _extract_json(raw)
        if isinstance(data, list) and len(data) > 0:
            return data[:count]
    except Exception:
        pass
    return _fallback_round1(job_role)[:count]


def generate_round2_questions(job_role: str, experience_level: str) -> List[Dict[str, Any]]:
    system = (
        "You are an experienced HR + hiring manager panel conducting a final-round interview. "
        "Always respond with ONLY valid JSON, no prose, no markdown fences."
    )
    user = f"""
Create exactly 8 Round-2 interview questions for a candidate applying for: "{job_role}"
at experience level: "{experience_level}".

Mix required:
- 4 questions of type "personal": behavioral/personality questions (teamwork, conflict resolution,
  motivation, strengths/weaknesses, career goals) - can be answered as a summary in the candidate's own words.
- 4 questions of type "job_related": situational/role-specific questions about how they'd approach
  real scenarios, responsibilities, or decisions in this job.

Return ONLY a JSON array of exactly 8 objects shaped like:
{{"question_text": "...", "question_type": "personal" | "job_related", "difficulty": "easy" | "medium" | "hard"}}
"""
    try:
        raw = _chat(system, user, temperature=0.8)
        data = _extract_json(raw)
        if isinstance(data, list) and len(data) > 0:
            return data[:8]
    except Exception:
        pass
    return _fallback_round2(job_role)


def review_code_quality(question_text: str, code: str, language: str, passed: int, total: int, job_role: str) -> str:
    """Short qualitative feedback on the submitted code - the SCORE itself is computed
    deterministically from test pass rate by the caller, not by the model."""
    system = (
        "You are a pragmatic senior engineer reviewing a candidate's code submission in a "
        "timed technical assessment. Respond with ONLY 2-3 concise sentences of feedback, no JSON, no markdown."
    )
    user = f"""
Job role: {job_role}
Language: {language}
Problem: {question_text}
Test results: {passed}/{total} test cases passed.

Candidate's code:
---
{code[:3000] if code.strip() else "(no code submitted)"}
---

Give 2-3 sentences of direct feedback on correctness, code quality, and efficiency (time/space complexity
if relevant). If no code was submitted, say so plainly.
"""
    try:
        return _chat(system, user, temperature=0.4).strip()
    except Exception:
        if not code.strip():
            return "No code was submitted for this question."
        return f"{passed}/{total} test cases passed. Automated code review is unavailable right now."


def evaluate_answer(question_text: str, question_type: str, answer_text: str, job_role: str) -> Dict[str, Any]:
    system = (
        "You are a strict but fair technical/HR interviewer grading one interview answer. "
        "Always respond with ONLY valid JSON, no prose, no markdown fences."
    )
    user = f"""
Job role: {job_role}
Question type: {question_type}
Question: {question_text}
Candidate's answer: {answer_text if answer_text.strip() else "(no answer given / left blank)"}

Grade this answer on a scale of 0 to 10 (can use decimals), considering correctness, depth,
clarity and relevance to the role. If the answer is blank or irrelevant, score it low (0-2).

Return ONLY JSON: {{"score": <number 0-10>, "feedback": "<2-3 concise sentences of constructive feedback>"}}
"""
    try:
        raw = _chat(system, user, temperature=0.3)
        data = _extract_json(raw)
        score = float(data.get("score", 0))
        score = max(0.0, min(10.0, score))
        feedback = str(data.get("feedback", "")).strip() or "No feedback generated."
        return {"score": score, "feedback": feedback}
    except Exception:
        if not answer_text.strip():
            return {"score": 0.0, "feedback": "No answer was provided for this question."}
        return {"score": 5.0, "feedback": "Automated evaluation unavailable right now; a neutral score was applied."}


def generate_final_summary(job_role: str, qa_pairs: List[Dict[str, Any]]) -> Dict[str, Any]:
    system = (
        "You are the hiring panel lead writing a final interview summary. "
        "Always respond with ONLY valid JSON, no prose, no markdown fences."
    )
    transcript = "\n".join(
        f"- [{qa['round_number']}][{qa['question_type']}] Q: {qa['question_text']} | "
        f"A: {(qa['answer_text'] or '(blank)')[:300]} | Score: {qa['score']}"
        for qa in qa_pairs
    )
    user = f"""
Job role: {job_role}
Full interview transcript with per-question scores (0-10):
{transcript}

Write a final hiring summary. Return ONLY JSON:
{{
  "strengths": ["short bullet", "short bullet", "short bullet"],
  "weaknesses": ["short bullet", "short bullet"],
  "recommendation": "2-3 sentence overall hiring recommendation and readiness assessment"
}}
"""
    try:
        raw = _chat(system, user, temperature=0.5)
        data = _extract_json(raw)
        return {
            "strengths": data.get("strengths", []),
            "weaknesses": data.get("weaknesses", []),
            "recommendation": data.get("recommendation", ""),
        }
    except Exception:
        return {
            "strengths": ["Completed the interview end-to-end."],
            "weaknesses": ["Automated summary generation was unavailable for this session."],
            "recommendation": "Review individual question scores above for a detailed picture.",
        }


def _fallback_coding_questions(job_role: str, count: int, language: str) -> List[Dict[str, Any]]:
    bank = [
        {
            "title": "Sum of Two Numbers",
            "question_text": "Read two space-separated integers a and b from stdin and print their sum.",
            "constraints": "-10^9 <= a, b <= 10^9",
            "difficulty": "easy",
            "examples": [{"input": "2 3", "output": "5", "explanation": "2 + 3 = 5"}],
            "test_cases": [
                {"input": "2 3", "expected_output": "5", "hidden": False},
                {"input": "-4 10", "expected_output": "6", "hidden": False},
                {"input": "0 0", "expected_output": "0", "hidden": True},
                {"input": "1000000 2000000", "expected_output": "3000000", "hidden": True},
            ],
        },
        {
            "title": "Reverse a String",
            "question_text": "Read a single line string from stdin and print it reversed.",
            "constraints": "1 <= length <= 1000",
            "difficulty": "easy",
            "examples": [{"input": "hello", "output": "olleh", "explanation": "reverse the characters"}],
            "test_cases": [
                {"input": "hello", "expected_output": "olleh", "hidden": False},
                {"input": "abc", "expected_output": "cba", "hidden": False},
                {"input": "a", "expected_output": "a", "hidden": True},
                {"input": "racecar", "expected_output": "racecar", "hidden": True},
            ],
        },
        {
            "title": "Find the Maximum",
            "question_text": "Read an integer n, then n space-separated integers on the next line. Print the maximum value.",
            "constraints": "1 <= n <= 1000",
            "difficulty": "medium",
            "examples": [{"input": "4\n3 7 2 9", "output": "9", "explanation": "9 is the largest"}],
            "test_cases": [
                {"input": "4\n3 7 2 9", "expected_output": "9", "hidden": False},
                {"input": "3\n-1 -5 -2", "expected_output": "-1", "hidden": False},
                {"input": "1\n42", "expected_output": "42", "hidden": True},
                {"input": "5\n1 1 1 1 1", "expected_output": "1", "hidden": True},
            ],
        },
        {
            "title": "Count Vowels",
            "question_text": "Read a line of lowercase text from stdin and print the number of vowels (a, e, i, o, u) in it.",
            "constraints": "1 <= length <= 5000",
            "difficulty": "medium",
            "examples": [{"input": "hello world", "output": "3", "explanation": "e, o, o are vowels"}],
            "test_cases": [
                {"input": "hello world", "expected_output": "3", "hidden": False},
                {"input": "xyz", "expected_output": "0", "hidden": False},
                {"input": "aeiou", "expected_output": "5", "hidden": True},
                {"input": "programming", "expected_output": "3", "hidden": True},
            ],
        },
        {
            "title": "FizzBuzz",
            "question_text": (
                "Read an integer n. For numbers 1 to n, print 'Fizz' if divisible by 3, 'Buzz' if divisible "
                "by 5, 'FizzBuzz' if divisible by both, otherwise the number itself - one per line."
            ),
            "constraints": "1 <= n <= 100",
            "difficulty": "easy",
            "examples": [{"input": "5", "output": "1\n2\nFizz\n4\nBuzz", "explanation": "standard fizzbuzz"}],
            "test_cases": [
                {"input": "5", "expected_output": "1\n2\nFizz\n4\nBuzz", "hidden": False},
                {"input": "3", "expected_output": "1\n2\nFizz", "hidden": False},
                {"input": "15", "expected_output": "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz", "hidden": True},
            ],
        },
        {
            "title": "Check Palindrome",
            "question_text": "Read a single word from stdin and print 'YES' if it is a palindrome, otherwise 'NO'.",
            "constraints": "1 <= length <= 1000",
            "difficulty": "medium",
            "examples": [{"input": "racecar", "output": "YES", "explanation": "reads the same forwards and backwards"}],
            "test_cases": [
                {"input": "racecar", "expected_output": "YES", "hidden": False},
                {"input": "hello", "expected_output": "NO", "hidden": False},
                {"input": "a", "expected_output": "YES", "hidden": True},
                {"input": "abba", "expected_output": "YES", "hidden": True},
            ],
        },
    ]
    selected = (bank * ((count // len(bank)) + 1))[:count]
    for q in selected:
        q["language"] = language
    return selected


# ---------------------------------------------------------------------------
# Resume Analyzer
# ---------------------------------------------------------------------------

def analyze_resume(resume_text: str, target_role: str) -> Dict[str, Any]:
    system = (
        "You are a career coach and technical recruiter with deep knowledge of hiring "
        "requirements across tech, business, and creative roles. "
        "Always respond with ONLY valid JSON, no prose, no markdown fences."
    )
    # Keep the resume text bounded so we don't blow past context limits on huge PDFs
    trimmed_resume = resume_text[:9000]

    user = f"""
Target job role: "{target_role}"

Candidate's resume (raw extracted text):
---
{trimmed_resume}
---

Analyze how well this resume matches the target role and produce a career-development plan.

Return ONLY JSON in this exact shape:
{{
  "match_score": <number 0-100, how well the resume currently matches the target role>,
  "matched_skills": ["skill already present that's relevant", "..."],
  "missing_skills": ["important skill/tool for this role that's missing or weak on the resume", "..."],
  "learning_path": [
    {{"skill": "name of a missing skill", "why_it_matters": "1 sentence on why this role needs it", "how_to_learn": "1-2 concrete ways to learn it (course type, project idea, certification, etc - no invented URLs)"}}
  ],
  "resume_tips": ["specific, actionable tip to improve the resume itself (wording, structure, metrics, formatting)", "..."],
  "career_advice": "3-4 sentences of concrete advice on how this person can grow their career toward and beyond this role",
  "suggested_next_roles": ["a realistic next-step job title after this one, given the trajectory", "..."]
}}

Include 4-8 items in matched_skills, 3-6 in missing_skills, 3-6 in learning_path (one entry per missing skill,
prioritizing the most important gaps), 3-5 in resume_tips, and 2-4 in suggested_next_roles.
Be specific to "{target_role}" — avoid generic advice that could apply to any job.
"""
    try:
        raw = _chat(system, user, temperature=0.4)
        data = _extract_json(raw)
        score = float(data.get("match_score", 50))
        data["match_score"] = max(0.0, min(100.0, score))
        data.setdefault("matched_skills", [])
        data.setdefault("missing_skills", [])
        data.setdefault("learning_path", [])
        data.setdefault("resume_tips", [])
        data.setdefault("career_advice", "")
        data.setdefault("suggested_next_roles", [])
        return data
    except Exception:
        return _fallback_resume_analysis(target_role)


def _fallback_resume_analysis(target_role: str) -> Dict[str, Any]:
    return {
        "match_score": 50.0,
        "matched_skills": ["Relevant work/project experience listed on the resume"],
        "missing_skills": [f"Specific tools and frameworks commonly required for {target_role}"],
        "learning_path": [
            {
                "skill": f"Core {target_role} fundamentals",
                "why_it_matters": "Automated analysis was unavailable, so this is a general placeholder.",
                "how_to_learn": "Look up the top skills listed in current job postings for this exact role and build a small project with each.",
            }
        ],
        "resume_tips": [
            "Quantify achievements with numbers (%, $, time saved) wherever possible.",
            "Tailor keywords to match the exact job description you're applying to.",
            "Keep it to one page unless you have 10+ years of experience.",
        ],
        "career_advice": (
            "Automated analysis was unavailable for this upload. In general, focus on closing the most "
            "in-demand skill gaps for your target role, build 1-2 portfolio projects that demonstrate them, "
            "and tailor your resume's keywords to each job description you apply to."
        ),
        "suggested_next_roles": [f"Senior {target_role}"],
    }


def _fallback_round1(job_role: str) -> List[Dict[str, Any]]:
    base = [
        ("Describe your general approach to solving a complex problem in this role.", "coding", "medium"),
        ("Write pseudocode or explain an algorithm you'd use for a common task in this role.", "coding", "medium"),
        ("What data structures do you reach for most often, and why?", "coding", "easy"),
        ("How would you debug a production issue reported by a user?", "coding", "hard"),
        (f"What are the core skills required for a {job_role}?", "knowledge", "easy"),
        (f"Explain a key concept or tool commonly used by a {job_role}.", "knowledge", "medium"),
        ("How do you keep your technical/professional skills up to date?", "knowledge", "easy"),
        ("Describe a best practice you always follow in your work.", "knowledge", "medium"),
        ("What's a common mistake beginners make in this field, and how do you avoid it?", "knowledge", "medium"),
        ("Explain a challenging technical concept as if to a non-expert.", "knowledge", "hard"),
    ]
    return [{"question_text": q, "question_type": t, "difficulty": d} for q, t, d in base]


def _fallback_round2(job_role: str) -> List[Dict[str, Any]]:
    base = [
        ("Tell me about yourself and your journey into this field.", "personal", "easy"),
        ("Describe a time you faced conflict in a team and how you resolved it.", "personal", "medium"),
        ("What are your greatest strengths and weaknesses?", "personal", "easy"),
        ("Where do you see yourself in the next few years?", "personal", "easy"),
        (f"Why do you want to work as a {job_role}?", "job_related", "easy"),
        ("How would you prioritize tasks when everything feels urgent?", "job_related", "medium"),
        ("Describe how you'd handle disagreement with a manager's decision.", "job_related", "medium"),
        ("What would you do in your first 30 days on this job?", "job_related", "medium"),
    ]
    return [{"question_text": q, "question_type": t, "difficulty": d} for q, t, d in base]
