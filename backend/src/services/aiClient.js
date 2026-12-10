function getAiUrl() {
  const configured = String(process.env.AI_SERVICE_URL || '').trim();
  if (!configured && process.env.NODE_ENV === 'production') {
    return null;
  }
  return (configured || 'http://127.0.0.1:8001').replace(/\/$/, '');
}

async function postToAiService(path, payload) {
  const baseUrl = getAiUrl();
  if (!baseUrl) {
    return { ok: false, data: null };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`AI service HTTP ${res.status}`);
    }
    const data = await res.json();
    return { ok: true, data };
  } catch {
    return { ok: false, data: null };
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeSkill(s) {
  return String(s || '').trim().toLowerCase();
}

function computeOverlapScore(sourceSkills = [], targetSkills = [], baseBonus = 0) {
  const srcSet = new Set(sourceSkills.map(normalizeSkill).filter(Boolean));
  const matched = targetSkills.filter((s) => srcSet.has(normalizeSkill(s)));
  const missing = targetSkills.filter((s) => !srcSet.has(normalizeSkill(s)));
  const ratio = matched.length / Math.max(1, targetSkills.length);
  const score = Math.min(97, Math.max(48, Math.round(46 + ratio * 42 + baseBonus)));
  return { score, matched, missing };
}

export async function getAiHealth() {
  const baseUrl = getAiUrl();
  if (!baseUrl) {
    return { connected: false, status: 'fallback', engine: 'node-deterministic-fallback' };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1000);
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    if (res.ok) {
      const data = await res.json();
      return { connected: true, ...data };
    }
  } catch {
    // Fallback mode
  } finally {
    clearTimeout(timeout);
  }
  return { connected: false, status: 'fallback', engine: 'node-deterministic-fallback' };
}

export async function matchMentorsWithAi(student, mentors) {
  const remote = await postToAiService('/ai/mentorship-match', { student, mentors });
  if (remote.ok && remote.data?.matches) {
    return { engine: 'python-fastapi-ml', matches: remote.data.matches };
  }

  const studentSkills = [...(student.skills || []), ...(student.interests || [])];
  const matches = mentors
    .map((m) => {
      const { score, matched } = computeOverlapScore(
        studentSkills,
        m.skills || [],
        m.department === student.department ? 8 : 2
      );
      return {
        mentor_id: String(m.id || m._id),
        match_score: score,
        cosine_similarity: Number((score / 130).toFixed(3)),
        matched_skills: matched,
        growth_skills: (m.skills || []).filter((s) => !matched.includes(s)).slice(0, 3),
        match_reasons: matched.length
          ? [`Shares ${matched.length} skills: ${matched.slice(0, 3).join(', ')}`]
          : [`Experienced ${m.industry || 'industry'} mentor`],
      };
    })
    .sort((a, b) => b.match_score - a.match_score);

  return { engine: 'node-fallback', matches };
}

export async function rankJobsForStudentWithAi(student, jobs) {
  const remote = await postToAiService('/ai/job-fit', { student, jobs });
  if (remote.ok && remote.data?.fits) {
    return { engine: 'python-fastapi-ml', fits: remote.data.fits };
  }

  const fits = jobs
    .map((j) => {
      const { score, matched, missing } = computeOverlapScore(
        student.skills || [],
        j.requiredSkills || [],
        (student.cgpa || 7.5) >= 8.5 ? 6 : 2
      );
      return {
        job_id: String(j.id || j._id),
        fit_score: score,
        fit_label: score >= 82 ? 'Strong Match' : score >= 68 ? 'Good Fit' : 'Potential Fit',
        matched_skills: matched,
        missing_skills: missing,
      };
    })
    .sort((a, b) => b.fit_score - a.fit_score);

  return { engine: 'node-fallback', fits };
}

