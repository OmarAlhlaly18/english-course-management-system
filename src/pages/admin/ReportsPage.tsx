import { useEffect, useState } from 'react';
import { BarChart3, Download, GraduationCap, Layers, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, BarChart, Card, DonutChart, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

interface ReportsData {
  counts: {
    totalUsers: number;
    students: number;
    instructors: number;
    totalCourses: number;
    totalEnrollments: number;
    totalLessons: number;
    totalSubmissions: number;
  };
  averageGradePct: number;
  enrollmentsByLevel: Array<{ LevelName: string; courseCount: number; enrollmentCount: number }>;
  coursePerformance: Array<{
    CourseID: number;
    CourseName: string;
    LevelName: string;
    InstructorName: string;
    enrolledStudents: number;
    lessonCount: number;
    avgScore: number | null;
  }>;
  attendanceSummary: Array<{ Status: string; count: number }>;
}

export function ReportsPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<ReportsData>('/admin/stats')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <LoadingSpinner label="Generating reports..." />;

  const attMap = new Map(data.attendanceSummary.map((a) => [a.Status, a.count]));
  const present = attMap.get('Present') ?? 0;
  const late = attMap.get('Late') ?? 0;
  const absent = attMap.get('Absent') ?? 0;
  const totalAtt = present + late + absent;

  const exportCsv = () => {
    const header = 'CourseID,CourseName,Level,Instructor,EnrolledStudents,Lessons,AverageScore\n';
    const rows = data.coursePerformance
      .map(
        (c) =>
          `${c.CourseID},"${c.CourseName.replace(/"/g, '""')}","${c.LevelName}","${c.InstructorName}",${c.enrolledStudents},${c.lessonCount},${c.avgScore ?? 'N/A'}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ecms-course-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Reports & Analytics"
        subtitle="Academic performance, attendance reliability, and enrollment distribution across courses."
        action={
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export Course CSV
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Enrollments" value={data.counts.totalEnrollments} icon={GraduationCap} tone="indigo" />
        <StatCard label="Published Lessons" value={data.counts.totalLessons} icon={Layers} tone="sky" />
        <StatCard label="Assignment Submissions" value={data.counts.totalSubmissions} icon={BarChart3} tone="emerald" />
        <StatCard label="Mean Course Grade" value={`${data.averageGradePct}%`} icon={Users} tone="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Course Enrollment Volume</h2>
          <p className="text-xs text-slate-500 mb-4">Active learners per English course</p>
          <BarChart
            data={data.coursePerformance.map((c) => ({
              label: c.CourseName,
              value: c.enrolledStudents,
              secondary: c.LevelName,
            }))}
            unit=" students"
            barColor="#0ea5e9"
          />
        </Card>

        <Card className="p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Attendance Reliability</h2>
          <p className="text-xs text-slate-500 mb-4">Aggregate class attendance across all sessions</p>
          <DonutChart
            centerValue={totalAtt}
            centerLabel="Records"
            segments={[
              { label: 'Present', value: present, color: '#10b981' },
              { label: 'Late', value: late, color: '#f59e0b' },
              { label: 'Absent', value: absent, color: '#ef4444' },
            ]}
          />
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Detailed Course Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Course</th>
                <th className="px-6 py-3">Level</th>
                <th className="px-6 py-3">Instructor</th>
                <th className="px-6 py-3 text-right">Lessons</th>
                <th className="px-6 py-3 text-right">Enrolled</th>
                <th className="px-6 py-3 text-right">Mean Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.coursePerformance.map((c) => (
                <tr key={c.CourseID}>
                  <td className="px-6 py-3.5 font-medium text-slate-900">{c.CourseName}</td>
                  <td className="px-6 py-3.5">
                    <Badge variant="indigo">{c.LevelName}</Badge>
                  </td>
                  <td className="px-6 py-3.5 text-slate-600">{c.InstructorName}</td>
                  <td className="px-6 py-3.5 text-right">{c.lessonCount}</td>
                  <td className="px-6 py-3.5 text-right font-semibold">{c.enrolledStudents}</td>
                  <td className="px-6 py-3.5 text-right">
                    {c.avgScore !== null ? <Badge variant="emerald">{c.avgScore}%</Badge> : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
