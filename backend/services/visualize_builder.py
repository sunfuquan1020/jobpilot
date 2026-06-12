CATEGORY_COLORS = {
    "education": "#4ECDC4",
    "internship": "#FFB347",
    "work": "#FF6B6B",
}

SKILL_LEVEL_MAP = {
    "Python": "Intermediate", "R": "Upper-Intermediate", "SPSS": "Intermediate",
    "SQL": "Intermediate", "Java": "Lower-Intermediate", "JavaScript": "Intermediate",
    "TypeScript": "Intermediate", "React": "Lower-Intermediate", "FastAPI": "Intermediate",
    "Django": "Lower-Intermediate", "Machine Learning": "Lower-Intermediate",
    "Deep Learning": "Beginner", "Docker": "Lower-Intermediate", "AWS": "Beginner",
    "Tableau": "Intermediate", "Excel": "Upper-Intermediate", "MongoDB": "Beginner",
}


def build_timeline(education: list[dict], experience: list[dict]) -> list[dict]:
    """Education and every employer in chronological order; entries without a
    start year cannot be placed on the axis and are dropped."""
    items = []
    for edu in (education or []):
        items.append({
            "label": edu.get("school", ""),
            "sublabel": edu.get("degree") or edu.get("field") or "",
            "category": "education",
            "color": CATEGORY_COLORS["education"],
            "start_year": edu.get("start_year"),
            "start_month": edu.get("start_month") or 1,
            "end_year": edu.get("end_year"),
            "end_month": edu.get("end_month") or 12,
        })
    for exp in (experience or []):
        cat = exp.get("type", "work")
        items.append({
            "label": exp.get("company", ""),
            "sublabel": exp.get("title", ""),
            "category": cat if cat in CATEGORY_COLORS else "work",
            "color": CATEGORY_COLORS.get(cat, CATEGORY_COLORS["work"]),
            "start_year": exp.get("start_year"),
            "start_month": exp.get("start_month") or 1,
            "end_year": exp.get("end_year"),
            "end_month": exp.get("end_month") or 12,
            "is_current": exp.get("is_current", False),
        })
    items = [i for i in items if i["start_year"]]
    items.sort(key=lambda i: (i["start_year"], i["start_month"]))
    return items


def build_skill_bubbles(skills: list[str], experience: list[dict]) -> list[dict]:
    """Bubble size based on how many experience descriptions mention the skill."""
    skill_counts: dict[str, int] = {}
    all_exp_text = " ".join(
        (exp.get("description") or "") for exp in (experience or [])
    ).lower()

    for skill in (skills or []):
        count = all_exp_text.count(skill.lower())
        skill_counts[skill] = max(1, count * 10 + 20)  # min size 20

    return [
        {"name": skill, "value": size, "category": "tool"}
        for skill, size in skill_counts.items()
    ]


def build_skill_matrix(skills: list[str]) -> list[dict]:
    levels = ["Beginner", "Lower-Intermediate", "Intermediate", "Upper-Intermediate", "Advanced"]
    result = []
    for skill in (skills or []):
        level = SKILL_LEVEL_MAP.get(skill, "Intermediate")
        result.append({
            "skill": skill,
            "level": level,
            "level_index": levels.index(level) if level in levels else 2,
            "category": "tool",
        })
    return result


def build_experience_tree(experience: list[dict]) -> list[dict]:
    """Treemap: group by type (work/internship/project), then by company."""
    groups: dict[str, list[dict]] = {}
    for exp in (experience or []):
        t = exp.get("type", "work").capitalize()
        groups.setdefault(t, []).append(exp)

    tree = []
    for group_name, exps in groups.items():
        children = []
        for exp in exps:
            # size = duration in months (approximate)
            sy = exp.get("start_year") or 2020
            ey = exp.get("end_year") or 2025
            sm = exp.get("start_month") or 1
            em = exp.get("end_month") or 12
            duration = max(1, (ey - sy) * 12 + (em - sm))
            children.append({
                "name": exp.get("company", "Unknown"),
                "value": duration,
                "title": exp.get("title", ""),
                "description": (exp.get("description") or "")[:100],
            })
        tree.append({"name": group_name, "children": children})
    return tree


def build_visualize_data(resume: dict, llm_skills: list[dict] | None = None) -> dict:
    """llm_skills: per-skill {name, level, level_index, weight, category} assessed
    by the LLM from resume evidence; falls back to heuristics when absent."""
    education = resume.get("education") or []
    experience = resume.get("experience") or []
    skills = resume.get("skills") or []

    if llm_skills:
        skill_bubbles = [
            {"name": s["name"], "value": s["weight"], "category": s["category"]}
            for s in llm_skills
        ]
        skill_matrix = [
            {"skill": s["name"], "level": s["level"], "level_index": s["level_index"], "category": s["category"]}
            for s in llm_skills
        ]
    else:
        skill_bubbles = build_skill_bubbles(skills, experience)
        skill_matrix = build_skill_matrix(skills)

    return {
        "timeline": build_timeline(education, experience),
        "skill_bubbles": skill_bubbles,
        "skill_matrix": skill_matrix,
        "experience_tree": build_experience_tree(experience),
    }
