import {
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  HeartHandshake,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ChatbotWidget } from '../components/ChatbotWidget';

export function LandingPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    students: 4,
    alumni: 5,
    openJobs: 6,
    activeMentorships: 2,
    upcomingEvents: 3,
  });
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    apiFetch('/users/public-stats')
      .then((d) => {
        if (d.stats) setStats(d.stats);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-navy-900 text-white font-extrabold text-sm flex items-center justify-center">
              AC
            </div>
            <span className="font-bold text-slate-900 text-lg tracking-tight">AluminiConnect</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-navy-900 transition">Home</a>
            <a href="#about" className="hover:text-navy-900 transition">About</a>
            <a href="#how-it-works" className="hover:text-navy-900 transition">How It Works</a>
            <a href="#features" className="hover:text-navy-900 transition">Features</a>
            <a href="#contact" className="hover:text-navy-900 transition">Contact</a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition inline-flex items-center gap-1.5"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-navy-900 hover:bg-slate-100 transition"
                >
                  Login
                </Link>
                <Link
                  to="/login?mode=register"
                  className="px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition shadow-sm"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="home"
        className="bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white pt-16 pb-10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-center pb-14">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-sky-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Alumni Management Platform • SIH 25017
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Build Your Career Through Your Alumni Network.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              AluminiConnect connects students with alumni for real career opportunities, AI-matched
              mentorship, verified referrals, events, and institutional giving.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/login"
                className="px-6 py-3 rounded-xl bg-white text-navy-900 font-semibold text-sm hover:bg-slate-100 transition shadow-lg"
              >
                Login
              </Link>
              <Link
                to="/login?mode=register"
                className="px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-sm transition inline-flex items-center gap-2 shadow-lg shadow-sky-500/20"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <p className="text-xs text-slate-400">
              Connecting Students with Verified Alumni for Careers, Mentorship &amp; Institutional Growth.
            </p>
          </div>

          {/* Interactive Dashboard Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-slate-900/80 border border-white/15 shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="text-xs font-medium text-slate-300">AluminiConnect Dashboard</span>
                <span className="text-[11px] text-emerald-400 font-medium">● Live MERN + AI</span>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30">
                    <div className="text-[11px] text-indigo-200 font-medium">Available Jobs</div>
                    <div className="text-2xl font-bold mt-1">{stats.openJobs}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-sky-500/20 border border-sky-400/30">
                    <div className="text-[11px] text-sky-200 font-medium">Verified Alumni</div>
                    <div className="text-2xl font-bold mt-1">{stats.alumni}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-amber-500/20 border border-amber-400/30">
                    <div className="text-[11px] text-amber-200 font-medium">Active Mentorships</div>
                    <div className="text-2xl font-bold mt-1">{stats.activeMentorships}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30">
                    <div className="text-[11px] text-emerald-200 font-medium">Upcoming Events</div>
                    <div className="text-2xl font-bold mt-1">{stats.upcomingEvents}</div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  {[
                    { role: 'Junior Cloud & DevOps Specialist', org: 'Google • Remote • ₹12–18 LPA', badge: '94% AI Fit' },
                    { role: 'Frontend Engineering Intern', org: 'Morgan Stanley • Mumbai Hybrid', badge: 'Shortlisted' },
                    { role: 'AI/ML Platform Research Intern', org: 'Microsoft • Hyderabad Hybrid', badge: 'Referral' },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{item.role}</div>
                        <div className="text-[11px] text-slate-400">{item.org}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 text-[11px] font-semibold">
                        {item.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Stats Bar */}
        <div className="border-t border-white/10 bg-navy-950/60 pt-7 pb-2">
          <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
            <div>
              <div className="text-xl font-bold text-white">Ready ({stats.students})</div>
              <div className="text-xs text-slate-400 mt-0.5">Verified Students</div>
            </div>
            <div>
              <div className="text-xl font-bold text-white">Growing ({stats.alumni})</div>
              <div className="text-xs text-slate-400 mt-0.5">Alumni Network</div>
            </div>
            <div>
              <div className="text-xl font-bold text-white">Live ({stats.openJobs})</div>
              <div className="text-xs text-slate-400 mt-0.5">Job &amp; Referral Openings</div>
            </div>
            <div>
              <div className="text-xl font-bold text-white">Active ({stats.activeMentorships})</div>
              <div className="text-xs text-slate-400 mt-0.5">Mentorships</div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600">How It Works</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-2">
              Three core portals, one unified ecosystem
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Built for institutional alumni engagement — replacing scattered spreadsheets with verified,
              AI-assisted workflows.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: GraduationCap,
                title: '1. Students & Graduating Batches',
                desc: 'Verify via institute email + OTP, get AI-ranked mentor recommendations, apply for alumni referrals with live Fit Scores, and RSVP to workshops.',
                color: 'bg-sky-50 text-sky-700 border-sky-200',
              },
              {
                icon: Award,
                title: '2. Verified Alumni',
                desc: 'Post job referrals and internships, evaluate AI-ranked student applications, accept mentorship requests, mentor juniors, and fund scholarships.',
                color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
              },
              {
                icon: ShieldCheck,
                title: '3. Institute Administration',
                desc: 'Approve authentic alumni profiles, host reunions and career fairs, monitor ML predictive engagement scores, and export institutional CSV reports.',
                color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
              },
            ].map((card, i) => {
              const Icon = card.icon;
              return (
                <div key={i} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-4 ${card.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{card.title}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600">Why AluminiConnect</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-2">
              Single System of Record for Lifetime Institutional Relationships
            </h2>
            <p className="text-sm text-slate-600 mt-4 leading-relaxed">
              Higher-education institutions graduate thousands of engineers each year, yet track alumni
              across fragmented spreadsheets and informal chat groups. AluminiConnect unifies D1–D7
              data stores in MongoDB with Express REST APIs, React dashboards, and a Python ML engine.
            </p>
            <div className="grid sm:grid-cols-2 gap-3 mt-6">
              {[
                'Zero fragmented spreadsheets',
                'OTP + Admin verified profiles',
                'Structured 1-on-1 mentorship tracking',
                'ML engagement & donor insights',
              ].map((pt) => (
                <div key={pt} className="flex items-center gap-2 text-sm text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-navy-900 to-navy-800 p-8 text-white space-y-5 shadow-xl">
            <h3 className="text-lg font-bold">MERN + AI Microservice Stack</h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-white/10 border border-white/10">
                <div className="font-bold text-sky-300">MongoDB &amp; Mongoose</div>
                <p className="text-slate-300 mt-1">Centralized D1–D7 collections for users, jobs, mentorships, events, messages &amp; donations.</p>
              </div>
              <div className="p-4 rounded-xl bg-white/10 border border-white/10">
                <div className="font-bold text-emerald-300">Express.js + JWT</div>
                <p className="text-slate-300 mt-1">Modular REST API with role-based access control and OTP verification.</p>
              </div>
              <div className="p-4 rounded-xl bg-white/10 border border-white/10">
                <div className="font-bold text-amber-300">React.js + Tailwind</div>
                <p className="text-slate-300 mt-1">Responsive role-specific portals for Student, Alumni &amp; Institute Admin.</p>
              </div>
              <div className="p-4 rounded-xl bg-white/10 border border-white/10">
                <div className="font-bold text-purple-300">Python FastAPI + NumPy</div>
                <p className="text-slate-300 mt-1">TF-IDF mentor &amp; job matching, logistic engagement predictions &amp; NLP chatbot.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600">Core Capabilities</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-2">
              Intelligent Workflows Across Every Touchpoint
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: ShieldCheck,
                title: 'Verified Registration',
                desc: 'Institute-email 6-digit OTP verification paired with Admin approval keeps the alumni database 100% authentic.',
              },
              {
                icon: Sparkles,
                title: 'AI Mentorship Matching',
                desc: 'Hybrid rule-based + TF-IDF cosine similarity pairs students with alumni by skills, domain, and department.',
              },
              {
                icon: Bot,
                title: '24x7 Conversational Chatbot',
                desc: 'AluminiAI answers questions directly from live MongoDB data and navigates users across dashboards.',
              },
              {
                icon: BarChart3,
                title: 'Predictive Engagement Analytics',
                desc: 'Logistic propensity models score alumni likelihood to attend events, mentor students, or support scholarships.',
              },
              {
                icon: Briefcase,
                title: 'Smart Job & Referral Board',
                desc: 'Verified alumni post openings and referrals while AI scores and ranks student applicants by skill fit.',
              },
              {
                icon: HeartHandshake,
                title: 'Events, RSVPs & Donations',
                desc: 'Manage alumni reunions, tech workshops, and scholarship endowments with instant contribution receipts.',
              },
            ].map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div key={idx} className="bg-white rounded-2xl p-6 border border-slate-200 hover:border-sky-300 transition">
                  <Icon className="w-6 h-6 text-navy-900 mb-3" />
                  <h3 className="font-bold text-slate-900">{feat.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid md:grid-cols-2 gap-10">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600">Get In Touch</span>
            <h2 className="text-3xl font-extrabold text-slate-900">Institutional Alumni Cell</h2>
            <p className="text-sm text-slate-600">
              Need verification assistance, want to partner for campus hiring, or establish a batch scholarship?
            </p>
            <div className="space-y-3 pt-2 text-sm text-slate-700">
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-sky-600" />
                <span>alumni.cell@alumini.edu</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-sky-600" />
                <span>Smart India Hackathon 2025 • Team SIH 25017</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-sky-600" />
                <span>Department of Computer Science &amp; Engineering</span>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setContactSent(true);
            }}
            className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-4"
          >
            <h3 className="font-bold text-slate-900">Send an Inquiry</h3>
            <input
              required
              type="text"
              placeholder="Your Full Name"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
            />
            <input
              required
              type="email"
              placeholder="your@email.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="How can the Alumni Relations team help?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition"
            >
              Send Message
            </button>
            {contactSent && (
              <p className="text-xs text-emerald-700 font-medium">
                Inquiry received! Our Alumni Relations desk will respond shortly.
              </p>
            )}
          </form>
        </div>
      </section>

      <footer className="bg-navy-950 text-slate-400 py-8 text-center text-xs border-t border-white/10">
        AluminiConnect — Built with MongoDB, Express.js, React.js, Node.js &amp; Python AI/ML • SIH 25017
      </footer>

      <ChatbotWidget />
    </div>
  );
}