export async function rankCandidatesForJobWithAi(job, candidates) {
  const remote = await postToAiService('/ai/candidate-rank', { job, candidates });
  if (remote.ok && remote.data?.candidates) {
    return { engine: 'python-fastapi-ml', candidates: remote.data.candidates };
  }

  const ranked = candidates
    .map((c) => {
      const { score, matched, missing } = computeOverlapScore(
        c.skills || [],
        job.requiredSkills || [],
        (c.cgpa || 7.5) >= 8.5 ? 6 : 2
      );
      return {
        candidate_id: String(c.id || c._id),
        fit_score: score,
        fit_label: score >= 82 ? 'Strong Match' : score >= 68 ? 'Good Fit' : 'Potential Fit',
        matched_skills: matched,
        missing_skills: missing,
      };
    })
    .sort((a, b) => b.fit_score - a.fit_score);

  return { engine: 'node-fallback', candidates: ranked };
}

export async function predictEngagementWithAi(alumniRecords) {
  const remote = await postToAiService('/ai/predictive-analytics', { alumni: alumniRecords });
  if (remote.ok && remote.data?.predictions) {
    return { engine: 'python-fastapi-ml', ...remote.data };
  }

  const predictions = alumniRecords
    .map((a) => {
      const score = Math.min(
        96,
        Math.max(
          28,
          Math.round(
            30 +
              Math.min(20, (a.loginCount || 1) * 1.1) +
              (a.eventsRsvped || 0) * 10 +
              (a.mentorshipsCount || 0) * 12 +
              (a.jobsPosted || 0) * 10 +
              (a.donationsCount || 0) * 12
          )
        )
      );
      const tier =
        score >= 75
          ? 'Champion'
          : score >= 58
            ? 'High Potential'
            : score >= 42
              ? 'Moderate'
              : 'Needs Re-engagement';
      return {
        user_id: String(a.id || a._id),
        name: a.name,
        company: a.company || 'Independent',
        graduation_year: a.graduationYear,
        overall_score: score,
        event_response_prob: Math.min(95, score + 4),
        mentorship_propensity: Math.min(95, score + (a.isAvailableForMentorship ? 6 : -10)),
        donation_propensity: Math.min(95, Math.max(20, score - 4)),
        tier,
        recommended_outreach:
          tier === 'Needs Re-engagement'
            ? 'Send personalized batch reunion & alumni spotlight digest'
            : 'Invite to mentor final-year students & speak at upcoming webinar',
      };
    })
    .sort((a, b) => b.overall_score - a.overall_score);

  const tierCounts = predictions.reduce((acc, p) => {
    acc[p.tier] = (acc[p.tier] || 0) + 1;
    return acc;
  }, {});

  return {
    engine: 'node-fallback',
    predictions,
    summary: {
      total_alumni: predictions.length,
      avg_engagement_score: predictions.length
        ? Math.round(predictions.reduce((s, p) => s + p.overall_score, 0) / predictions.length)
        : 0,
      tier_counts: tierCounts,
      likely_event_responders: predictions.filter((p) => p.event_response_prob >= 60).length,
      likely_donors: predictions.filter((p) => p.donation_propensity >= 55).length,
      likely_mentors: predictions.filter((p) => p.mentorship_propensity >= 60).length,
    },
  };
}

