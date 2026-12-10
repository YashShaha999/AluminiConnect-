"""
FastAPI entrypoint for AluminiConnect AI / ML Microservice (Port 8001).
"""

from typing import Any, Dict, List

from fastapi import FastAPI
from pydantic import BaseModel, Field

from ml_engine import (
    answer_chat_query,
    predict_engagement,
    rank_candidates_for_job,
    rank_jobs_for_student,
    rank_mentors,
)

app = FastAPI(
    title="AluminiConnect AI/ML Service",
    version="1.0.0",
    description="AI Mentorship Matching, Job Fit Scoring, Predictive Engagement Analytics & Conversational NLP Assistant",
)


class MentorshipMatchRequest(BaseModel):
    student: Dict[str, Any]
    mentors: List[Dict[str, Any]] = Field(default_factory=list)


class JobFitRequest(BaseModel):
    student: Dict[str, Any]
    jobs: List[Dict[str, Any]] = Field(default_factory=list)


class CandidateRankRequest(BaseModel):
    job: Dict[str, Any]
    candidates: List[Dict[str, Any]] = Field(default_factory=list)


class PredictiveAnalyticsRequest(BaseModel):
    alumni: List[Dict[str, Any]] = Field(default_factory=list)


class ChatRequest(BaseModel):
    message: str
    user_context: Dict[str, Any] = Field(default_factory=dict)
    snapshot: Dict[str, Any] = Field(default_factory=dict)


@app.get("/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "service": "aluminiconnect-ai-ml", "engine": "numpy-tfidf-logistic"}


@app.post("/ai/mentorship-match")
def mentorship_match(payload: MentorshipMatchRequest) -> Dict[str, Any]:
    return {"matches": rank_mentors(payload.student, payload.mentors)}


@app.post("/ai/job-fit")
def job_fit(payload: JobFitRequest) -> Dict[str, Any]:
    return {"fits": rank_jobs_for_student(payload.student, payload.jobs)}


@app.post("/ai/candidate-rank")
def candidate_rank(payload: CandidateRankRequest) -> Dict[str, Any]:
    return {"candidates": rank_candidates_for_job(payload.job, payload.candidates)}


@app.post("/ai/predictive-analytics")
def predictive_analytics(payload: PredictiveAnalyticsRequest) -> Dict[str, Any]:
    return predict_engagement(payload.alumni)


@app.post("/ai/chat")
def chat(payload: ChatRequest) -> Dict[str, Any]:
    return answer_chat_query(payload.message, payload.user_context, payload.snapshot)

