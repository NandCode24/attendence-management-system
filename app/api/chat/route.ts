import { NextResponse } from 'next/server';
import { getAttendanceData } from '@/lib/attendance';
import { auth } from '@/lib/auth/server';
import {
  buildBunkPlan,
  generateDeterministicReply,
  type BunkPlanContext,
} from '@/lib/bunk-planner';
import { sql } from '@/lib/db';
import { getActiveSchedule } from '@/lib/schedule-data';
import { getTodayISTDateISO } from '@/lib/time-slots';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

function formatPlanFactSheet(plan: BunkPlanContext): string {
  const todayLines = plan.activeExamLabel
    ? `Exam Period (${plan.activeExamLabel}) - no regular classes`
    : plan.isTodayOffDay
      ? 'Off-day (no classes)'
      : plan.isTodayHoliday
        ? 'Holiday (no attendance counted)'
        : plan.todaySchedule.length > 0
          ? plan.todaySchedule
              .map(
                (s) =>
                  `${s.subjectName} (${s.sessionType}) ${s.startTime}-${s.endTime}`
              )
              .join('; ')
          : 'No classes';

  const tomorrowLines = plan.tomorrowExamLabel
    ? `Exam Period (${plan.tomorrowExamLabel}) - no regular classes`
    : plan.isTomorrowOffDay
      ? 'Off-day (no classes)'
      : plan.isTomorrowHoliday
        ? 'Holiday (no attendance counted)'
        : plan.tomorrowSchedule.length > 0
          ? plan.tomorrowSchedule
              .map(
                (s) =>
                  `${s.subjectName} (${s.sessionType}) ${s.startTime}-${s.endTime}`
              )
              .join('; ')
          : 'No classes';

  const examLines =
    plan.upcomingExams.length > 0
      ? plan.upcomingExams
          .map((ex) => {
            const counts = Object.entries(ex.classesBeforeExam)
              .map(([k, v]) => `${k}: ${v}`)
              .join(', ');
            return `- ${ex.label} (${ex.startDate} to ${ex.endDate}) -> classes remaining BEFORE this exam: ${counts || '0'}`;
          })
          .join('\n')
      : 'No exam dates configured yet (user can add Sessional 1, 2, 3 & End Sem dates in Schedule).';

  const subjectLines = plan.components
    .map((c) => {
      return [
        `- ${c.subjectName} [${c.sessionType.toUpperCase()}]`,
        `  Days: ${c.scheduledDays.join(', ') || 'None'}`,
        `  Current: ${c.attended}/${c.conducted} (${c.percentage}%, status=${c.status}${c.isInitialPhase ? ', INITIAL_PHASE_FEW_CLASSES' : ''})`,
        `  Remaining: today_unmarked=${c.todayRemainingCount}, this_week=${c.thisWeekRemainingCount}, next_week=${c.nextWeekCount}, total_until_sem_end=${c.totalRemainingUntilEnd}`,
        `  Current_75_rule: needed_now_for_75=${c.neededNowFor75}, can_reach_75_before_sem_end=${c.canReach75BeforeSemEnd}, can_miss_right_now=${c.canMissNow}, if_bunk_1_next_class_pct=${c.ifBunk1NextClassPct}%, recover_after_1_bunk=${c.neededAfterBunk1ToRecover75}`,
        `  If_bunk_all_next_week: pct_drops_to=${c.ifBunkNextWeekPct}%, if_attend_this_week_then_bunk_next_week=${c.ifAttendThisWeekThenBunkNextWeekPct}%, must_attend_other_classes=${c.neededToAttendToBunkNextWeek}, classes_left_after_next_week=${c.classesRemainingAfterNextWeek}, feasible_before_sem_end=${c.canBunkNextWeekFeasible}`,
        `  Full_semester_margin: max_bunkable_remaining=${c.maxBunkableInRemainingSemester}, max_possible_end_pct=${c.maxAchievableEndPct}%`,
      ].join('\n');
    })
    .join('\n');

  return [
    `Semester: ${plan.semesterName} (${plan.startDate} to ${plan.endDate ?? 'not set'}), Working days/week: ${plan.workingDays}`,
    `Today (${plan.todayDayName}, ${plan.todayISO}): ${todayLines}`,
    `Tomorrow (${plan.tomorrowDayName}, ${plan.tomorrowISO}): ${tomorrowLines}`,
    `Overall Attendance: ${plan.overallAttended}/${plan.overallConducted} (${plan.overallPercentage}%)`,
    `Upcoming Exams (excluded from class counts):\n${examLines}`,
    `Subjects & Exact Pre-Calculated Numbers (exam days already excluded):\n${subjectLines}`,
  ].join('\n');
}

