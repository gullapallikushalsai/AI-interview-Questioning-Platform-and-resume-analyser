"""
Executes user-submitted code safely by delegating to the public Piston API
(https://github.com/engineer-man/piston) — the same sandboxed-execution
approach used by many online judges. No API key required, no local Docker
sandbox to maintain.
"""
import httpx

PISTON_URL = "https://emkc.org/api/v2/piston/execute"

# Maps our simplified language ids to Piston's language identifiers
LANGUAGE_MAP = {
    "python": "python",
    "javascript": "javascript",
    "java": "java",
    "cpp": "cpp",
    "c": "c",
}

DEFAULT_STARTER = {
    "python": "def solve():\n    # write your solution here\n    pass\n\nif __name__ == \"__main__\":\n    solve()\n",
    "javascript": "function solve() {\n  // write your solution here\n}\n\nsolve();\n",
    "java": "public class Main {\n    public static void main(String[] args) {\n        // write your solution here\n    }\n}\n",
    "cpp": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // write your solution here\n    return 0;\n}\n",
    "c": "#include <stdio.h>\n\nint main() {\n    // write your solution here\n    return 0;\n}\n",
}

FILE_NAMES = {
    "python": "main.py",
    "javascript": "main.js",
    "java": "Main.java",
    "cpp": "main.cpp",
    "c": "main.c",
}


def default_starter_code(language: str) -> str:
    return DEFAULT_STARTER.get(language, DEFAULT_STARTER["python"])


async def run_code(language: str, source_code: str, stdin: str = "") -> dict:
    """
    Runs `source_code` with the given `stdin` via Piston.
    Returns {"stdout": str, "stderr": str, "exit_code": int, "error": str|None}
    """
    piston_lang = LANGUAGE_MAP.get(language, "python")
    payload = {
        "language": piston_lang,
        "version": "*",
        "files": [{"name": FILE_NAMES.get(language, "main.txt"), "content": source_code}],
        "stdin": stdin or "",
        "compile_timeout": 10000,
        "run_timeout": 6000,
    }
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(PISTON_URL, json=payload)
            resp.raise_for_status()
            data = resp.json()
    except Exception as e:
        return {"stdout": "", "stderr": "", "exit_code": -1, "error": f"Execution service unavailable: {e}"}

    compile_stage = data.get("compile") or {}
    run_stage = data.get("run") or {}

    stderr = (compile_stage.get("stderr") or "") + (run_stage.get("stderr") or "")
    stdout = run_stage.get("stdout") or ""
    exit_code = run_stage.get("code", 0)

    return {"stdout": stdout, "stderr": stderr.strip(), "exit_code": exit_code, "error": None}
