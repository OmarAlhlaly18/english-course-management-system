import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, GraduationCap, Layers, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, BarChart, Card, DonutChart, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

interface AdminStats {
  counts: {
    totalUsers: number;
    activeUsers: number;
    students: number;
    instructors: number;
    admins: number;
    totalCourses: number;
    totalLevels: number;
    totalEnrollments: number;
  };
  averageGradePct: number;
  enrollmentsByLevel: Array<{ LevelID: number; LevelName: string; courseCount: number; enrollmentCount: number }>;
  coursePerformance: Array<{
    CourseID: number;
    CourseName: string;
    LevelName: string;
    InstructorName: string;
    enrolledStudents: number;
    lessonCount: number;
    avgScore: number | null;
  }>;
  recentEnrollments: Array<{
    EnrollmentID: number;
    EnrollmentDate: string;
    StudentName: string;
    StudentEmail: string;
    CourseName: string;
    LevelName: string;
  }>;
}

export function AdminDashboard() {
  const [data, setData] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<AdminStats>('/admin/stats')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <LoadingSpinner label="Loading system overview..." />;

  const { counts } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle="System-wide overview of English courses, user accounts, and learner engagement."
        action={
          <>
            <Link
              to="/admin/users/new"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              + Add User
            </Link>
            <Link
              to="/admin/courses/new"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              + Add Course
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Users"
          value={counts.totalUsers}
          hint={`${counts.activeUsers} active accounts`}
          icon={Users}
          tone="indigo"
        />
        <StatCard
          label="Active Courses"
          value={counts.totalCourses}
          hint={`Across ${counts.totalLevels} CEFR levels`}
          icon={BookOpen}
          tone="sky"
        />
        <StatCard
          label="Course Enrollments"
          value={counts.totalEnrollments}
          hint={`${counts.students} students enrolled`}
          icon={GraduationCap}
          tone="emerald"
        />
        <StatCard
          label="System Avg Grade"
          value={`${data.averageGradePct}%`}
          hint="Across all graded assessments"
          icon={Award}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Enrollments by CEFR Level</h2>
              <p className="text-xs text-slate-500">Learner distribution across course levels</p>
            </div>
            <Link to="/admin/levels" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              Manage levels →
            </Link>
          </div>
          <BarChart
            data={data.enrollmentsByLevel.map((l) => ({
              label: l.LevelName,
              value: l.enrollmentCount,
              secondary: `${l.courseCount} courses`,
            }))}
            unit=" enrollments"
            barColor="#4f46e5"
          />
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">User Account Breakdown</h2>
              <p className="text-xs text-slate-500">Registered accounts by role</p>
            </div>
            <Link to="/admin/users" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              View users →
            </Link>
          </div>
          <DonutChart
            centerValue={counts.totalUsers}
            centerLabel="Users"
            segments={[
              { label: 'Students', value: counts.students, color: '#10b981' },
              { label: 'Instructors', value: counts.instructors, color: '#0ea5e9' },
              { label: 'Admins', value: counts.admins, color: '#4f46e5' },
            ]}
          />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Course Roster & Performance</h2>
            <Link to="/admin/courses" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              All courses →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <th className="pb-2.5 pr-3">Course</th>
                  <th className="pb-2.5 pr-3">Level</th>
                  <th className="pb-2.5 pr-3">Instructor</th>
                  <th className="pb-2.5 pr-3 text-right">Students</th>
                  <th className="pb-2.5 text-right">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.coursePerformance.map((c) => (
                  <tr key={c.CourseID} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-medium text-slate-900">{c.CourseName}</td>
                    <td className="py-3 pr-3">
                      <Badge variant="indigo">{c.LevelName}</Badge>
                    </td>
                    <td className="py-3 pr-3 text-slate-600">{c.InstructorName}</td>
                    <td className="py-3 pr-3 text-right font-semibold text-slate-900">{c.enrolledStudents}</td>
                    <td className="py-3 text-right">
                      {c.avgScore !== null ? (
                        <Badge variant="emerald">{c.avgScore}%</Badge>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Enrollments</h2>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
          <div className="space-y-3">
            {data.recentEnrollments.map((e) => (
              <div
                key={e.EnrollmentID}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{e.StudentName}</p>
                  <p className="text-xs text-slate-500 truncate">{e.CourseName}</p>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-slate-400">{e.EnrollmentDate}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