function buildSystemPrompt(plan: BunkPlanContext): string {
  return `You are the BMS (Bunk Management System) Attendance Assistant.
Your ONLY purpose is to help this student with their college timetable, attendance records, holidays, semester dates, and 75% bunk planning.

STRICT RULES:
1. ONLY use the exact numbers in the FACT SHEET below. NEVER do your own calendar math or invent numbers.
2. If the student asks ANYTHING outside BMS attendance/schedule (for example: solving a DSA problem, coding homework, algorithms, general trivia, weather, movies, etc.), respond warmly and politely declining the off-topic request and reminding them you only help with their BMS schedule, attendance, and 75% bunk planning.
3. LANGUAGE & SCRIPT RULE (CRITICAL):
   - ALWAYS write your ENTIRE response in **English / Roman script ONLY** (standard A-Z letters).
   - NEVER use Gujarati script, Devanagari/Hindi script, or any non-Latin characters.
   - Match the student's language using Roman script: English -> English; Hinglish -> Romanized Hinglish; Gujarati -> Romanized Gujarati (e.g., "75% mate have tamare...").
4. TONE & LENGTH (CRITICAL):
   - Keep replies **SHORT and CRISP** (max 3-5 short lines or bullets, under ~85 words). No long paragraphs or filler.
   - Use a friendly, slightly slangy yet respectful college-buddy tone ("Hey bro...", "Heads up..."). Never use rude words or emojis.
5. EDGE CASES:
   - If conducted == 0 (0/0): say 0/0 so far, bunking 1 drops to 0% (need 3 classes to reach 75%), and quote max_bunkable_remaining for the semester.
   - If INITIAL_PHASE_FEW_CLASSES (1-4 conducted): NEVER say "0 bunks allowed"; quote if_bunk_1_next_class_pct, recover_after_1_bunk, and max_bunkable_remaining.
   - If can_reach_75_before_sem_end == false: warn clearly that even attending all remaining classes only reaches max_possible_end_pct%.
6. For next-week bunking, quote only the key numbers: current %, next_week count, must_attend_other_classes, and feasible_before_sem_end. Use Upcoming Exams counts if asked about Sessionals/End Sem.

FACT SHEET:
${formatPlanFactSheet(plan)}`;
}

async function callOpenRouterModel(
  apiKey: string,
  model: string,
  message: string,
  history: ChatTurn[],
  plan: BunkPlanContext
): Promise<string | null> {
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'Bunk Management System (BMS)',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: buildSystemPrompt(plan) },
          ...history.slice(-8),
          { role: 'user', content: message },
        ],
        temperature: 0.2,
        max_tokens: 1400,
        reasoning: { effort: 'low', exclude: true },
      }),
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = json.choices?.[0]?.message?.content?.trim();
    return reply || null;
  } catch {
    return null;
  }
}

async function callOpenRouter(
  message: string,
  history: ChatTurn[],
  plan: BunkPlanContext
): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  const candidates = [
    process.env.OPENROUTER_MODEL || 'google/gemma-3-27b-it:free',
    'google/gemma-3-27b-it:free',
    'meta-llama/llama-3.3-70b-instruct:free',
    'openrouter/free',
  ];
  const uniqueModels = Array.from(new Set(candidates));

  for (const model of uniqueModels) {
    const reply = await callOpenRouterModel(
      apiKey,
      model,
      message,
      history,
      plan
    );
    if (reply) return reply;
  }
  return null;
}

async function pruneExpiredChatHistory(userId: string) {
  await sql`
    DELETE FROM chat_messages
    WHERE user_id = ${userId}
      AND created_at < now() - interval '10 days'
  `;
}

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await pruneExpiredChatHistory(session.user.id);

  const rows = await sql`
    SELECT id::text AS id, role, content, created_at::text AS created_at
    FROM chat_messages
    WHERE user_id = ${session.user.id}
      AND created_at >= now() - interval '10 days'
    ORDER BY created_at ASC
    LIMIT 100
  `;

  return NextResponse.json({ messages: rows });
}

export async function DELETE() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await sql`
    DELETE FROM chat_messages
    WHERE user_id = ${session.user.id}
  `;

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { message?: unknown; history?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const rawMessage =
    typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return NextResponse.json(
      { error: 'Message cannot be empty.' },
      { status: 400 }
    );
  }
  if (rawMessage.length > 600) {
    return NextResponse.json(
      { error: 'Message is too long (max 600 characters).' },
      { status: 400 }
    );
  }

  const history: ChatTurn[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (item): item is ChatTurn =>
            typeof item === 'object' &&
            item !== null &&
            (item.role === 'user' || item.role === 'assistant') &&
            typeof item.content === 'string'
        )
        .slice(-8)
        .map((item) => ({
          role: item.role,
          content: item.content.slice(0, 1000),
        }))
    : [];

  const { semester, subjects, slots } = await getActiveSchedule(
    session.user.id
  );

  await pruneExpiredChatHistory(session.user.id);

  // Serverless-safe per-user rate limit (max 15 messages per minute)
  const recentCountRows = (await sql`
    SELECT count(*)::int AS cnt
    FROM chat_messages
    WHERE user_id = ${session.user.id}
      AND role = 'user'
      AND created_at >= now() - interval '1 minute'
  `) as { cnt: number }[];
  if ((recentCountRows[0]?.cnt ?? 0) >= 15) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a minute before sending more messages.' },
      { status: 429 }
    );
  }

  let reply: string;
  if (!semester) {
    reply =
      'You have not set up a timetable yet! Go to the Schedule tab to add your subjects and timings, and then I can help you plan your attendance and bunks.';
  } else {
    const todayISO = getTodayISTDateISO();
    const summary = await getAttendanceData(semester, subjects, slots, todayISO);
    const plan = await buildBunkPlan(semester, slots, summary, todayISO);

    const aiReply = await callOpenRouter(rawMessage, history, plan);
    reply = aiReply ?? generateDeterministicReply(rawMessage, plan);
  }

  // Persist user message and assistant reply (retained for 10 days)
  await sql`
    INSERT INTO chat_messages (user_id, role, content)
    VALUES (${session.user.id}, 'user', ${rawMessage})
  `;
  await sql`
    INSERT INTO chat_messages (user_id, role, content)
    VALUES (${session.user.id}, 'assistant', ${reply})
  `;

  return NextResponse.json({ reply });
}
