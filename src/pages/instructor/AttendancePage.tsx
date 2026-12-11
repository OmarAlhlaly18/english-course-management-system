import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, Check, Save } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, LoadingSpinner, PageHeader } from '../../components/ui';

type AttendanceStatus = 'Present' | 'Absent' | 'Late';

interface RosterStudent {
  StudentID: number;
  StudentName: string;
  StudentEmail: string;
  Status: AttendanceStatus | null;
}

interface AttendanceHistory {
  AttendanceID: number;
  Date: string;
  Status: AttendanceStatus;
  StudentName: string;
  CourseName: string;
}

export function AttendancePage() {
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState<Array<{ CourseID: number; CourseName: string }>>([]);
  const [courseId, setCourseId] = useState<number>(Number(searchParams.get('courseId')) || 0);
  const [date, setDate] = useState('2026-12-11');
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [statuses, setStatuses] = useState<Record<number, AttendanceStatus>>({});
  const [history, setHistory] = useState<AttendanceHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const load = async (cid?: number, dStr?: string) => {
    const params = new URLSearchParams();
    if (cid) params.set('courseId', String(cid));
    if (dStr) params.set('date', dStr);
    const data = await api<{
      courses: Array<{ CourseID: number; CourseName: string }>;
      selectedCourseId?: number;
      date: string;
      roster: RosterStudent[];
      history: AttendanceHistory[];
    }>(`/instructor/attendance?${params.toString()}`);
    setCourses(data.courses);
    if (data.selectedCourseId) setCourseId(data.selectedCourseId);
    setRoster(data.roster);
    setHistory(data.history);
    const map: Record<number, AttendanceStatus> = {};
    for (const r of data.roster) {
      map[r.StudentID] = r.Status ?? 'Present';
    }
    setStatuses(map);
  };

  useEffect(() => {
    load(courseId || undefined, date).finally(() => setLoading(false));
  }, []);

  const handleCourseOrDateChange = async (nextCourseId: number, nextDate: string) => {
    setCourseId(nextCourseId);
    setDate(nextDate);
    setSavedBanner(false);
    await load(nextCourseId, nextDate);
  };

  const handleSave = async () => {
    if (!courseId) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      await api('/instructor/attendance', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          date,
          records: roster.map((r) => ({
            studentId: r.StudentID,
            status: statuses[r.StudentID] ?? 'Present',
          })),
        }),
      });
      setSavedBanner(true);
      await load(courseId, date);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading attendance sheet..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        subtitle="Record Present, Late, and Absent statuses for each class session."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={courseId}
              onChange={(e) => handleCourseOrDateChange(Number(e.target.value), date)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
            >
              {courses.map((c) => (
                <option key={c.CourseID} value={c.CourseID}>
                  {c.CourseName}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => handleCourseOrDateChange(courseId, e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        }
      />

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          <Check className="h-4 w-4" />
          Attendance saved for {date}.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2">
              <CalendarCheck className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Class Roster ({roster.length})</h2>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || roster.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Attendance'}
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {roster.map((st) => {
              const current = statuses[st.StudentID] ?? 'Present';
              return (
                <div key={st.StudentID} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4">
                  <div>
                    <p className="font-semibold text-slate-900">{st.StudentName}</p>
                    <p className="text-xs text-slate-500">{st.StudentEmail}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['Present', 'Late', 'Absent'] as AttendanceStatus[]).map((opt) => {
                      const active = current === opt;
                      const style =
                        opt === 'Present'
                          ? active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                          : opt === 'Late'
                          ? active
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                          : active
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50';
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setStatuses((p) => ({ ...p, [st.StudentID]: opt }))}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {roster.length === 0 && (
              <p className="p-8 text-center text-sm text-slate-500">No students enrolled in this course.</p>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden h-fit">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Attendance Log</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
            {history.map((h) => (
              <div key={h.AttendanceID} className="flex items-center justify-between px-5 py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{h.StudentName}</p>
                  <p className="text-xs text-slate-400">{h.Date}</p>
                </div>
                <Badge
                  variant={
                    h.Status === 'Present' ? 'emerald' : h.Status === 'Late' ? 'amber' : 'rose'
                  }
                >
                  {h.Status}
                </Badge>
              </div>
            ))}
            {history.length === 0 && (
              <p className="p-6 text-center text-sm text-slate-500">No attendance records logged yet.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
