import asyncio
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import app  # noqa: E402
from ml_engine import (  # noqa: E402
    answer_chat_query,
    predict_engagement,
    rank_candidates_for_job,
    rank_jobs_for_student,
    rank_mentors,
)


def test_health_and_endpoints_via_asgi():
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.get("/health")
            assert res.status_code == 200
            assert res.json()["status"] == "ok"

            chat_res = await client.post(
                "/ai/chat",
                json={"message": "Hello", "user_context": {"name": "Alex", "role": "student"}, "snapshot": {}},
            )
            assert chat_res.status_code == 200
            assert "AluminiAI" in chat_res.json()["reply"]

    asyncio.run(run())


def test_mentorship_matching_ranks_relevant_mentor_first():
    student = {
        "id": "stu-1",
        "name": "Alex Johnson",
        "department": "Computer Science & Engineering",
        "skills": ["React", "Node.js", "Docker", "AWS"],
        "interests": ["Cloud Architecture", "DevOps"],
        "bio": "Final year CSE student building cloud-native applications.",
    }
    mentors = [
        {
            "id": "alum-1",
            "name": "Mechanical Specialist",
            "department": "Mechanical Engineering",
            "skills": ["CAD", "Thermodynamics", "MATLAB"],
            "industry": "Manufacturing",
            "experienceYears": 4,
            "isAvailableForMentorship": True,
        },
        {
            "id": "alum-2",
            "name": "Sarah Jenkins",
            "department": "Computer Science & Engineering",
            "skills": ["AWS", "Docker", "Kubernetes", "Cloud Architecture"],
            "industry": "Cloud Computing",
            "experienceYears": 8,
            "isAvailableForMentorship": True,
        },
    ]

    ranked = rank_mentors(student, mentors)
    assert len(ranked) == 2
    assert ranked[0]["mentor_id"] == "alum-2"
    assert ranked[0]["match_score"] > ranked[1]["match_score"]
    assert "AWS" in ranked[0]["matched_skills"]


def test_job_fit_and_candidate_ranking():
    student = {
        "id": "stu-1",
        "skills": ["React", "TypeScript", "Tailwind CSS"],
        "cgpa": 8.9,
        "bio": "Frontend developer with strong React and UI engineering skills",
    }
    jobs = [
        {
            "id": "job-100",
            "title": "Frontend Engineering Intern",
            "company": "Morgan Stanley",
            "requiredSkills": ["React", "TypeScript", "Tailwind CSS"],
            "description": "Build modern React frontend portals",
        },
        {
            "id": "job-101",
            "title": "Embedded Firmware Engineer",
            "company": "Hardware Corp",
            "requiredSkills": ["C", "RTOS", "Verilog"],
            "description": "Low level firmware programming",
        },
    ]
    fits = rank_jobs_for_student(student, jobs)
    assert fits[0]["job_id"] == "job-100"
    assert fits[0]["fit_score"] > fits[1]["fit_score"]

    cand_ranks = rank_candidates_for_job(jobs[0], [
        student,
        {"id": "stu-2", "skills": ["Java", "Spring"], "cgpa": 7.5, "bio": "Backend engineer"},
    ])
    assert cand_ranks[0]["candidate_id"] == "stu-1"


def test_predictive_engagement_scoring():
    alumni = [
        {
            "id": "alum-2",
            "name": "Active Champion",
            "company": "Google",
            "jobTitle": "Staff Engineer",
            "bio": "Mentor and donor",
            "linkedinUrl": "https://linkedin.com/in/champ",
            "location": "Bengaluru",
            "skills": ["Cloud", "Go"],
            "loginCount": 22,
            "eventsRsvped": 4,
            "mentorshipsCount": 3,
            "jobsPosted": 2,
            "donationsCount": 2,
            "experienceYears": 9,
            "isAvailableForMentorship": True,
        },
        {
            "id": "alum-3",
            "name": "Dormant Alum",
            "skills": [],
            "loginCount": 1,
            "eventsRsvped": 0,
            "mentorshipsCount": 0,
            "jobsPosted": 0,
            "donationsCount": 0,
            "experienceYears": 1,
            "isAvailableForMentorship": False,
        },
    ]
    res = predict_engagement(alumni)
    assert res["summary"]["total_alumni"] == 2
    assert res["predictions"][0]["user_id"] == "alum-2"
    assert res["predictions"][0]["overall_score"] > res["predictions"][1]["overall_score"]
    assert res["predictions"][0]["tier"] == "Champion"


