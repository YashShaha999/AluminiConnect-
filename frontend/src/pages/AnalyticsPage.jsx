import { Download, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { StatusPill } from '../components/StatusPill';

export function AnalyticsPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    apiFetch('/admin/predictive-analytics').then(setData);
  }, []);

  async function downloadReport(type) {
    const csv = await apiFetch(`/admin/export/csv?type=${type}`);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aluminiconnect-${type}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!data) return <div className="p-8 text-sm text-slate-500">Computing ML engagement propensity predictions...</div>;

  const { predictions, summary, engine } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-sky-600" />
            Predictive Engagement Analytics &amp; Reports
          </h2>
          <p className="text-xs text-slate-500">
            Logistic propensity model scoring alumni likelihood to attend events, mentor students, and donate ({engine}).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['users', 'jobs', 'donations'].map((t) => (
            <button
              key={t}
              onClick={() => downloadReport(t)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold capitalize inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {t} CSV
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">Avg Engagement Score</div>
          <div className="text-3xl font-extrabold text-navy-900 mt-1">{summary.avg_engagement_score}%</div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">Likely Event Responders</div>
          <div className="text-3xl font-extrabold text-sky-700 mt-1">{summary.likely_event_responders}</div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">High-Propensity Mentors</div>
          <div className="text-3xl font-extrabold text-emerald-700 mt-1">{summary.likely_mentors}</div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500">Likely Scholarship Donors</div>
          <div className="text-3xl font-extrabold text-amber-600 mt-1">{summary.likely_donors}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3.5 px-5">Alumnus</th>
              <th className="py-3.5 px-4">Overall</th>
              <th className="py-3.5 px-4">Event RSVP %</th>
              <th className="py-3.5 px-4">Mentor %</th>
              <th className="py-3.5 px-4">Donation %</th>
              <th className="py-3.5 px-4">Tier</th>
              <th className="py-3.5 px-5">Recommended Outreach</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {predictions.map((row) => (
              <tr key={row.user_id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-5">
                  <div className="font-bold text-slate-900">{row.name}</div>
                  <div className="text-slate-500">
                    {row.company} • Batch {row.graduation_year}
                  </div>
                </td>
                <td className="py-3.5 px-4 font-extrabold text-navy-900">{row.overall_score}%</td>
                <td className="py-3.5 px-4">{row.event_response_prob}%</td>
                <td className="py-3.5 px-4">{row.mentorship_propensity}%</td>
                <td className="py-3.5 px-4">{row.donation_propensity}%</td>
                <td className="py-3.5 px-4">
                  <StatusPill status={row.tier} />
                </td>
                <td className="py-3.5 px-5 text-slate-600 max-w-xs">{row.recommended_outreach}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
