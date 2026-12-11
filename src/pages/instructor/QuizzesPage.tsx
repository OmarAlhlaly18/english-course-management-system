import React, { useEffect, useState } from 'react';
import { CheckSquare, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';

interface CourseOpt {
  CourseID: number;
  CourseName: string;
}

interface QuizRow {
  QuizID: number;
  CourseID: number;
  CourseName: string;
  QuizTitle: string;
  TotalMarks: number;
  TimeLimitMinutes: number;
  QuestionCount: number;
  AttemptCount: number;
  AvgScore: number | null;
}

interface QuestionDraft {
  questionText: string;
  options: [string, string, string, string];
  correctIndex: number;
  marks: number;
}

const emptyQuestion = (): QuestionDraft => ({
  questionText: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  marks: 25,
});

export function QuizzesPage() {
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [courseId, setCourseId] = useState(0);
  const [quizTitle, setQuizTitle] = useState('');
  const [timeLimit, setTimeLimit] = useState(15);
  const [questions, setQuestions] = useState<QuestionDraft[]>([emptyQuestion(), emptyQuestion()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    const [cRes, qRes] = await Promise.all([
      api<{ courses: CourseOpt[] }>('/instructor/courses'),
      api<{ quizzes: QuizRow[] }>('/instructor/quizzes'),
    ]);
    setCourses(cRes.courses);
    setQuizzes(qRes.quizzes);
    if (!courseId && cRes.courses[0]) setCourseId(cRes.courses[0].CourseID);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const updateQuestion = (idx: number, patch: Partial<QuestionDraft>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options] as [string, string, string, string];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (questions.some((q) => !q.questionText.trim() || q.options.some((o) => !o.trim()))) {
      setError('Please complete all question prompts and 4 answer choices.');
      return;
    }
    setSaving(true);
    try {
      await api('/instructor/quizzes', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          quizTitle,
          timeLimitMinutes: timeLimit,
          questions,
        }),
      });
      setQuizTitle('');
      setQuestions([emptyQuestion(), emptyQuestion()]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create quiz.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this quiz and all student attempts?')) return;
    await api(`/instructor/quizzes/${id}`, { method: 'DELETE' });
    await load();
  };

  if (loading) return <LoadingSpinner label="Loading quizzes..." />;

  const totalDraftMarks = questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quizzes Management"
        subtitle="Build auto-graded multiple-choice English quizzes and track student scores."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Create New Quiz</h2>
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.CourseID} value={c.CourseID}>
                      {c.CourseName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time Limit (min)</label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quiz Title</label>
              <input
                type="text"
                required
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                placeholder="e.g. Modal Verbs & Conditionals Assessment"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Questions ({questions.length}) • Total Marks: {totalDraftMarks}
                </span>
                <button
                  type="button"
                  onClick={() => setQuestions((p) => [...p, emptyQuestion()])}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Question
                </button>
              </div>

              {questions.map((q, qIdx) => (
                <div key={qIdx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-700">Question {qIdx + 1}</span>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-500">Marks:</label>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={q.marks}
                        onChange={(e) => updateQuestion(qIdx, { marks: Number(e.target.value) })}
                        className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setQuestions((p) => p.filter((_, i) => i !== qIdx))}
                          className="text-rose-600 hover:text-rose-700 text-xs font-medium cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={q.questionText}
                    onChange={(e) => updateQuestion(qIdx, { questionText: e.target.value })}
                    placeholder="Enter question prompt..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => (
                      <label
                        key={oIdx}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                          q.correctIndex === oIdx
                            ? 'border-emerald-300 bg-emerald-50/80'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correctIndex === oIdx}
                          onChange={() => updateQuestion(qIdx, { correctIndex: oIdx })}
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                          placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                          className="w-full bg-transparent text-xs focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              {saving ? 'Publishing Quiz...' : 'Publish Quiz'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden h-fit">
          <div className="border-b border-slate-100 px-6 py-4 flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Published Quizzes ({quizzes.length})</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {quizzes.map((qz) => (
              <div key={qz.QuizID} className="p-5 hover:bg-slate-50/70">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900">{qz.QuizTitle}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{qz.CourseName}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge variant="indigo">{qz.QuestionCount} questions</Badge>
                      <Badge variant="slate">{qz.TotalMarks} marks</Badge>
                      <Badge variant="sky">{qz.AttemptCount} attempts</Badge>
                      {qz.AvgScore !== null && <Badge variant="emerald">Avg: {qz.AvgScore}</Badge>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(qz.QuizID)}
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    title="Delete quiz"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
