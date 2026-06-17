"""Tests for job_matcher: batch TF-IDF scoring (single fit_transform) + ranking."""
from services.job_matcher import (
    compute_match_scores_batch,
    compute_skill_overlap,
    rank_jobs,
)


class TestComputeMatchScoresBatch:
    def test_returns_one_score_per_job(self):
        scores = compute_match_scores_batch("python developer", ["a", "b", "c"])
        assert len(scores) == 3

    def test_identical_text_scores_100(self):
        # A job whose text equals the resume is a perfect cosine match regardless of IDF.
        scores = compute_match_scores_batch("python java sql", ["python java sql"])
        assert scores[0] == 100.0

    def test_orthogonal_text_scores_0(self):
        scores = compute_match_scores_batch("python java", ["cooking baking"])
        assert scores[0] == 0.0

    def test_ranks_relevant_job_above_irrelevant(self):
        resume = "python machine learning data scientist"
        scores = compute_match_scores_batch(
            resume, ["python data machine learning role", "warehouse forklift driver"]
        )
        assert scores[0] > scores[1]

    def test_empty_resume_text_yields_zeros(self):
        scores = compute_match_scores_batch("", ["python", "java"])
        assert scores == [0.0, 0.0]

    def test_empty_job_list_yields_empty(self):
        assert compute_match_scores_batch("python", []) == []

    def test_deterministic(self):
        a = compute_match_scores_batch("python sql", ["python role", "sql analyst"])
        b = compute_match_scores_batch("python sql", ["python role", "sql analyst"])
        assert a == b

    def test_scores_bounded_0_to_100(self):
        scores = compute_match_scores_batch(
            "python java sql react", ["python react", "java sql", "totally unrelated text"]
        )
        assert all(0.0 <= s <= 100.0 for s in scores)


class TestComputeSkillOverlap:
    def test_full_overlap(self):
        assert compute_skill_overlap(["Python", "SQL"], ["python", "sql"]) == 100.0

    def test_no_overlap(self):
        assert compute_skill_overlap(["Python"], ["Java"]) == 0.0

    def test_empty_inputs(self):
        assert compute_skill_overlap([], ["Java"]) == 0.0
        assert compute_skill_overlap(["Python"], []) == 0.0


class TestRankJobs:
    def test_attaches_match_score_and_sorts_desc(self):
        jobs = [
            {"title": "Forklift Driver", "description": "warehouse logistics", "skills": []},
            {"title": "Python Engineer", "description": "python backend api", "skills": ["Python"]},
        ]
        ranked = rank_jobs("python backend engineer api", ["Python"], jobs)
        assert ranked[0]["title"] == "Python Engineer"
        assert all("match_score" in j for j in ranked)
        assert ranked[0]["match_score"] >= ranked[1]["match_score"]

    def test_single_vectorization_for_all_jobs(self, monkeypatch):
        # Guard against regression to per-job fit_transform: the vectorizer must be
        # fit exactly once for the whole batch.
        import services.job_matcher as jm

        calls = {"n": 0}
        real_fit = jm.TfidfVectorizer.fit_transform

        def counting_fit(self, raw_documents, *args, **kwargs):
            calls["n"] += 1
            return real_fit(self, raw_documents, *args, **kwargs)

        monkeypatch.setattr(jm.TfidfVectorizer, "fit_transform", counting_fit)

        jobs = [
            {"title": f"Job {i}", "description": "python sql data", "skills": ["Python"]}
            for i in range(5)
        ]
        rank_jobs("python sql data analyst", ["Python"], jobs)
        assert calls["n"] == 1

    def test_empty_jobs(self):
        assert rank_jobs("python", ["Python"], []) == []
