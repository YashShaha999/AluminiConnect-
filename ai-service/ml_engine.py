"""
AluminiConnect AI / ML Engine
Implements TF-IDF vectorization + cosine similarity, rule-based + ML mentorship
matching, smart job-candidate fit ranking, logistic engagement propensity modeling,
and NLP intent-based conversational assistance.
"""

from __future__ import annotations

import math
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

import numpy as np

SKILL_SYNONYMS: Dict[str, str] = {
    "reactjs": "react",
    "react.js": "react",
    "nodejs": "node",
    "node.js": "node",
    "expressjs": "express",
    "express.js": "express",
    "k8s": "kubernetes",
    "tf": "tensorflow",
    "ml": "machine learning",
    "ai": "artificial intelligence",
    "js": "javascript",
    "ts": "typescript",
    "postgres": "postgresql",
    "mongo": "mongodb",
    "gcp": "google cloud",
    "aws": "amazon web services",
    "ci/cd": "cicd",
    "tailwind": "tailwindcss",
    "tailwind css": "tailwindcss",
    "full stack": "fullstack",
    "full-stack": "fullstack",
}

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "he",
    "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was", "will",
    "with", "we", "you", "your", "our", "their", "this", "i", "me", "my", "can",
}


def normalize_token(token: str) -> str:
    cleaned = token.strip().lower()
    return SKILL_SYNONYMS.get(cleaned, cleaned)


def tokenize_text(text: str) -> List[str]:
    if not text:
        return []
    raw_tokens = re.findall(r"[a-z0-9\+\#\.\/-]+", text.lower())
    tokens: List[str] = []
    for tok in raw_tokens:
        norm = normalize_token(tok.strip(".-/"))
        if norm and len(norm) > 1 and norm not in STOPWORDS:
            tokens.extend(norm.split())
    return tokens


def normalize_skill_list(skills: List[str]) -> List[str]:
    seen = set()
    result = []
    for s in skills or []:
        norm = normalize_token(str(s))
        if norm and norm not in seen:
            seen.add(norm)
            result.append(norm)
    return result


def tfidf_cosine_similarity(doc_a: str, docs_b: List[str]) -> List[float]:
    """Compute TF-IDF cosine similarity between doc_a and each doc in docs_b using NumPy."""
    if not docs_b:
        return []
    corpus_tokens = [tokenize_text(doc_a)] + [tokenize_text(d) for d in docs_b]
    vocab: Dict[str, int] = {}
    for tokens in corpus_tokens:
        for tok in tokens:
            if tok not in vocab:
                vocab[tok] = len(vocab)

    if not vocab:
        return [0.0 for _ in docs_b]

    n_docs = len(corpus_tokens)
    n_terms = len(vocab)
    tf_matrix = np.zeros((n_docs, n_terms), dtype=np.float64)

    for i, tokens in enumerate(corpus_tokens):
        if not tokens:
            continue
        for tok in tokens:
            tf_matrix[i, vocab[tok]] += 1.0
        tf_matrix[i] /= len(tokens)

    df = np.sum(tf_matrix > 0, axis=0)
    idf = np.log((n_docs + 1.0) / (df + 1.0)) + 1.0
    tfidf = tf_matrix * idf

    norms = np.linalg.norm(tfidf, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1.0, norms)
    normalized = tfidf / norms

    query_vec = normalized[0]
    candidate_vecs = normalized[1:]
    sims = candidate_vecs @ query_vec
    return [float(max(0.0, min(1.0, s))) for s in sims]


def _profile_document(profile: Dict[str, Any]) -> str:
    parts = [
        " ".join(profile.get("skills") or []),
        " ".join(profile.get("interests") or []),
        str(profile.get("industry") or ""),
        str(profile.get("department") or ""),
        str(profile.get("jobTitle") or profile.get("job_title") or ""),
        str(profile.get("company") or ""),
        str(profile.get("bio") or ""),
    ]
    return " ".join(parts)