def test_chatbot_grounded_response():
    snapshot = {
        "mentors": [{"name": "Sarah Jenkins", "company": "Google", "jobTitle": "Senior Cloud Architect", "skills": ["AWS", "Kubernetes"]}],
        "jobs": [{"title": "Junior Cloud & DevOps Specialist", "company": "Google", "jobType": "Full-Time", "location": "Remote", "compensation": "₹12-18 LPA"}],
        "events": [{"title": "Annual Alumni Reunion 2026", "category": "Alumni Reunion", "eventDate": "2026-12-20", "location": "Main Auditorium"}],
        "campaigns": [],
        "my_applications": [],
        "stats": {"total_alumni": 5, "total_students": 4, "active_mentorships": 2, "pending_approvals": 2},
    }
    resp = answer_chat_query("Recommend a mentor at Google", {"role": "student", "name": "Alex"}, snapshot)
    assert resp["intent"] == "find_mentors"
    assert "Sarah Jenkins" in resp["reply"]


def test_chatbot_auth_navigation_and_fallback_intents():
    snapshot = {"mentors": [], "jobs": [], "events": [], "campaigns": [], "my_applications": [], "stats": {}}

    login_resp = answer_chat_query("how to login", {"role": "visitor", "name": "Guest"}, snapshot)
    assert login_resp["intent"] == "login_help"
    assert any(a["route"] == "/login" for a in login_resp["actions"])

    reg_resp = answer_chat_query("how to register", {"role": "visitor", "name": "Guest"}, snapshot)
    assert reg_resp["intent"] == "register_help"
    assert "6-digit OTP" in reg_resp["reply"]
    assert any(a["route"] == "/login?mode=register" for a in reg_resp["actions"])

    nav_resp = answer_chat_query("where is my profile and messages", {"role": "student", "name": "Alex"}, snapshot)
    assert nav_resp["intent"] == "navigation_help"
    assert "/messages" in nav_resp["reply"]

    unknown_resp = answer_chat_query("what is the weather on Mars", {"role": "visitor", "name": "Guest"}, snapshot)
    assert unknown_resp["intent"] == "fallback"
    assert "what is the weather on Mars" in unknown_resp["reply"]
    assert "AluminiConnect" in unknown_resp["reply"]


def test_ai_edge_security_and_volume_performance():
    # Empty/zero inputs return gracefully without ZeroDivisionError or KeyError
    assert rank_mentors({"id": "s1", "skills": []}, []) == []
    assert rank_jobs_for_student({"id": "s1", "skills": []}, []) == []
    assert rank_candidates_for_job({"id": "j1", "requiredSkills": []}, []) == []
    empty_pred = predict_engagement([])
    assert empty_pred["summary"]["total_alumni"] == 0

    # Extremely long & injection chatbot inputs handled safely without crashing
    snapshot = {"mentors": [], "jobs": [], "events": [], "campaigns": [], "my_applications": [], "stats": {}}
    sqli_chat = answer_chat_query("'; DROP TABLE users; -- <script>alert(1)</script>", {"role": "visitor", "name": "Guest"}, snapshot)
    assert sqli_chat["intent"] == "fallback"
    assert isinstance(sqli_chat["reply"], str)

    long_chat = answer_chat_query("help " * 500, {"role": "visitor", "name": "Guest"}, snapshot)
    assert isinstance(long_chat["reply"], str)

    # Volume performance test: rank 250 alumni profiles in < 1.5s
    bulk_alumni = [
        {
            "id": f"alum-{i}",
            "name": f"Alum {i}",
            "company": "TechCorp",
            "graduationYear": 2015 + (i % 10),
            "skills": ["Python", "React", "AWS"] if i % 2 == 0 else ["Java", "SQL"],
            "loginCount": i % 20,
            "eventsRsvped": i % 5,
            "mentorshipsCount": i % 3,
            "jobsPosted": i % 2,
            "donationsCount": i % 2,
            "isAvailableForMentorship": i % 2 == 0,
        }
        for i in range(250)
    ]
    t0 = time.perf_counter()
    ranked = rank_mentors({"id": "s1", "skills": ["Python", "AWS"], "department": "CSE"}, bulk_alumni)
    pred = predict_engagement(bulk_alumni)
    elapsed = time.perf_counter() - t0
    assert len(ranked) == 250
    assert pred["summary"]["total_alumni"] == 250
    assert elapsed < 1.5

    # Concurrent ASGI stress check (20 simultaneous /ai/chat requests)
    async def run_concurrent():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            tasks = [
                client.post("/ai/chat", json={"message": f"how to login {i}", "user_context": {"role": "visitor"}, "snapshot": snapshot})
                for i in range(20)
            ]
            responses = await asyncio.gather(*tasks)
            assert all(r.status_code == 200 for r in responses)

    asyncio.run(run_concurrent())
