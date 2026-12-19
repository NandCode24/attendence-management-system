'use client';

import type { DepartmentStat, GrowthPoint } from '@/lib/admin-data';

const PIE_COLORS = [
  '#2563EB',
  '#059669',
  '#D97706',
  '#0891B2',
  '#7C3AED',
  '#DC2626',
  '#DB2777',
  '#64748B',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArc,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

export function DepartmentPieChart({
  stats,
  totalUsers,
}: {
  stats: DepartmentStat[];
  totalUsers: number;
}) {
  const topStats = stats.slice(0, 7);
  if (stats.length > 7) {
    const otherCount = stats.slice(7).reduce((acc, s) => acc + s.count, 0);
    topStats.push({
      branch: 'Other Branches',
      count: otherCount,
      percentage:
        totalUsers > 0 ? Math.round((otherCount / totalUsers) * 1000) / 10 : 0,
    });
  }

  const slices = topStats.reduce<
    Array<DepartmentStat & { color: string; startAngle: number; endAngle: number }>
  >((acc, item, idx) => {
    const prevEnd = acc.length > 0 ? acc[acc.length - 1].endAngle : 0;
    const angle = totalUsers > 0 ? (item.count / totalUsers) * 360 : 0;
    acc.push({
      ...item,
      color: PIE_COLORS[idx % PIE_COLORS.length],
      startAngle: prevEnd,
      endAngle: prevEnd + angle,
    });
    return acc;
  }, []);

  return (
    <div className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          Department Usage Distribution
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Share of registered students across branches
        </p>
      </div>

      {totalUsers === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500 dark:text-zinc-400">
          No registered students yet.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <svg
            viewBox="0 0 200 200"
            className="h-44 w-44 shrink-0"
            role="img"
            aria-label="Department usage pie chart"
          >
            {slices.length === 1 ? (
              <circle cx="100" cy="100" r="88" fill={slices[0].color} />
            ) : (
              slices.map((s) => (
                <path
                  key={s.branch}
                  d={describeArc(100, 100, 88, s.startAngle, s.endAngle)}
                  fill={s.color}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              ))
            )}
            <circle
              cx="100"
              cy="100"
              r="42"
              className="fill-white dark:fill-zinc-950"
            />
            <text
              x="100"
              y="97"
              textAnchor="middle"
              className="fill-slate-900 text-lg font-bold dark:fill-zinc-100"
            >
              {totalUsers}
            </text>
            <text
              x="100"
              y="114"
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-medium dark:fill-zinc-400"
            >
              Students
            </text>
          </svg>

          <ul className="flex w-full min-w-0 flex-1 flex-col gap-2">
            {slices.map((s) => (
              <li
                key={s.branch}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate font-medium text-slate-800 dark:text-zinc-200">
                    {s.branch}
                  </span>
                </div>
                <span className="shrink-0 font-semibold text-slate-600 dark:text-zinc-400">
                  {s.count} ({s.percentage}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ActivityLineChart({ series }: { series: GrowthPoint[] }) {
  const width = 540;
  const height = 210;
  const padL = 34;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const maxVal = Math.max(
    4,
    ...series.map((p) => Math.max(p.signups, p.attendanceMarks))
  );

  function toX(index: number): number {
    if (series.length <= 1) return padL;
    return padL + (index / (series.length - 1)) * chartW;
  }

  function toY(val: number): number {
    return padT + chartH - (val / maxVal) * chartH;
  }

  const signupPoints = series
    .map((p, i) => `${toX(i)},${toY(p.signups)}`)
    .join(' ');
  const attendancePoints = series
    .map((p, i) => `${toX(i)},${toY(p.attendanceMarks)}`)
    .join(' ');

  return (
    <div className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            14-Day Growth &amp; Activity
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Daily student sign-ups vs attendance marks (IST)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <span className="flex items-center gap-1.5 text-[#2563EB] dark:text-[#60EFFF]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB] dark:bg-[#60EFFF]" />
            Sign-ups
          </span>
          <span className="flex items-center gap-1.5 text-[#059669] dark:text-[#34D399]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669] dark:bg-[#34D399]" />
            Attendance
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label="14-day student sign-ups and attendance line chart"
      >
        {[0, 0.5, 1].map((ratio) => {
          const val = Math.round(maxVal * ratio);
          const y = toY(val);
          return (
            <g key={ratio}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.12"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[9px]"
              >
                {val}
              </text>
            </g>
          );
        })}

        <polyline
          fill="none"
          stroke="#059669"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={attendancePoints}
        />
        <polyline
          fill="none"
          stroke="#2563EB"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={signupPoints}
        />

        {series.map((p, i) => (
          <g key={p.date}>
            <circle cx={toX(i)} cy={toY(p.attendanceMarks)} r="2.5" fill="#059669" />
            <circle cx={toX(i)} cy={toY(p.signups)} r="2.8" fill="#2563EB" />
            {(i === 0 || i === 6 || i === series.length - 1) && (
              <text
                x={toX(i)}
                y={height - 6}
                textAnchor="middle"
                className="fill-slate-400 text-[9px]"
              >
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
