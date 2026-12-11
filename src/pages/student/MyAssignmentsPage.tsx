import { useEffect, useState } from 'react';
import { ClipboardList, MessageSquare, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';

interface StudentAssignment {
  AssignmentID: number;
  CourseName: string;
  LevelName: string;
  Title: string;
  Description: string;
  DueDate: string;
  MaxMarks: number;
  SubmissionID: number | null;
  SubmissionDate: string | null;
  SubmissionStatus: 'Submitted' | 'Graded' | 'Needs Revision' | null;
  SubmissionContent: string | null;
  Feedback: string | null;
  Grade: number | null;
}

export function MyAssignmentsPage() {
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [responseText, setResponseText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const d = await api<{ assignments: StudentAssignment[] }>('/student/assignments');
    setAssignments(d.assignments);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const openSubmit = (a: StudentAssignment) => {
    setActiveId(a.AssignmentID);
    setResponseText(a.SubmissionContent || '');
  };

  const handleSubmit = async (assignmentId: number) => {
    if (!responseText.trim()) return;
    setSubmitting(true);
    try {
      await api(`/student/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ content: responseText }),
      });
      setActiveId(null);
      setResponseText('');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your assignments..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Assignments"
        subtitle="View assignment prompts, submit your written responses, and read instructor feedback."
      />

      {assignments.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assignments yet"
          description="Enroll in an English course to see assignments and deadlines."
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((a) => {
            const isOpen = activeId === a.AssignmentID;
            return (
              <Card key={a.AssignmentID} className="p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{a.Title}</h2>
                      <Badge variant="indigo">{a.CourseName}</Badge>
                      {a.SubmissionStatus === 'Graded' && (
                        <Badge variant="emerald">
                          Graded: {a.Grade}/{a.MaxMarks}
                        </Badge>
                      )}
                      {a.SubmissionStatus === 'Submitted' && <Badge variant="sky">Submitted</Badge>}
                      {a.SubmissionStatus === 'Needs Revision' && <Badge variant="rose">Needs Revision</Badge>}
                      {!a.SubmissionStatus && <Badge variant="amber">Not Submitted</Badge>}
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{a.Description}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      Due Date: <span className="font-semibold text-slate-700">{a.DueDate}</span> • Max Marks:{' '}
                      {a.MaxMarks}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (isOpen ? setActiveId(null) : openSubmit(a))}
                    className="shrink-0 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    {isOpen ? 'Cancel' : a.SubmissionStatus ? 'Edit / Resubmit' : 'Submit Work'}
                  </button>
                </div>

                {a.SubmissionContent && !isOpen && (
                  <div className="mt-4 rounded-lg border border-slate-200/80 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Your Submission ({a.SubmissionDate?.slice(0, 16)})
                    </p>
                    <p className="whitespace-pre-line text-sm text-slate-800">{a.SubmissionContent}</p>
                  </div>
                )}

                {a.Feedback && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900">
                    <MessageSquare className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
                    <div>
                      <span className="font-semibold">Instructor Feedback:</span> {a.Feedback}
                    </div>
                  </div>
                )}

                {isOpen && (
                  <div className="mt-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
                    <label className="block text-xs font-semibold text-slate-700">Your Assignment Response</label>
                    <textarea
                      rows={5}
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      placeholder="Write your essay, dialogue, or response clearly..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={submitting || !responseText.trim()}
                        onClick={() => handleSubmit(a.AssignmentID)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {submitting ? 'Submitting...' : 'Submit Assignment'}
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
