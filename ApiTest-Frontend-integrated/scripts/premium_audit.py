"""Run the installed Premium auditor with an in-memory fix for its regex scanner loop.

The upstream scanner can revisit the same slash indefinitely in JSX expressions.
This wrapper changes no audit rule or source scope; it only advances the scanner
using the same regex-start predicate with constant-time lookbehind.
"""
import importlib.util
import sys

AUDITOR = "/root/.codex/plugins/cache/openai-curated-remote/frontend-design-premium/1.4.0/skills/frontend-design-premium/scripts/audit_project.py"
spec = importlib.util.spec_from_file_location("premium_auditor", AUDITOR)
assert spec and spec.loader
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)

KEYWORDS = {"return", "case", "throw", "yield", "await", "typeof", "instanceof", "in", "of", "delete", "void", "new"}


def regex_start(text: str, offset: int, boundary: int = 0) -> bool:
    cursor = offset - 1
    while cursor >= boundary and text[cursor].isspace():
        cursor -= 1
    if cursor < boundary:
        return True
    if text[cursor] in "=([{,:;!?&|+-*%^~<>":
        return True
    end = cursor
    while cursor >= boundary and (text[cursor].isalnum() or text[cursor] == "_"):
        cursor -= 1
    return text[cursor + 1:end + 1] in KEYWORDS and (cursor < boundary or not (text[cursor].isalnum() or text[cursor] == "_"))


def next_regex(text: str, start: int, limit: int) -> int:
    position = text.find("/", start, limit)
    while position >= 0:
        if not text.startswith("//", position) and regex_start(text, position):
            return position
        position = text.find("/", position + 1, limit)
    return -1


module.is_regex_literal_start = regex_start
module.next_regex_literal = next_regex
sys.argv[0] = AUDITOR
raise SystemExit(module.main())
