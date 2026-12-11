import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CheckSquare, Clock, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

interface QuizSummary {
  QuizID: number;
  CourseName: string;
  LevelName: string;
  QuizTitle: string;
  TotalMarks: number;
  TimeLimitMinutes: number;
  QuestionCount: number;
  LastScore: number | null;
  AttemptCount: number;
}

interface QuizQuestion {
  QuestionID: number;
  QuestionText: string;
  Options: string[];
  Marks: number;
}

interface QuizResult {
  score: number;
  totalMarks: number;
  percentage: number;
  breakdown: Array<{
    QuestionID: number;
    QuestionText: string;
    Options: string[];
    SelectedIndex: number;
    CorrectIndex: number;
    IsCorrect: boolean;
    EarnedMarks: number;
    MaxMarks: number;
  }>;
}

export function TakeQuizPage() {
  const { quizId } = useParams();
  const { refreshMe } = useAuth();

  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<{ QuizTitle: string; CourseName: string; TotalMarks: number; TimeLimitMinutes: number } | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setResult(null);
    setAnswers({});
    setError('');

    if (!quizId) {
      api<{ quizzes: QuizSummary[] }>('/student/quizzes')
        .then((d) => setQuizzes(d.quizzes))
        .finally(() => setLoading(false));
    } else {
      api<{ quiz: typeof activeQuiz; questions: QuizQuestion[] }>(`/student/quizzes/${quizId}`)
        .then((d) => {
          setActiveQuiz(d.quiz);
          setQuestions(d.questions);
        })
        .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load quiz.'))
        .finally(() => setLoading(false));
    }
  }, [quizId]);

  const handleSubmit = async () => {
    if (!quizId) return;
    if (questions.some((_, idx) => answers[idx] === undefined)) {
      setError('Please answer every question before submitting.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const orderedAnswers = questions.map((_, idx) => answers[idx]);
      const res = await api<QuizResult>(`/student/quizzes/${quizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: orderedAnswers }),
      });
      setResult(res);
      await refreshMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading quiz..." />;

  // List view when no :quizId
  if (!quizId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Course Quizzes"
          subtitle="Select a quiz from your enrolled courses to test your grammar, vocabulary, and comprehension."
        />
        {quizzes.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No quizzes available"
            description="Enroll in a course to access interactive quizzes."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((qz) => (
              <Card key={qz.QuizID} className="p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="indigo">{qz.LevelName}</Badge>
                    {qz.LastScore !== null ? (
                      <Badge variant="emerald">
                        Score: {qz.LastScore}/{qz.TotalMarks}
                      </Badge>
                    ) : (
                      <Badge variant="amber">Not Taken</Badge>
                    )}
                  </div>
                  <h2 className="mt-3 text-base font-bold text-slate-900">{qz.QuizTitle}</h2>
                  <p className="mt-1 text-xs text-slate-500">{qz.CourseName}</p>
                  <div className="mt-4 flex items-center gap-4 text-xs text-slate-600">
                    <span>{qz.QuestionCount} questions</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {qz.TimeLimitMinutes} min
                    </span>
                    <span>•</span>
                    <span>{qz.TotalMarks} marks</span>
                  </div>
                </div>
                <Link
                  to={`/student/quizzes/${qz.QuizID}`}
                  className="mt-5 block w-full rounded-lg bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  {qz.AttemptCount > 0 ? 'Retake Quiz' : 'Start Quiz'}
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (error && !activeQuiz) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-rose-600">{error}</p>
        <Link to="/student/quizzes" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          ← Back to Quizzes
        </Link>
      </Card>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={activeQuiz?.QuizTitle || 'Quiz'}
        subtitle={`${activeQuiz?.CourseName} • ${questions.length} questions • ${activeQuiz?.TotalMarks} total marks`}
        action={
          <Link
            to="/student/quizzes"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            All Quizzes
          </Link>
        }
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {result ? (
        <div className="space-y-6">
          <Card className="p-6 border-emerald-200 bg-emerald-50/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Quiz Graded</p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900">
                  You scored {result.score} / {result.totalMarks} ({result.percentage}%)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Your score has been saved to My Grades and your progress tracker.
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  to="/student/grades"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  View My Grades
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setAnswers({});
                  }}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Retry Quiz
                </button>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            {result.breakdown.map((item, idx) => (
              <Card key={item.QuestionID} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-slate-900">
                    {idx + 1}. {item.QuestionText}
                  </h3>
                  {item.IsCorrect ? (
                    <Badge variant="emerald">
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> +{item.EarnedMarks}
                    </Badge>
                  ) : (
                    <Badge variant="rose">
                      <XCircle className="mr-1 h-3.5 w-3.5" /> 0/{item.MaxMarks}
                    </Badge>
                  )}
                </div>
                <div className="mt-3 space-y-1.5">
                  {item.Options.map((opt, oIdx) => {
                    const isCorrectOpt = oIdx === item.CorrectIndex;
                    const isSelectedOpt = oIdx === item.SelectedIndex;
                    let cls = 'border-slate-200 bg-white text-slate-700';
                    if (isCorrectOpt) cls = 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                    else if (isSelectedOpt && !isCorrectOpt) cls = 'border-rose-300 bg-rose-50 text-rose-900';
                    return (
                      <div key={oIdx} className={`rounded-lg border px-3.5 py-2 text-sm ${cls}`}>
                        {opt}
                        {isCorrectOpt && <span className="ml-2 text-xs font-semibold text-emerald-700">✓ Correct</span>}
                        {isSelectedOpt && !isCorrectOpt && (
                          <span className="ml-2 text-xs font-semibold text-rose-700">✗ Your answer</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <Card key={q.QuestionID} className="p-6">
              <div className="flex items-start justify-between gap-2 mb-3">
                <h3 className="text-base font-semibold text-slate-900">
                  {idx + 1}. {q.QuestionText}
                </h3>
                <Badge variant="slate">{q.Marks} marks</Badge>
              </div>
              <div className="space-y-2">
                {q.Options.map((opt, oIdx) => {
                  const chosen = answers[idx] === oIdx;
                  return (
                    <label
                      key={oIdx}
                      className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm cursor-pointer transition ${
                        chosen
                          ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 font-medium'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${idx}`}
                        checked={chosen}
                        onChange={() => setAnswers((prev) => ({ ...prev, [idx]: oIdx }))}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </Card>
          ))}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting Quiz...' : 'Submit Quiz Answers'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
