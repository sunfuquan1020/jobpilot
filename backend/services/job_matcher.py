from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Blend weights for the final match score: TF-IDF text similarity vs. skill overlap.
TFIDF_WEIGHT = 0.6
SKILL_WEIGHT = 0.4
MAX_FEATURES = 500


def _job_text(job: dict) -> str:
    return f"{job.get('title', '')} {job.get('description', '')} {' '.join(job.get('skills') or [])}"


def compute_match_scores_batch(resume_text: str, job_texts: list[str]) -> list[float]:
    """Returns a 0-100 TF-IDF cosine score per job, using a single fit_transform.

    The vectorizer is fit once over [resume] + all jobs so IDF is computed across
    the whole corpus (more meaningful than the degenerate two-document fit) and the
    cost no longer scales with the number of jobs.
    """
    if not resume_text or not job_texts:
        return [0.0] * len(job_texts)
    try:
        vectorizer = TfidfVectorizer(stop_words="english", max_features=MAX_FEATURES)
        tfidf = vectorizer.fit_transform([resume_text, *job_texts])
        sims = cosine_similarity(tfidf[0:1], tfidf[1:])[0]
        return [round(float(s) * 100, 1) for s in sims]
    except Exception:
        return [0.0] * len(job_texts)


def compute_match_score(resume_text: str, job_text: str) -> float:
    """Single-pair convenience wrapper around the batch scorer (0-100)."""
    return compute_match_scores_batch(resume_text, [job_text])[0] if job_text else 0.0


def compute_skill_overlap(resume_skills: list[str], job_skills: list[str]) -> float:
    """Jaccard-based skill overlap score 0-100."""
    if not resume_skills or not job_skills:
        return 0.0
    r = {s.lower() for s in resume_skills}
    j = {s.lower() for s in job_skills}
    if not j:
        return 0.0
    overlap = len(r & j) / len(r | j)
    return round(overlap * 100, 1)


def _blend(tfidf_score: float, skill_score: float) -> float:
    return round(tfidf_score * TFIDF_WEIGHT + skill_score * SKILL_WEIGHT, 1)


def rank_jobs(resume_text: str, resume_skills: list[str], jobs: list[dict]) -> list[dict]:
    """Attach match_score to each job dict (in place) and return them sorted desc.

    TF-IDF scoring is batched into a single vectorization for all jobs.
    """
    if not jobs:
        return []
    tfidf_scores = compute_match_scores_batch(resume_text, [_job_text(j) for j in jobs])
    for job, tfidf_score in zip(jobs, tfidf_scores):
        skill_score = compute_skill_overlap(resume_skills, job.get("skills") or [])
        job["match_score"] = _blend(tfidf_score, skill_score)
    return sorted(jobs, key=lambda j: j["match_score"], reverse=True)
