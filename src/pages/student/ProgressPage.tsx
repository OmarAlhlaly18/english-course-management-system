import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, BarChart, Card, EmptyState, LoadingSpinner, PageHeader, ProgressBar } from '../../components/ui';

interface ProgressCourse {
  CourseID: number;
  CourseName: string;
  LevelName: string;
  InstructorName: string;
  totalLessons: number;
  completedLessons: number;
  totalAssignments: number;
  submittedAssignments: number;
  totalQuizzes: number;
  completedQuizzes: number;
  avgGrade: number | null;
  attendancePct: number;
  overallPct: number;
}

interface AttendanceRecord {
  AttendanceID: number;
  CourseName: string;
  Date: string;
  Status: 'Present' | 'Absent' | 'Late';
}

export function ProgressPage() {
  const [courses, setCourses] = useState<ProgressCourse[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ courses: ProgressCourse[]; attendanceRecords: AttendanceRecord[] }>('/student/progress')
      .then((d) => {
        setCourses(d.courses);
        setAttendance(d.attendanceRecords);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Calculating learning progress..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Progress"
        subtitle="Track lesson completion, assignments submitted, quizzes completed, and attendance across your courses."
      />

      {courses.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No progress data yet"
          description="Enroll in an English course to begin tracking your milestones."
        />
      ) : (
        <>
          <Card className="p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Overall Course Mastery (%)</h2>
            <BarChart
              data={courses.map((c) => ({
                label: c.CourseName,
                value: c.overallPct,
                secondary: c.LevelName,
              }))}
              unit="%"
              barColor="#4f46e5"
            />
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            {courses.map((c) => (
              <Card key={c.CourseID} className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="indigo">{c.LevelName}</Badge>
                    <h3 className="mt-2 text-lg font-bold text-slate-900">{c.CourseName}</h3>
                    <p className="text-xs text-slate-500">Instructor: {c.InstructorName}</p>
                  </div>
                  <Link
                    to={`/student/courses/${c.CourseID}`}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Open →
                  </Link>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-600">Overall Course Completion</span>
                    <span className="font-bold text-slate-900">{c.overallPct}%</span>
                  </div>
                  <ProgressBar value={c.overallPct} color="emerald" />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Lessons Completed</p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {c.completedLessons} / {c.totalLessons}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Assignments Submitted</p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {c.submittedAssignments} / {c.totalAssignments}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Quizzes Completed</p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {c.completedQuizzes} / {c.totalQuizzes}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-slate-500">Attendance • Avg Grade</p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {c.attendancePct}% • {c.avgGrade !== null ? `${c.avgGrade}%` : '—'}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Recent Attendance History</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {attendance.map((a) => (
                <div key={a.AttendanceID} className="flex items-center justify-between px-6 py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{a.CourseName}</p>
                    <p className="text-xs text-slate-500">{a.Date}</p>
                  </div>
                  <Badge
                    variant={
                      a.Status === 'Present' ? 'emerald' : a.Status === 'Late' ? 'amber' : 'rose'
                    }
                  >
                    {a.Status}
                  </Badge>
                </div>
              ))}
              {attendance.length === 0 && (
                <p className="p-6 text-center text-sm text-slate-500">No attendance sessions recorded yet.</p>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
