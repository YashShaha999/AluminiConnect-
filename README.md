# AluminiConnect — Centralized Alumni Data & Engagement Platform (SIH 25017)

A full-fledged **MERN Stack (MongoDB, Express.js, React.js, Node.js)** + **Python FastAPI/NumPy AI & ML Microservice** built for higher-education institutions to replace fragmented alumni spreadsheets with a unified, intelligent digital ecosystem.

## Architecture Overview

- **Frontend (`frontend/`)**: React 18 + Vite + Tailwind CSS + React Router + Lucide Icons
  - Public Landing Page (`Home`, `About`, `How It Works`, `Features`, `Contact`)
  - Split Auth Portal with **Email + Password (OTP)**, **College ID Card (Admin Approval)**, **Roll Number / Email Login**, and **Settings Email Linking**
  - Role-Based Portals for **Student**, **Alumni**, and **Institute Admin**
  - Centralized Alumni Directory, Smart Job & Referral Board, AI Mentorship Explorer, Events & RSVPs, Fundraising & Donations with instant receipts, Direct Messaging, Notifications, and **AluminiAI 24x7 Chatbot**
- **Backend API (`backend/`)**: Node.js + Express.js + Mongoose + JWT + bcryptjs
  - Modular REST endpoints for Auth, Directory (`D1`), Jobs (`D2`), Applications (`D3`), Mentorship (`D4`), Direct Messaging (`D5`), Events & RSVPs (`D6`), Campaigns & Donations (`D7`), Notifications, Admin Governance, CSV Exports, and AI proxy
- **AI / ML Microservice (`ai-service/`)**: Python FastAPI + NumPy
  - `POST /ai/mentorship-match` — Hybrid rule-based + TF-IDF cosine similarity mentor matching
  - `POST /ai/job-fit` & `POST /ai/candidate-rank` — Bidirectional skill-fit scoring for students and candidate ranking for alumni
  - `POST /ai/predictive-analytics` — Logistic propensity scoring for Event RSVPs, Mentorship, and Donations
  - `POST /ai/chat` — Grounded NLP conversational assistant using live database state

## Quick Start

### Prerequisites
- Node.js 20+ (tested on v24.12.0)
- MongoDB (`MONGODB_URI` in `.env`)
- Python 3.10+ (`fastapi`, `uvicorn`, `numpy`, `pydantic`, `pytest`)

### 1. Install Dependencies
```bash
npm run install:all
pip install -r ai-service/requirements.txt
```

### 2. Configure Environment
Copy `.env.example` to `.env` and set `MONGODB_URI`, `JWT_SECRET`, and `AI_SERVICE_URL`.

### 3. Start All Services Together
```bash
npm run dev
```
- **Frontend Portal**: `http://localhost:5173`
- **Express + MongoDB API**: `http://127.0.0.1:5000`
- **Python AI/ML Service**: `http://127.0.0.1:8001`

## Automated Tests & Build Verification
```bash
npm run test:ai
npm run test:backend
npm run build
```

## Deploy Backend to Render
The repository includes a Render Blueprint ([`render.yaml`](render.yaml)) pre-configured for the Express + MongoDB backend:

1. Create a new **Web Service** (or **Blueprint**) on Render linked to this repository (`main` branch).
2. Use these service settings if configuring manually:
   - **Root Directory**: `backend`
   - **Build Command**: `npm ci`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Configure Environment Variables on Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas URI>` (whitelist `0.0.0.0/0` or Render outbound IPs in MongoDB Atlas Network Access)
   - `JWT_SECRET=<strong random secret>`
   - `CORS_ORIGIN=<comma-separated frontend origins, optional>`
   - `AI_SERVICE_URL=<optional deployed FastAPI URL; falls back cleanly to built-in Node engine if omitted>`
   - Do **not** set `PORT` manually; Render injects `PORT` dynamically.
