import type {
  DayConfigInput,
  ExamPeriodInput,
  SlotInput,
  SubjectInput,
} from '@/app/schedule/actions';
import { sql } from '@/lib/db';

export interface AdminUserRow {
  user_id: string;
  name: string;
  email: string;
  course: string;
  branch: string;
  year: string;
  division: string;
  batch: string;
  referral_source: string;
  semester_start_date: string | null;
  semester_end_date: string | null;
  onboarding_completed: boolean;
  created_at: string;
  has_active_schedule: boolean;
  active_semester_name: string | null;
}

export interface DepartmentStat {
  branch: string;
  count: number;
  percentage: number;
}

export interface GrowthPoint {
  date: string;
  label: string;
  signups: number;
  attendanceMarks: number;
}

export interface AdminTemplateRecord {
  id: string;
  course: string;
  branch: string;
  year: string;
  semester_number: number;
  division: string;
  batch: string;
  working_days: number;
  semester_end_date: string | null;
  exam_periods: ExamPeriodInput[];
  subjects: SubjectInput[];
  day_configs: DayConfigInput[];
  slots: SlotInput[];
  is_active: boolean;
  updated_at: string;
}

export interface AdminDashboardData {
  users: AdminUserRow[];
  totalUsers: number;
  onboardedUsers: number;
  activeScheduleUsers: number;
  topDepartment: DepartmentStat | null;
  departmentStats: DepartmentStat[];
  referralStats: Array<{ source: string; count: number }>;
  growthSeries: GrowthPoint[];
  templates: AdminTemplateRecord[];
}

export interface DivisionBatchMap {
  // Key: `${course}||${branch}||${year}` -> Record<division, string[]>
  byProfileKey: Record<string, Record<string, string[]>>;
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const [userRows, signupRows, attendanceRows, templateRows] = await Promise.all([
    sql`
      SELECT
        sp.user_id,
        sp.name,
        sp.email,
        sp.course,
        sp.branch,
        sp.year,
        sp.division,
        sp.batch,
        sp.referral_source,
        sp.semester_start_date::text AS semester_start_date,
        sp.semester_end_date::text AS semester_end_date,
        sp.onboarding_completed,
        sp.created_at::text AS created_at,
        EXISTS (
          SELECT 1 FROM semesters s
          WHERE s.user_id = sp.user_id AND s.is_active = true
        ) AS has_active_schedule,
        (
          SELECT s.name FROM semesters s
          WHERE s.user_id = sp.user_id AND s.is_active = true
          ORDER BY s.created_at DESC
          LIMIT 1
        ) AS active_semester_name
      FROM student_profiles sp
      ORDER BY sp.created_at DESC
    `,
    sql`
      SELECT
        to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day,
        count(*)::int AS cnt
      FROM student_profiles
      WHERE created_at >= now() - interval '14 days'
      GROUP BY 1
      ORDER BY 1 ASC
    `,
    sql`
      SELECT
        to_char(updated_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day,
        count(*)::int AS cnt
      FROM attendance_records
      WHERE updated_at >= now() - interval '14 days'
      GROUP BY 1
      ORDER BY 1 ASC
    `,
    sql`
      SELECT
        id,
        course,
        branch,
        year,
        semester_number,
        division,
        batch,
        working_days,
        semester_end_date::text AS semester_end_date,
        exam_periods,
        subjects,
        day_configs,
        slots,
        is_active,
        updated_at::text AS updated_at
      FROM admin_timetable_templates
      ORDER BY course ASC, branch ASC, semester_number ASC, division ASC, batch ASC
    `,
  ]);

  const users = userRows as AdminUserRow[];
  const totalUsers = users.length;
  const onboardedUsers = users.filter((u) => u.onboarding_completed).length;
  const activeScheduleUsers = users.filter((u) => u.has_active_schedule).length;

  // Department usage breakdown
  const branchCounts = new Map<string, number>();
  const referralCounts = new Map<string, number>();
  for (const u of users) {
    const b = u.branch?.trim() || 'Unspecified';
    branchCounts.set(b, (branchCounts.get(b) ?? 0) + 1);
    const ref = u.referral_source?.trim() || 'Unspecified';
    referralCounts.set(ref, (referralCounts.get(ref) ?? 0) + 1);
  }

  const departmentStats: DepartmentStat[] = Array.from(branchCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([branch, count]) => ({
      branch,
      count,
      percentage:
        totalUsers > 0 ? Math.round((count / totalUsers) * 1000) / 10 : 0,
    }));

  const referralStats = Array.from(referralCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([source, count]) => ({ source, count }));

  // Build 14-day growth series in IST
  const signupMap = new Map<string, number>(
    (signupRows as Array<{ day: string; cnt: number }>).map((r) => [
      r.day,
      r.cnt,
    ])
  );
  const attMap = new Map<string, number>(
    (attendanceRows as Array<{ day: string; cnt: number }>).map((r) => [
      r.day,
      r.cnt,
    ])
  );

  const growthSeries: GrowthPoint[] = [];
  const todayIST = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
  }).format(new Date());
  const [y, m, d] = todayIST.split('-').map(Number);

  for (let offset = -13; offset <= 0; offset++) {
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offset));
    const iso = dt.toISOString().slice(0, 10);
    const label = dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    growthSeries.push({
      date: iso,
      label,
      signups: signupMap.get(iso) ?? 0,
      attendanceMarks: attMap.get(iso) ?? 0,
    });
  }

  return {
    users,
    totalUsers,
    onboardedUsers,
    activeScheduleUsers,
    topDepartment: departmentStats[0] ?? null,
    departmentStats,
    referralStats,
    growthSeries,
    templates: templateRows as AdminTemplateRecord[],
  };
}

export async function getPublicDivisionBatchMap(): Promise<DivisionBatchMap> {
  const rows = (await sql`
    SELECT course, branch, year, division, batch
    FROM admin_timetable_templates
    WHERE is_active = true
    ORDER BY division ASC, batch ASC
  `) as Array<{
    course: string;
    branch: string;
    year: string;
    division: string;
    batch: string;
  }>;

  const byProfileKey: Record<string, Record<string, string[]>> = {};
  for (const row of rows) {
    const key = `${row.course}||${row.branch}||${row.year}`;
    if (!byProfileKey[key]) {
      byProfileKey[key] = {};
    }
    if (!byProfileKey[key][row.division]) {
      byProfileKey[key][row.division] = [];
    }
    if (!byProfileKey[key][row.division].includes(row.batch)) {
      byProfileKey[key][row.division].push(row.batch);
    }
  }

  return { byProfileKey };
}

export async function getTemplatesForStudentProfile(
  course: string,
  branch: string
): Promise<AdminTemplateRecord[]> {
  if (!course || !branch) return [];
  const rows = await sql`
    SELECT
      id,
      course,
      branch,
      year,
      semester_number,
      division,
      batch,
      working_days,
      semester_end_date::text AS semester_end_date,
      exam_periods,
      subjects,
      day_configs,
      slots,
      is_active,
      updated_at::text AS updated_at
    FROM admin_timetable_templates
    WHERE is_active = true
      AND course = ${course}
      AND branch = ${branch}
    ORDER BY semester_number ASC, division ASC, batch ASC
  `;
  return rows as AdminTemplateRecord[];
}