export async function chatWithAi(message, userContext, snapshot) {
  const remote = await postToAiService('/ai/chat', {
    message,
    user_context: userContext,
    snapshot,
  });
  if (remote.ok && remote.data?.reply) {
    return { engine: 'python-fastapi-ml', ...remote.data };
  }

  const q = String(message || '').toLowerCase().trim();
  const isVisitor = userContext?.role === 'visitor';
  if (q.includes('register') || q.includes('sign up') || q.includes('signup') || q.includes('create account')) {
    return {
      engine: 'node-fallback',
      intent: 'register_help',
      reply: 'Open Verified Registration (/login?mode=register), select Student or Alumni, verify your email with the 6-digit OTP, and submit. Alumni accounts await Institute Admin approval.',
      actions: [
        { label: 'Open Registration', route: '/login?mode=register' },
        { label: 'Go to Login', route: '/login' },
      ],
      suggestions: ['How to login?', 'Upcoming events'],
    };
  }
  if (q.includes('login') || q.includes('log in') || q.includes('sign in') || q.includes('signin') || q.includes('demo')) {
    return {
      engine: 'node-fallback',
      intent: 'login_help',
      reply: 'Go to /login and enter your registered Email or Roll Number & password, or click any Quick Demo Credentials button (password: 123456).',
      actions: [
        { label: 'Go to Login', route: '/login' },
        { label: 'Create Account', route: '/login?mode=register' },
      ],
      suggestions: ['How to register?', 'Show open jobs'],
    };
  }
  if (q.includes('mentor')) {
    const names = (snapshot.mentors || []).slice(0, 3).map((m) => `${m.name} (${m.company})`).join(', ');
    return {
      engine: 'node-fallback',
      intent: 'find_mentors',
      reply: `Top verified alumni mentors available right now: ${names || 'Browse the Mentorship Explorer'}.`,
      actions: [isVisitor ? { label: 'Login to Explore Mentors', route: '/login' } : { label: 'Explore Mentors', route: '/mentorship' }],
      suggestions: ['Show open jobs', 'Upcoming events'],
    };
  }
  if (q.includes('job') || q.includes('intern') || q.includes('referral')) {
    return {
      engine: 'node-fallback',
      intent: 'find_jobs',
      reply: `There are ${(snapshot.jobs || []).length} open jobs and internships posted by verified alumni.`,
      actions: [isVisitor ? { label: 'Login to View Jobs', route: '/login' } : { label: 'Open Job Board', route: '/jobs' }],
      suggestions: ['Find mentors', 'Upcoming events'],
    };
  }
  if (q.includes('event') || q.includes('reunion') || q.includes('rsvp')) {
    return {
      engine: 'node-fallback',
      intent: 'upcoming_events',
      reply: `There are ${(snapshot.events || []).length} upcoming institutional & alumni events ready for RSVP.`,
      actions: [isVisitor ? { label: 'Login to RSVP', route: '/login' } : { label: 'View Events', route: '/events' }],
      suggestions: ['Find mentors', 'Show open jobs'],
    };
  }
  if (q.includes('donat') || q.includes('scholarship') || q.includes('fund') || q.includes('campaign')) {
    return {
      engine: 'node-fallback',
      intent: 'donations_info',
      reply: `There are ${(snapshot.campaigns || []).length} active scholarship & campus giving campaigns.`,
      actions: [isVisitor ? { label: 'Login to Contribute', route: '/login' } : { label: 'Explore Campaigns', route: '/donations' }],
      suggestions: ['Upcoming events', 'Find mentors'],
    };
  }
  if (['hi', 'hello', 'hey', 'help'].some((g) => q === g || q.startsWith(`${g} `))) {
    return {
      engine: 'node-fallback',
      intent: 'greeting',
      reply: `Hi ${userContext?.name || 'there'}! I can help you with login/registration, alumni mentors, job referrals, upcoming events, or donation campaigns.`,
      actions: isVisitor
        ? [{ label: 'Go to Login', route: '/login' }, { label: 'Register', route: '/login?mode=register' }]
        : [{ label: 'Go to Dashboard', route: '/dashboard' }],
      suggestions: isVisitor ? ['How to login?', 'How to register?', 'Show open jobs'] : ['Recommend mentors', 'Show open jobs', 'Upcoming events'],
    };
  }
  return {
    engine: 'node-fallback',
    intent: 'fallback',
    reply: `I don't have a specific answer for "${message}" yet. Try asking about login, OTP registration, AI mentors, referral jobs, events, or donation campaigns.`,
    actions: isVisitor
      ? [{ label: 'Go to Login', route: '/login' }, { label: 'Create Account', route: '/login?mode=register' }]
      : [{ label: 'Go to Dashboard', route: '/dashboard' }, { label: 'Alumni Directory', route: '/directory' }],
    suggestions: isVisitor ? ['How to login?', 'How to register?', 'Upcoming events'] : ['Recommend mentors', 'Show open jobs', 'Upcoming events'],
  };
}
