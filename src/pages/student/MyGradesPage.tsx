import { useEffect, useState } from 'react';
import { Award, BookOpen } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, LoadingSpinner, PageHeader, StatCard } from '../../components/ui';

interface GradesResponse {
  overallAvg: number;
  courseSummaries: Array<{
    CourseID: number;
    CourseName: string;
    earned: number;
    possible: number;
    count: number;
    averagePct: number;
  }>;
  grades: Array<{
    GradeID: number;
    CourseName: string;
    LevelName: string;
    AssessmentType: string;
    AssessmentTitle: string;
    Marks: number;
    MaxMarks: number;
    GradedAt: string;
  }>;
}

export function MyGradesPage() {
  const [data, setData] = useState<GradesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<GradesResponse>('/student/grades')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <LoadingSpinner label="Loading your grades..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Grades"
        subtitle="Review your quiz scores, graded assignments, and participation marks."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Overall Average" value={`${data.overallAvg}%`} icon={Award} tone="emerald" />
        <StatCard label="Graded Assessments" value={data.grades.length} icon={BookOpen} tone="indigo" />
        <StatCard label="Courses Graded" value={data.courseSummaries.length} icon={Award} tone="sky" />
      </div>

      {data.courseSummaries.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          {data.courseSummaries.map((cs) => (
            <Card key={cs.CourseID} className="p-5">
              <p className="text-sm font-bold text-slate-900">{cs.CourseName}</p>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-indigo-600">{cs.averagePct}%</span>
                <span className="text-xs text-slate-500">
                  {cs.earned}/{cs.possible} total marks ({cs.count} items)
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {data.grades.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No grades recorded yet"
          description="Complete quizzes or submit assignments to see your marks here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Assessment</th>
                  <th className="px-6 py-3.5">Course</th>
                  <th className="px-6 py-3.5">Type</th>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-6 py-3.5 text-right">Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.grades.map((g) => {
                  const pct = g.MaxMarks > 0 ? Math.round((g.Marks / g.MaxMarks) * 100) : 0;
                  return (
                    <tr key={g.GradeID} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-semibold text-slate-900">{g.AssessmentTitle}</td>
                      <td className="px-6 py-3.5 text-slate-600">{g.CourseName}</td>
                      <td className="px-6 py-3.5">
                        <Badge variant="indigo">{g.AssessmentType}</Badge>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">{g.GradedAt.slice(0, 10)}</td>
                      <td className="px-6 py-3.5 text-right">
                        <Badge variant={pct >= 80 ? 'emerald' : pct >= 60 ? 'amber' : 'rose'}>
                          {g.Marks}/{g.MaxMarks} ({pct}%)
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
