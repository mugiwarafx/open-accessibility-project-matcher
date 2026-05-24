"""
Open Accessibility Project Matcher - demo script.

Two levels of matching:
  1. Keyword rules: maps simple words to a category.
  2. Text similarity: TF-IDF cosine similarity between the request
     and the project templates in data/project_templates.csv.

Usage:
    python matcher.py "Need a simple tablet app with large buttons for cognitive exercises"
"""

import csv
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
TEMPLATES_FILE = DATA_DIR / "project_templates.csv"

# Level 1: simple keyword rules
KEYWORD_RULES = [
    (["screen reader", "voiceover", "talkback", "keyboard", "contrast", "wcag", "form"], "web accessibility"),
    (["tablet", "ipad", "large button", "cognitive", "memory", "multiple sclerosis", "dementia"], "cognitive accessibility"),
    (["caregiver", "offline", "rural"], "assistive technology"),
    (["caption", "subtitle", "deaf", "hard of hearing"], "sensory accessibility"),
    (["aac", "non-verbal", "non verbal", "communication board", "symbol"], "AAC"),
    (["easy read", "plain language", "readability"], "plain language"),
]

HIGH_RISK_KEYWORDS = [
    "health", "therapy", "therapeutic", "clinical", "medical",
    "child", "school", "non-verbal", "non verbal", "multiple sclerosis",
    "dementia", "autism",
]


def classify_category(text: str) -> str:
    text_l = text.lower()
    for keywords, category in KEYWORD_RULES:
        if any(k in text_l for k in keywords):
            return category
    return "uncategorised"


def needs_human_review(text: str, category: str) -> tuple[bool, str]:
    text_l = text.lower()
    for k in HIGH_RISK_KEYWORDS:
        if k in text_l:
            return True, f"Request mentions '{k}', which may affect health or vulnerable users."
    if category == "uncategorised":
        return True, "Could not confidently classify the request."
    return False, ""


# Level 2: TF-IDF similarity (small handmade version, no external deps)
TOKEN_RE = re.compile(r"[a-zA-Z]+")


def tokenize(text: str) -> list[str]:
    return [t.lower() for t in TOKEN_RE.findall(text)]


def tfidf_vectors(docs: list[str]) -> tuple[list[dict], dict]:
    tokenized = [tokenize(d) for d in docs]
    df: Counter = Counter()
    for tokens in tokenized:
        for term in set(tokens):
            df[term] += 1
    n_docs = len(docs)
    idf = {t: math.log((1 + n_docs) / (1 + c)) + 1 for t, c in df.items()}
    vectors = []
    for tokens in tokenized:
        tf = Counter(tokens)
        vec = {t: (count / len(tokens)) * idf.get(t, 0.0) for t, count in tf.items()}
        vectors.append(vec)
    return vectors, idf


def cosine(a: dict, b: dict) -> float:
    common = set(a) & set(b)
    num = sum(a[t] * b[t] for t in common)
    da = math.sqrt(sum(v * v for v in a.values()))
    db = math.sqrt(sum(v * v for v in b.values()))
    if da == 0 or db == 0:
        return 0.0
    return num / (da * db)


def load_templates() -> list[dict]:
    with TEMPLATES_FILE.open() as f:
        return list(csv.DictReader(f))


def match(request: str, top_k: int = 3) -> dict:
    templates = load_templates()
    template_texts = [f"{t['name']}. {t['description']}" for t in templates]
    vectors, idf = tfidf_vectors(template_texts + [request])
    request_vec = vectors[-1]
    scored = [
        (cosine(request_vec, vectors[i]), templates[i])
        for i in range(len(templates))
    ]
    scored.sort(key=lambda x: x[0], reverse=True)
    top = scored[:top_k]

    category = classify_category(request)
    review, reason = needs_human_review(request, category)
    best_score, best_template = top[0]

    return {
        "need": request,
        "category": category,
        "matched_project_type": best_template["name"],
        "similar_existing_projects": [t["name"] for _, t in top],
        "required_skills": best_template["skills"].split(","),
        "confidence": round(best_score, 2),
        "human_review_needed": review,
        "reason": reason or "Confidence is based on text similarity with project templates.",
    }


def main() -> None:
    if len(sys.argv) < 2:
        request = (
            "A local disability association needs a simple tablet activity app "
            "for people with multiple sclerosis. Large buttons, low cognitive load, "
            "used by staff during sessions."
        )
    else:
        request = " ".join(sys.argv[1:])
    print(json.dumps(match(request), indent=2))


if __name__ == "__main__":
    main()