def rank_mentors(student: Dict[str, Any], mentors: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Hybrid Rule-Based + ML TF-IDF Mentorship Matching Engine.
    Combines skill recall, TF-IDF cosine similarity, domain/industry alignment,
    and mentor experience/availability.
    """
    if not mentors:
        return []

    student_skills = normalize_skill_list(student.get("skills") or [])
    student_interests = normalize_skill_list(student.get("interests") or [])
    student_targets = set(student_skills + student_interests)
    student_doc = _profile_document(student)
    mentor_docs = [_profile_document(m) for m in mentors]
    cos_sims = tfidf_cosine_similarity(student_doc, mentor_docs)

    results = []
    for mentor, cos_sim in zip(mentors, cos_sims):
        raw_mentor_skills = mentor.get("skills") or []
        norm_mentor_skills = normalize_skill_list(raw_mentor_skills)

        matched_norm = [s for s in norm_mentor_skills if s in student_targets]
        matched_display = [
            orig for orig, norm in zip(raw_mentor_skills, norm_mentor_skills) if norm in student_targets
        ]
        if not matched_display and matched_norm:
            matched_display = matched_norm

        skill_recall = min(1.0, len(matched_norm) / max(1, min(len(student_targets), 5)))
        dept_match = (
            1.0
            if (student.get("department") or "").lower() == (mentor.get("department") or "").lower()
            and student.get("department")
            else 0.35
        )
        exp_years = int(mentor.get("experienceYears") or mentor.get("experience_years") or 3)
        exp_score = min(1.0, exp_years / 8.0)
        avail = mentor.get("isAvailableForMentorship", mentor.get("is_available_for_mentorship", True))
        avail_bonus = 1.0 if avail else 0.3

        composite = (
            0.40 * cos_sim
            + 0.34 * skill_recall
            + 0.12 * dept_match
            + 0.08 * exp_score
            + 0.06 * avail_bonus
        )
        score_pct = int(round(min(98, max(45, 42 + composite * 58))))

        reasons = []
        if matched_display:
            reasons.append(f"Shares {len(matched_display)} core skills: {', '.join(matched_display[:3])}")
        if mentor.get("industry"):
            reasons.append(f"Industry mentor in {mentor['industry']} ({exp_years}+ yrs exp)")
        if dept_match == 1.0:
            reasons.append(f"Same academic department ({mentor.get('department')})")
        if cos_sim >= 0.25:
            reasons.append("Strong semantic alignment with your career interests")
        if not reasons:
            reasons.append("Experienced verified alumnus open to guiding students")

        growth_skills = [
            orig for orig, norm in zip(raw_mentor_skills, norm_mentor_skills)
            if norm not in student_targets
        ][:4]

        mentor_id = mentor.get("id") or mentor.get("_id")
        results.append({
            "mentor_id": str(mentor_id),
            "match_score": score_pct,
            "cosine_similarity": round(cos_sim, 3),
            "matched_skills": matched_display,
            "growth_skills": growth_skills,
            "match_reasons": reasons,
        })

    results.sort(key=lambda r: r["match_score"], reverse=True)
    return results


def _compute_fit(candidate: Dict[str, Any], job: Dict[str, Any], cos_sim: float) -> Dict[str, Any]:
    cand_skills_raw = candidate.get("skills") or []
    cand_skills_norm = normalize_skill_list(cand_skills_raw)
    cand_set = set(cand_skills_norm)

    req_skills_raw = job.get("requiredSkills") or job.get("required_skills") or []
    req_skills_norm = normalize_skill_list(req_skills_raw)

    matched = [
        orig for orig, norm in zip(req_skills_raw, req_skills_norm) if norm in cand_set
    ]
    missing = [
        orig for orig, norm in zip(req_skills_raw, req_skills_norm) if norm not in cand_set
    ]

    req_recall = len(matched) / max(1, len(req_skills_norm))
    cgpa = float(candidate.get("cgpa") or 7.5)
    academic_factor = min(1.0, max(0.5, cgpa / 9.5))

    composite = 0.52 * req_recall + 0.36 * cos_sim + 0.12 * academic_factor
    fit_score = int(round(min(98, max(35, 32 + composite * 68))))

    if fit_score >= 82:
        label = "Strong Match"
    elif fit_score >= 68:
        label = "Good Fit"
    elif fit_score >= 54:
        label = "Potential Fit"
    else:
        label = "Stretch Role"

    return {
        "fit_score": fit_score,
        "fit_label": label,
        "cosine_similarity": round(cos_sim, 3),
        "matched_skills": matched,
        "missing_skills": missing,
    }


def rank_jobs_for_student(student: Dict[str, Any], jobs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not jobs:
        return []
    student_doc = _profile_document(student)
    job_docs = [
        f"{j.get('title', '')} {j.get('company', '')} {' '.join(j.get('requiredSkills') or j.get('required_skills') or [])} {j.get('description', '')}"
        for j in jobs
    ]
    sims = tfidf_cosine_similarity(student_doc, job_docs)
    output = []
    for job, sim in zip(jobs, sims):
        fit = _compute_fit(student, job, sim)
        job_id = job.get("id") or job.get("_id")
        output.append({"job_id": str(job_id), **fit})
    output.sort(key=lambda x: x["fit_score"], reverse=True)
    return output


def rank_candidates_for_job(job: Dict[str, Any], candidates: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not candidates:
        return []
    job_doc = f"{job.get('title', '')} {job.get('company', '')} {' '.join(job.get('requiredSkills') or job.get('required_skills') or [])} {job.get('description', '')}"
    cand_docs = [_profile_document(c) for c in candidates]
    sims = tfidf_cosine_similarity(job_doc, cand_docs)
    output = []
    for cand, sim in zip(candidates, sims):
        fit = _compute_fit(cand, job, sim)
        cand_id = cand.get("id") or cand.get("_id")
        output.append({"candidate_id": str(cand_id), **fit})
    output.sort(key=lambda x: x["fit_score"], reverse=True)
    return output


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -12.0, 12.0)))


def predict_engagement(alumni_records: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Logistic Propensity Model (NumPy) predicting each alumnus's likelihood to:
    1) Respond/RSVP to institutional events
    2) Accept student mentorship requests
    3) Contribute to alumni donation campaigns
    """
    if not alumni_records:
        return {
            "predictions": [],
            "summary": {
                "total_alumni": 0,
                "avg_engagement_score": 0,
                "tier_counts": {},
                "likely_event_responders": 0,
                "likely_donors": 0,
                "likely_mentors": 0,
            },
        }

    features = []
    now = datetime.now(timezone.utc)

    for rec in alumni_records:
        login_norm = min(1.0, float(rec.get("loginCount", rec.get("login_count", 1))) / 25.0)
        events_norm = min(1.0, float(rec.get("eventsRsvped", rec.get("events_rsvped", 0))) / 4.0)
        mentorships_norm = min(1.0, float(rec.get("mentorshipsCount", rec.get("mentorships_count", 0))) / 4.0)
        jobs_norm = min(1.0, float(rec.get("jobsPosted", rec.get("jobs_posted", 0))) / 3.0)
        donations_norm = min(1.0, float(rec.get("donationsCount", rec.get("donations_count", 0))) / 3.0)
        exp_norm = min(1.0, float(rec.get("experienceYears", rec.get("experience_years", 2))) / 12.0)
        avail_flag = 1.0 if rec.get("isAvailableForMentorship", rec.get("is_available_for_mentorship", True)) else 0.0

        filled = sum(
            1 for k in ("company", "jobTitle", "bio", "linkedinUrl", "location")
            if rec.get(k) or rec.get(re.sub(r"([A-Z])", r"_\1", k).lower())
        )
        completeness = (filled + (1 if rec.get("skills") else 0)) / 6.0

        recency = 0.7
        last_active = rec.get("lastActiveAt") or rec.get("last_active_at")
        if last_active:
            try:
                dt = datetime.fromisoformat(str(last_active).replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                days_ago = max(0.0, (now - dt).total_seconds() / 86400.0)
                recency = math.exp(-days_ago / 30.0)
            except ValueError:
                recency = 0.65

        features.append([
            login_norm,
            events_norm,
            mentorships_norm,
            jobs_norm,
            donations_norm,
            exp_norm,
            avail_flag,
            completeness,
            recency,
        ])

    X = np.array(features, dtype=np.float64)

    w_event = np.array([1.2, 1.9, 0.6, 0.5, 0.4, 0.2, 0.3, 0.8, 1.5])
    b_event = -2.1

    w_mentor = np.array([0.8, 0.5, 2.0, 0.9, 0.3, 1.1, 1.4, 0.9, 1.0])
    b_mentor = -2.3

    w_donor = np.array([0.7, 0.9, 0.8, 0.6, 2.2, 1.5, 0.3, 0.8, 0.9])
    b_donor = -2.6

    p_event = _sigmoid(X @ w_event + b_event)
    p_mentor = _sigmoid(X @ w_mentor + b_mentor)
    p_donor = _sigmoid(X @ w_donor + b_donor)

    predictions = []
    tier_counts = {"Champion": 0, "High Potential": 0, "Moderate": 0, "Needs Re-engagement": 0}

    for idx, rec in enumerate(alumni_records):
        ev = float(p_event[idx])
        mn = float(p_mentor[idx])
        dn = float(p_donor[idx])
        overall = int(round(((ev + mn + dn) / 3.0) * 100))

        if overall >= 75:
            tier = "Champion"
        elif overall >= 58:
            tier = "High Potential"
        elif overall >= 42:
            tier = "Moderate"
        else:
            tier = "Needs Re-engagement"

        tier_counts[tier] += 1

        if tier == "Needs Re-engagement":
            action = "Send personalized batch reunion & alumni spotlight digest"
        elif dn >= ev and dn >= mn and dn >= 0.55:
            action = "Invite to Scholarship Endowment & Innovation Lab Giving Circle"
        elif mn >= ev and mn >= 0.6:
            action = "Pair with top matching final-year CSE/IT mentees"
        else:
            action = "Invite as Tech Talk speaker or Alumni Career Fair panelist"

        uid = rec.get("id") or rec.get("_id")
        predictions.append({
            "user_id": str(uid),
            "name": rec["name"],
            "company": rec.get("company") or "Independent",
            "graduation_year": rec.get("graduationYear") or rec.get("graduation_year"),
            "overall_score": overall,
            "event_response_prob": round(ev * 100, 1),
            "mentorship_propensity": round(mn * 100, 1),
            "donation_propensity": round(dn * 100, 1),
            "tier": tier,
            "recommended_outreach": action,
        })

    predictions.sort(key=lambda p: p["overall_score"], reverse=True)
    avg_score = round(sum(p["overall_score"] for p in predictions) / len(predictions), 1)

    return {
        "predictions": predictions,
        "summary": {
            "total_alumni": len(predictions),
            "avg_engagement_score": avg_score,
            "tier_counts": tier_counts,
            "likely_event_responders": sum(1 for p in predictions if p["event_response_prob"] >= 60),
            "likely_donors": sum(1 for p in predictions if p["donation_propensity"] >= 55),
            "likely_mentors": sum(1 for p in predictions if p["mentorship_propensity"] >= 60),
        },
    }


INTENT_EXAMPLES: List[Tuple[str, str]] = [
    ("login_help", "login log in sign in signin demo credentials access portal account password"),
    ("register_help", "register sign up signup create account new user join enroll registration otp"),
    ("find_mentors", "recommend mentor alumni guidance connect mentorship cloud react python"),
    ("find_jobs", "jobs internships openings referrals apply career salary company google stripe"),
    ("application_status", "my applications job status shortlisted submitted interview"),
    ("upcoming_events", "events workshops webinars reunion career fair rsvp schedule"),
    ("donations_info", "donate donation scholarship fund campaign contribute give receipt"),
    ("verification_help", "verify verified account pending admin approval otp institute email"),
    ("analytics_summary", "analytics engagement insights statistics report metrics predictions"),
    ("navigation_help", "where navigate dashboard profile settings messages directory search alumni chat"),
    ("platform_info", "what is aluminiconnect about platform features how it works ai matching"),
    ("greeting", "hello hi hey good morning evening help assistant what can you do"),
]


def answer_chat_query(
    message: str,
    user_context: Dict[str, Any],
    snapshot: Dict[str, Any],
) -> Dict[str, Any]:
    query = (message or "").strip()
    role = user_context.get("role", "student")
    name = (user_context.get("name") or "there").split()[0]

    if not query:
        actions = (
            [{"label": "Login", "route": "/login"}, {"label": "Register", "route": "/login?mode=register"}]
            if role == "visitor"
            else [{"label": "Dashboard", "route": "/dashboard"}, {"label": "Alumni Directory", "route": "/directory"}]
        )
        return {
            "reply": "Hi! Ask me how to login or register, or ask about alumni mentors, job referrals, upcoming events, and donation campaigns.",
            "intent": "greeting",
            "suggestions": (
                ["How to login?", "How to register?", "Upcoming events"]
                if role == "visitor"
                else ["Find cloud mentors", "Show open internships", "Upcoming events"]
            ),
            "actions": actions,
        }

    intent_docs = [doc for _, doc in INTENT_EXAMPLES]
    sims = tfidf_cosine_similarity(query, intent_docs)
    best_idx = int(np.argmax(sims))
    best_sim = sims[best_idx]
    best_intent = INTENT_EXAMPLES[best_idx][0] if best_sim >= 0.14 else "fallback"

    q_lower = query.lower()
    if re.search(r"\b(register|sign ?up|create account|new account|registration|join|enroll)\b", q_lower):
        best_intent = "register_help"
    elif re.search(r"\b(log ?in|sign ?in|demo account|demo credential|forgot password)\b", q_lower):
        best_intent = "login_help"
    elif "password" in q_lower:
        best_intent = "navigation_help" if role != "visitor" and re.search(r"\b(change|update|reset)\b", q_lower) else "login_help"
    elif re.search(r"\b(mentor\w*|guidance|advice|alumni at|who works)\b", q_lower):
        best_intent = "find_mentors"
    elif re.search(r"\b(job\w*|intern\w*|referral\w*|opening\w*|hiring|salary|lpa)\b", q_lower):
        best_intent = "find_jobs"
    elif re.search(r"\b(application\w*|applied|shortlist\w*|status)\b", q_lower):
        best_intent = "application_status"
    elif re.search(r"\b(event\w*|reunion\w*|workshop\w*|rsvp\w*|webinar\w*|fair)\b", q_lower):
        best_intent = "upcoming_events"
    elif re.search(r"\b(donat\w*|fund\w*|scholarship\w*|campaign\w*|contribut\w*)\b", q_lower):
        best_intent = "donations_info"
    elif re.search(r"\b(verif\w*|approv\w*|otp|pending)\b", q_lower):
        best_intent = "verification_help"
    elif re.search(r"\b(analytic\w*|predict\w*|report\w*|metric\w*|stats?|statistics)\b", q_lower):
        best_intent = "analytics_summary"
    elif re.search(r"\b(directory|profile|settings?|messages?|navigate|dashboard|chat with|find alumni)\b", q_lower):
        best_intent = "navigation_help"
    elif re.search(r"\b(aluminiconnect|how it works|about platform|features|ai matching)\b", q_lower):
        best_intent = "platform_info"
    elif re.search(r"\b(hi|hello|hey|good morning|good evening|who are you|what can you do)\b", q_lower) or q_lower in ("help", "?"):
        best_intent = "greeting"

    mentors = snapshot.get("mentors") or []
    jobs = snapshot.get("jobs") or []
    events = snapshot.get("events") or []
    campaigns = snapshot.get("campaigns") or []
    apps = snapshot.get("my_applications") or []
    stats = snapshot.get("stats") or {}

    if best_intent == "login_help":
        if role != "visitor":
            return {
                "reply": (
                    f"You're already signed in as **{name}** (`{role}`).\n"
                    "• To switch accounts, click **Logout** in the bottom-left sidebar and sign in again.\n"
                    "• To update your password, go to **Settings**."
                ),
                "intent": best_intent,
                "actions": [
                    {"label": "Open Dashboard", "route": "/dashboard"},
                    {"label": "Account Settings", "route": "/settings"},
                ],
                "suggestions": ["Recommend mentors", "Show open jobs", "Upcoming events"],
            }
        return {
            "reply": (
                "Here's how to **log in** to AluminiConnect:\n"
                "1. Open the **Login** page using the button below (or top-right header).\n"
                "2. Enter your registered **Email or Roll Number** & password — **or** click any **Quick Demo Credentials** button (`Student`, `Alumni`, or `Admin`, password `123456`).\n"
                "3. Note: Accounts registered using a **College ID Card** require **Institute Admin approval** before first sign-in."
            ),
            "intent": best_intent,
            "actions": [
                {"label": "Go to Login", "route": "/login"},
                {"label": "Create New Account", "route": "/login?mode=register"},
            ],
            "suggestions": ["How to register?", "How does verification work?", "Show open internships"],
        }

    if best_intent == "register_help":
        return {
            "reply": (
                "You can **register** in two ways on AluminiConnect (`/login?mode=register`):\n"
                "1. **Email + Password (No Admin Needed):** Enter your email, verify the **6-digit OTP**, set your password, and get instant verified access.\n"
                "2. **College ID Card (No Email Needed):** Enter your **Roll Number** + upload your **College ID Card** image (no email needed; verified by **Institute Admin** approval). After approval, sign in with your Roll Number and link an email anytime in **Settings**."
            ),
            "intent": best_intent,
            "actions": [
                {"label": "Open Registration", "route": "/login?mode=register"},
                {"label": "Go to Login", "route": "/login"},
            ],
            "suggestions": ["How to login?", "How does verification work?", "Upcoming events"],
        }

    if best_intent == "find_mentors":
        query_terms = set(tokenize_text(query))
        matched_mentors = [
            m for m in mentors
            if query_terms & set(tokenize_text(f"{m.get('name','')} {m.get('company','')} {m.get('jobTitle', m.get('job_title',''))} {' '.join(m.get('skills') or [])}"))
        ] or mentors[:3]
        lines = [
            f"• **{m['name']}** — {m.get('jobTitle') or m.get('job_title', 'Alumnus')} @ {m.get('company', 'Industry')} (Skills: {', '.join((m.get('skills') or [])[:3])})"
            for m in matched_mentors[:3]
        ]
        reply = (
            f"Here are top verified alumni mentors matching your query, {name}:\n"
            + ("\n".join(lines) if lines else "No verified mentors found yet.")
            + "\n\nYou can inspect personalized AI match percentages and send a mentorship request in the Mentorship section."
        )
        actions = (
            [{"label": "Login to Request Mentorship", "route": "/login"}]
            if role == "visitor"
            else [{"label": "Explore AI Mentors", "route": "/mentorship"}]
        )
        return {
            "reply": reply,
            "intent": best_intent,
            "actions": actions,
            "suggestions": ["Show open jobs", "Upcoming events", "Platform summary"],
        }

    if best_intent == "find_jobs":
        query_terms = set(tokenize_text(query))
        matched_jobs = [
            j for j in jobs
            if query_terms & set(tokenize_text(f"{j.get('title','')} {j.get('company','')} {j.get('jobType', j.get('job_type',''))} {' '.join(j.get('requiredSkills') or j.get('required_skills') or [])}"))
        ] or jobs[:3]
        lines = [
            f"• **{j['title']}** at {j['company']} ({j.get('jobType') or j.get('job_type', 'Full-Time')} • {j.get('location', '')} • {j.get('compensation', '')})"
            for j in matched_jobs[:3]
        ]
        reply = (
            f"There are **{len(jobs)}** open opportunities on the Smart Job & Referral Board:\n"
            + ("\n".join(lines) if lines else "No open jobs right now.")
        )
        actions = (
            [{"label": "Login to Apply", "route": "/login"}]
            if role == "visitor"
            else [{"label": "Open Job Board", "route": "/jobs"}]
        )
        return {
            "reply": reply,
            "intent": best_intent,
            "actions": actions,
            "suggestions": ["Check my applications", "Find mentors", "Upcoming events"],
        }

    if best_intent == "application_status":
        if role == "visitor":
            return {
                "reply": "Please **sign in** to track your submitted job applications and view your AI Fit scores.",
                "intent": best_intent,
                "actions": [{"label": "Go to Login", "route": "/login"}],
                "suggestions": ["How to login?", "Show open internships"],
            }
        if apps:
            lines = [f"• **{a.get('jobTitle') or a.get('job_title', 'Role')}** at {a.get('company', '')} — Status: `{a.get('status', 'submitted')}`" for a in apps[:4]]
            reply = f"You currently have **{len(apps)}** job application(s):\n" + "\n".join(lines)
        else:
            reply = "You haven't submitted any applications yet. Visit the Job Board to apply with AI Fit scoring!"
        return {
            "reply": reply,
            "intent": best_intent,
            "actions": [{"label": "Manage Applications", "route": "/jobs"}],
            "suggestions": ["Show open jobs", "Find mentors"],
        }

    if best_intent == "upcoming_events":
        lines = [
            f"• **{e['title']}** ({e.get('category', 'Event')}) — {e.get('eventDate') or e.get('event_date', '')} • {e.get('location', '')}"
            for e in events[:3]
        ]
        reply = (
            f"We have **{len(events)}** upcoming alumni & institutional events:\n"
            + ("\n".join(lines) if lines else "No upcoming events scheduled.")
        )
        actions = (
            [{"label": "Login to RSVP", "route": "/login"}]
            if role == "visitor"
            else [{"label": "View & RSVP Events", "route": "/events"}]
        )
        return {
            "reply": reply,
            "intent": best_intent,
            "actions": actions,
            "suggestions": ["Show donation campaigns", "Find mentors"],
        }

    if best_intent == "donations_info":
        lines = [
            f"• **{c['title']}** — Raised ₹{int(c.get('raisedAmount', c.get('raised_amount', 0))):,} of ₹{int(c.get('goalAmount', c.get('goal_amount', 0))):,} goal"
            for c in campaigns[:3]
        ]
        reply = (
            "Your contributions directly empower student scholarships & campus labs:\n"
            + ("\n".join(lines) if lines else "No active campaigns right now.")
        )
        actions = (
            [{"label": "Login to Contribute", "route": "/login"}]
            if role == "visitor"
            else [{"label": "Explore Campaigns", "route": "/donations"}]
        )
        return {
            "reply": reply,
            "intent": best_intent,
            "actions": actions,
            "suggestions": ["Upcoming events", "Platform summary"],
        }

    if best_intent == "verification_help":
        pending = stats.get("pending_approvals", 0)
        reply = (
            "AluminiConnect enforces **Verified Registration**: users sign up with an email & **6-digit OTP**, "
            "and Alumni profiles undergo **Institute Admin approval** before gaining full directory & posting access. "
            f"Currently there are **{pending}** pending verification request(s)."
        )
        if role == "visitor":
            actions = [{"label": "Register with OTP", "route": "/login?mode=register"}, {"label": "Go to Login", "route": "/login"}]
        else:
            route = "/admin" if role == "admin" else "/profile"
            actions = [{"label": "Review Verification Queue" if role == "admin" else "View My Profile", "route": route}]
        return {
            "reply": reply,
            "intent": best_intent,
            "actions": actions,
            "suggestions": ["How to login?", "How to register?", "Platform summary"],
        }

    if best_intent == "analytics_summary":
        reply = (
            f"Live Ecosystem Snapshot: **{stats.get('total_alumni', 0)}** verified alumni, "
            f"**{stats.get('total_students', 0)}** students, **{len(jobs)}** open jobs, "
            f"**{stats.get('active_mentorships', 0)}** active mentorships, and **{len(events)}** upcoming events."
        )
        if role == "visitor":
            actions = [{"label": "Login to Explore", "route": "/login"}]
        else:
            route = "/analytics" if role == "admin" else "/dashboard"
            actions = [{"label": "Open Analytics" if role == "admin" else "Open Dashboard", "route": route}]
        return {
            "reply": reply,
            "intent": best_intent,
            "actions": actions,
            "suggestions": ["Find mentors", "Show open jobs"],
        }

    if best_intent == "navigation_help":
        if role == "visitor":
            return {
                "reply": (
                    "Once you sign in, you can use the sidebar to jump directly to:\n"
                    "• **Dashboard** — Your role-specific home (`/dashboard`)\n"
                    "• **Alumni Directory** — Search verified alumni by company, batch, or skill (`/directory`)\n"
                    "• **Jobs & AI Mentorship** — Referrals, fit scores, and mentor matching (`/jobs`, `/mentorship`)\n"
                    "• **Messages, Profile & Settings** — Direct chat, bio/skills, and privacy/password (`/messages`, `/profile`, `/settings`)"
                ),
                "intent": best_intent,
                "actions": [
                    {"label": "Go to Login", "route": "/login"},
                    {"label": "Register Account", "route": "/login?mode=register"},
                ],
                "suggestions": ["How to login?", "How to register?", "Show open internships"],
            }
        actions = [
            {"label": "Alumni Directory", "route": "/directory"},
            {"label": "Messages", "route": "/messages"},
            {"label": "My Profile", "route": "/profile"},
            {"label": "Settings", "route": "/settings"},
        ]
        if role == "admin":
            actions.insert(0, {"label": "Predictive Analytics", "route": "/analytics"})
        return {
            "reply": (
                f"Here's a quick navigation guide for your **{role}** portal, {name}:\n"
                "• **Directory** (`/directory`): Search verified alumni & students\n"
                "• **Jobs & Mentorship** (`/jobs`, `/mentorship`): AI-matched jobs & mentors\n"
                "• **Messages** (`/messages`): Direct 1-on-1 conversations\n"
                "• **Profile & Settings** (`/profile`, `/settings`): Update skills, visibility & password"
            ),
            "intent": best_intent,
            "actions": actions[:3],
            "suggestions": ["Find mentors", "Show open jobs", "Upcoming events"],
        }

    if best_intent == "platform_info":
        return {
            "reply": (
                "**AluminiConnect** unifies institutional alumni data with an AI/ML engine:\n"
                "• **TF-IDF + Cosine Similarity** powers Mentor Matching and Job-Candidate Fit scoring\n"
                "• **Logistic Propensity Modeling** forecasts alumni event, mentorship & donation engagement\n"
                "• **Verified Directory, Referrals, Events, Donations & Messaging** connect students, alumni, and institute admins."
            ),
            "intent": best_intent,
            "actions": (
                [{"label": "Login / Demo", "route": "/login"}, {"label": "Register", "route": "/login?mode=register"}]
                if role == "visitor"
                else [{"label": "Dashboard", "route": "/dashboard"}, {"label": "Explore Mentors", "route": "/mentorship"}]
            ),
            "suggestions": ["How to login?", "Recommend mentors", "Show open internships"],
        }

    if best_intent == "greeting":
        actions = (
            [{"label": "Login / Demo", "route": "/login"}, {"label": "Create Account", "route": "/login?mode=register"}]
            if role == "visitor"
            else [{"label": "Dashboard", "route": "/dashboard"}, {"label": "Alumni Directory", "route": "/directory"}]
        )
        suggestions = (
            ["How to login?", "How to register?", "Show open internships"]
            if role == "visitor"
            else ["Recommend mentors for Cloud & React", "Show open internships", "Upcoming events"]
        )
        reply = (
            f"Hello {name}! I'm **AluminiAI**, your 24×7 institutional assistant. I can help you:\n"
            "• Sign in, register with 6-digit OTP & check verification\n"
            "• Discover AI-matched alumni mentors by skills or company\n"
            "• Browse referral jobs & check AI Fit scores\n"
            "• RSVP to alumni events & support scholarship campaigns"
        )
        return {
            "reply": reply,
            "intent": "greeting",
            "actions": actions,
            "suggestions": suggestions,
        }

    # Intelligent fallback for unrecognized / out-of-scope queries
    fallback_actions = (
        [{"label": "Go to Login", "route": "/login"}, {"label": "Create Account", "route": "/login?mode=register"}]
        if role == "visitor"
        else [{"label": "Go to Dashboard", "route": "/dashboard"}, {"label": "Alumni Directory", "route": "/directory"}]
    )
    fallback_suggestions = (
        ["How to login?", "How to register?", "Recommend mentors for Cloud & React", "Show open internships"]
        if role == "visitor"
        else ["Recommend mentors for Cloud & React", "Show open internships", "Upcoming events", "Platform summary"]
    )
    return {
        "reply": (
            f"I don't have a specific answer for \"{query}\" yet, {name}, as I specialize in **AluminiConnect** workflows.\n"
            "Here are related topics I can help you with right away:\n"
            "• **Account Access**: how to login, demo credentials, or OTP registration\n"
            "• **Mentorship & Jobs**: AI mentor matches, referral roles, or application status\n"
            "• **Campus Life**: upcoming events, scholarship campaigns, and directory navigation"
        ),
        "intent": "fallback",
        "actions": fallback_actions,
        "suggestions": fallback_suggestions,
    }
