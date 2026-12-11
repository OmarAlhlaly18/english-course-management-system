import { useEffect, useState } from 'react';
import { CheckCircle2, FileCheck2, MessageSquare } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

interface SubmissionRow {
  SubmissionID: number;
  AssignmentID: number;
  AssignmentTitle: string;
  MaxMarks: number;
  CourseName: string;
  StudentName: string;
  StudentEmail: string;
  SubmissionDate: string;
  Status: 'Submitted' | 'Graded' | 'Needs Revision';
  Content: string;
  Feedback: string;
  Grade: number | null;
}

export function SubmissionsReviewPage() {
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [filter, setFilter] = useState<'All' | 'Submitted' | 'Graded' | 'Needs Revision'>('All');
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [grade, setGrade] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const d = await api<{ submissions: SubmissionRow[] }>('/instructor/submissions');
    setSubmissions(d.submissions);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const openReview = (sub: SubmissionRow) => {
    setActiveId(sub.SubmissionID);
    setGrade(sub.Grade !== null ? String(sub.Grade) : '90');
    setFeedback(sub.Feedback || '');
  };

  const submitReview = async (subId: number, status: 'Graded' | 'Needs Revision') => {
    setSaving(true);
    try {
      await api(`/instructor/submissions/${subId}/review`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
          grade: status === 'Graded' ? Number(grade) : null,
          feedback,
        }),
      });
      setActiveId(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const filtered = submissions.filter((s) => (filter === 'All' ? true : s.Status === filter));

  if (loading) return <LoadingSpinner label="Loading student submissions..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Submissions Review"
        subtitle="Inspect student work, award marks, and send personalized feedback notifications."
        action={
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Submitted', 'Graded', 'Needs Revision'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  filter === tab
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No submissions in this view"
          description="Student assignment submissions matching this status will appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => {
            const isReviewing = activeId === sub.SubmissionID;
            return (
              <Card key={sub.SubmissionID} className="p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{sub.AssignmentTitle}</h3>
                      <Badge variant="indigo">{sub.CourseName}</Badge>
                      {sub.Status === 'Submitted' && <Badge variant="amber">Pending Review</Badge>}
                      {sub.Status === 'Graded' && (
                        <Badge variant="emerald">
                          Graded: {sub.Grade}/{sub.MaxMarks}
                        </Badge>
                      )}
                      {sub.Status === 'Needs Revision' && <Badge variant="rose">Needs Revision</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Submitted by <span className="font-semibold text-slate-700">{sub.StudentName}</span> ({sub.StudentEmail}) on{' '}
                      {sub.SubmissionDate.slice(0, 16)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (isReviewing ? setActiveId(null) : openReview(sub))}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {isReviewing ? 'Close Review' : sub.Status === 'Graded' ? 'Update Grade' : 'Grade & Review'}
                  </button>
                </div>

                <div className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Student Response
                  </p>
                  <p className="whitespace-pre-line text-sm text-slate-800">{sub.Content}</p>
                </div>

                {sub.Feedback && !isReviewing && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900">
                    <MessageSquare className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
                    <div>
                      <span className="font-semibold">Instructor Feedback:</span> {sub.Feedback}
                    </div>
                  </div>
                )}

                {isReviewing && (
                  <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Grade (out of {sub.MaxMarks})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={sub.MaxMarks}
                          value={grade}
                          onChange={(e) => setGrade(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Feedback for Student
                        </label>
                        <input
                          type="text"
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="Highlight strengths and grammar/vocabulary improvements..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => submitReview(sub.SubmissionID, 'Needs Revision')}
                        className="rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        Request Revision
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => submitReview(sub.SubmissionID, 'Graded')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Save Grade & Notify Student
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
