import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, Circle, ClipboardList, Clock, PlayCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader, ProgressBar } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

interface LessonItem {
  LessonID: number;
  LessonTitle: string;
  Content: string;
  OrderIndex: number;
  DurationMinutes: number;
  IsCompleted: number;
}

interface CourseDetailResponse {
  course: {
    CourseID: number;
    CourseName: string;
    Description: string;
    LevelName: string;
    InstructorName: string;
    IsEnrolled: number;
  };
  lessons: LessonItem[];
  assignments: Array<{
    AssignmentID: number;
    Title: string;
    DueDate: string;
    SubmissionStatus: string | null;
    Grade: number | null;
    MaxMarks: number;
  }>;
  quizzes: Array<{
    QuizID: number;
    QuizTitle: string;
    TotalMarks: number;
    QuestionCount: number;
    BestScore: number | null;
  }>;
}

export function CourseDetailsPage() {
  const { id } = useParams();
  const { refreshMe } = useAuth();
  const [data, setData] = useState<CourseDetailResponse | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);

  const load = async () => {
    const d = await api<CourseDetailResponse>(`/student/courses/${id}`);
    setData(d);
    if (!activeLessonId && d.lessons[0]) {
      setActiveLessonId(d.lessons[0].LessonID);
    }
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [id]);

  const toggleLesson = async (lessonId: number) => {
    await api(`/student/lessons/${lessonId}/toggle-complete`, { method: 'POST' });
    await load();
  };

  const handleEnroll = async () => {
    setEnrolling(true);
    try {
      await api(`/student/courses/${id}/enroll`, { method: 'POST' });
      await Promise.all([load(), refreshMe()]);
    } finally {
      setEnrolling(false);
    }
  };

  if (loading || !data) return <LoadingSpinner label="Loading course content..." />;

  const { course, lessons, assignments, quizzes } = data;
  const activeLesson = lessons.find((l) => l.LessonID === activeLessonId) ?? lessons[0];
  const completedCount = lessons.filter((l) => Boolean(l.IsCompleted)).length;
  const progressPct = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={course.CourseName}
        subtitle={`${course.LevelName} • Instructor: ${course.InstructorName}`}
        action={
          <Link
            to="/student/courses"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            All Courses
          </Link>
        }
      />

      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm text-slate-600">{course.Description}</p>
          </div>
          {course.IsEnrolled ? (
            <div className="min-w-[200px]">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-600">
                  {completedCount}/{lessons.length} lessons completed
                </span>
                <span className="font-bold text-indigo-700">{progressPct}%</span>
              </div>
              <ProgressBar value={progressPct} color="emerald" />
            </div>
          ) : (
            <button
              type="button"
              onClick={handleEnroll}
              disabled={enrolling}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              {enrolling ? 'Enrolling...' : 'Enroll to Track Progress'}
            </button>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Lessons List */}
        <Card className="overflow-hidden h-fit">
          <div className="border-b border-slate-100 px-5 py-4 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Course Lessons</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {lessons.map((l, idx) => {
              const active = activeLesson?.LessonID === l.LessonID;
              const done = Boolean(l.IsCompleted);
              return (
                <button
                  key={l.LessonID}
                  type="button"
                  onClick={() => setActiveLessonId(l.LessonID)}
                  className={`w-full flex items-start gap-3 px-5 py-3.5 text-left transition cursor-pointer ${
                    active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-slate-300 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${active ? 'text-indigo-700' : 'text-slate-900'}`}>
                      {idx + 1}. {l.LessonTitle}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3 w-3" /> {l.DurationMinutes} min
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Lesson Content Reader */}
        <div className="lg:col-span-2 space-y-6">
          {activeLesson ? (
            <Card className="p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
                <div>
                  <Badge variant="indigo">{activeLesson.DurationMinutes} minutes</Badge>
                  <h2 className="mt-2 text-xl font-bold text-slate-900">{activeLesson.LessonTitle}</h2>
                </div>
                {Boolean(course.IsEnrolled) && (
                  <button
                    type="button"
                    onClick={() => toggleLesson(activeLesson.LessonID)}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                      activeLesson.IsCompleted
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {activeLesson.IsCompleted ? 'Completed (Undo)' : 'Mark Lesson Complete'}
                  </button>
                )}
              </div>
              <div className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {activeLesson.Content}
              </div>
            </Card>
          ) : (
            <Card className="p-8 text-center text-sm text-slate-500">No lessons published yet.</Card>
          )}

          {/* Course Assignments & Quizzes */}
          <div className="grid gap-6 sm:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-indigo-600" />
                  Course Assignments
                </h3>
                <Link to="/student/assignments" className="text-xs font-semibold text-indigo-600">
                  Open →
                </Link>
              </div>
              <div className="space-y-2.5">
                {assignments.map((a) => (
                  <div key={a.AssignmentID} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <p className="text-sm font-semibold text-slate-900">{a.Title}</p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>Due {a.DueDate}</span>
                      <Badge variant={a.SubmissionStatus === 'Graded' ? 'emerald' : 'slate'}>
                        {a.SubmissionStatus || 'Pending'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <PlayCircle className="h-4 w-4 text-indigo-600" />
                  Course Quizzes
                </h3>
              </div>
              <div className="space-y-2.5">
                {quizzes.map((q) => (
                  <div key={q.QuizID} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <p className="text-sm font-semibold text-slate-900">{q.QuizTitle}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        {q.QuestionCount} questions • {q.TotalMarks} marks
                      </span>
                      {Boolean(course.IsEnrolled) && (
                        <Link
                          to={`/student/quizzes/${q.QuizID}`}
                          className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          {q.BestScore !== null ? `Retake (${q.BestScore})` : 'Take Quiz'}
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
