import React, { useEffect, useState } from 'react';
import { Award, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';

interface GradeRow {
  GradeID: number;
  StudentID: number;
  StudentName: string;
  CourseID: number;
  CourseName: string;
  AssessmentType: string;
  AssessmentTitle: string;
  Marks: number;
  MaxMarks: number;
  GradedAt: string;
}

interface EnrollmentOpt {
  StudentID: number;
  CourseID: number;
  StudentName: string;
  CourseName: string;
}

export function GradesPage() {
  const [grades, setGrades] = useState<GradeRow[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentOpt[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedPair, setSelectedPair] = useState('');
  const [assessmentType, setAssessmentType] = useState('Participation');
  const [assessmentTitle, setAssessmentTitle] = useState('');
  const [marks, setMarks] = useState(90);
  const [maxMarks, setMaxMarks] = useState(100);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const d = await api<{ grades: GradeRow[]; enrollments: EnrollmentOpt[] }>('/instructor/grades');
    setGrades(d.grades);
    setEnrollments(d.enrollments);
    if (!selectedPair && d.enrollments[0]) {
      setSelectedPair(`${d.enrollments[0].CourseID}:${d.enrollments[0].StudentID}`);
    }
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPair) return;
    const [courseId, studentId] = selectedPair.split(':').map(Number);
    setSaving(true);
    try {
      await api('/instructor/grades', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          studentId,
          assessmentType,
          assessmentTitle: assessmentTitle.trim() || assessmentType,
          marks,
          maxMarks,
        }),
      });
      setAssessmentTitle('');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await api(`/instructor/grades/${id}`, { method: 'DELETE' });
    await load();
  };

  if (loading) return <LoadingSpinner label="Loading gradebook..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grades Management"
        subtitle="Record participation, speaking, assignment, and quiz marks for enrolled students."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 h-fit">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Record Grade</h2>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Course & Student</label>
              <select
                value={selectedPair}
                onChange={(e) => setSelectedPair(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {enrollments.map((en) => (
                  <option key={`${en.CourseID}:${en.StudentID}`} value={`${en.CourseID}:${en.StudentID}`}>
                    {en.StudentName} — {en.CourseName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Assessment Type</label>
              <select
                value={assessmentType}
                onChange={(e) => setAssessmentType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Participation">Participation</option>
                <option value="Speaking">Speaking Lab</option>
                <option value="Assignment">Assignment</option>
                <option value="Quiz">Quiz</option>
                <option value="Midterm">Midterm</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Assessment Title</label>
              <input
                type="text"
                required
                value={assessmentTitle}
                onChange={(e) => setAssessmentTitle(e.target.value)}
                placeholder="e.g. Week 6 Oral Fluency"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Marks Earned</label>
                <input
                  type="number"
                  min={0}
                  max={maxMarks}
                  value={marks}
                  onChange={(e) => setMarks(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Max Marks</label>
                <input
                  type="number"
                  min={1}
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {saving ? 'Recording...' : 'Record Grade & Notify'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4 flex items-center gap-2">
            <Award className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Recorded Grades ({grades.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Assessment</th>
                  <th className="px-5 py-3 text-right">Score</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grades.map((g) => {
                  const pct = g.MaxMarks > 0 ? Math.round((g.Marks / g.MaxMarks) * 100) : 0;
                  return (
                    <tr key={g.GradeID} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900">{g.StudentName}</td>
                      <td className="px-5 py-3 text-slate-600">{g.CourseName}</td>
                      <td className="px-5 py-3">
                        <span className="font-medium text-slate-800">{g.AssessmentTitle}</span>
                        <span className="ml-2 text-xs text-slate-400">({g.AssessmentType})</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Badge variant={pct >= 80 ? 'emerald' : pct >= 60 ? 'amber' : 'rose'}>
                          {g.Marks}/{g.MaxMarks} ({pct}%)
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(g.GradeID)}
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Delete grade"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
