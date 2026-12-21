import type { BunkPlanContext, ComponentPlan } from './bunk-planner';

type Turn = { role: string; content: string };
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const label = (c: ComponentPlan) => c.subjectName + ' ' + c.sessionType;
const pct = (a: number, n: number) => n ? +(100 * a / n).toFixed(2) + '%' : 'no classes yet';
const score = (a: number, n: number) => a + '/' + n + ' (' + pct(a, n) + ')';

function subjectsIn(text: string, components: ComponentPlan[]) {
  const input = ' ' + normalize(text) + ' ';
  const names = [...new Set(components.map(c => c.subjectName))];
  const direct = names.filter(name => input.includes(' ' + normalize(name) + ' '));
  if (direct.length) return direct;
  return names.filter(name => {
    const words = normalize(name).split(' ').filter(w => !['and', 'of', 'the'].includes(w));
    const initials = words.map(w => w[0]).join('');
    const alias = words.join(' ').replace(/database/g, 'data base').split(' ').map(w => w[0]).join('');
    return [initials, alias].some(a => a.length >= 2 && input.includes(' ' + a + ' '));
  });
}

// Use exact counts for decisions. Rounding is only for the displayed percentage.
export function recovery(a: number, n: number, target: number) {
  const deficit = target * n - 100 * a;
  if (!n) return 1;
  if (deficit <= 0) return 0;
  return target === 100 ? Infinity : Math.ceil(deficit / (100 - target));
}

function advice(a: number, n: number, target: number, remaining: number | null) {
  const needed = recovery(a, n, target);
  if (!Number.isFinite(needed)) return 'A past absence makes 100% impossible this semester.';
  if (remaining !== null && needed > remaining) {
    return remaining ? 'Only ' + remaining + ' left. Attending all gets you to ' +
      pct(a + remaining, n + remaining) + '.' : 'No scheduled classes remain.';
  }
  if (needed) return 'Attend the next ' + needed + ' in a row to reach ' + target + '% or more.';
  const margin = Math.min(remaining ?? Infinity, Math.floor((100 * a - target * n) / target));
  if (remaining === 0) return 'Target met. No scheduled classes remain.';
  return margin ? 'You can miss ' + margin + ' in a row and keep at least ' + target + '%.'
    : 'Attend the next one. Missing it would put you at ' + pct(a, n + 1) + '.';
}

export function attendanceReply(message: string, history: Turn[], plan: BunkPlanContext): string | null {
  const msg = message.toLowerCase();
  const previous = [...history].reverse().find(t => t.role === 'user')?.content.toLowerCase() ?? '';
  const follow = /^(and |what if |what about |how about |then |same |instead |[0-9]+\s*%)/.test(msg);
  const prior = follow ? previous : '';
  const overall = /\b(overall|aggregate|combined)\b/.test(msg);
  let names = subjectsIn(msg, plan.components);
  if (!names.length && !overall && prior) names = subjectsIn(prior, plan.components);
  const targetText = msg.match(/(\d+(?:\.\d+)?)\s*%/) ?? prior.match(/(\d+(?:\.\d+)?)\s*%/);
  const target = Number(targetText?.[1] ?? 75);
  if (!Number.isInteger(target) || target < 1 || target > 100 || (msg.match(/%/g)?.length ?? 0) > 1) return null;
  const typeText = /\b(labs?|practicals?|lectures?|theory)\b/.test(msg) || subjectsIn(msg,plan.components).length
    ? msg : prior;
  const lab = /\b(labs?|practicals?)\b/.test(typeText);
  const theory = /\b(lectures?|theory)\b/.test(typeText);
  const selected = plan.components.filter(c => (!names.length || names.includes(c.subjectName)) &&
    (lab === theory || c.sessionType === (lab ? 'lab' : 'lecture')));
  const skip = /\b(skip|miss|bunk|skipping|bunking|chhod)\b/.test(msg) ||
    (/^(and |what about |how about )/.test(msg) && /\b(tomorrow|today|kal|aaj)\b/.test(msg) &&
      /\b(skip|miss|bunk)\b/.test(prior));
  const count = msg.match(/\b(?:skip|miss|bunk|attend|skipping|bunking|attending)\s+(?:the )?(?:next )?(\d+|one|two|three|four|five)\b(?!\s*%)/);
  const number = count ? (/^\d+$/.test(count[1]) ? Number(count[1])
    : ['zero','one','two','three','four','five'].indexOf(count[1])) : 0;
  if (!Number.isSafeInteger(number) || number < 0) return null;
  const today = /\b(today|aaj|aaje)\b/.test(msg);
  const tomorrow = /\b(tomorrow|kal|avtikale|aavtikale)\b/.test(msg);
  const nextWeek = /\b(next week|agle hafte)\b/.test(msg);
  const extra = /\bextra\b/.test(msg);
  const priority = /\b(prioritize|prioritise|risk|critical|weakest|lowest|danger|below)\b/.test(msg);
  const generic = /\b(attendance|target|overall|classes|lectures?|labs?|bunks?|schedule|timetable|ketla|kitne|bharva)\b/.test(msg);
  if (/\b(yesterday|last|monday|tuesday|wednesday|thursday|friday|saturday|sunday|exam|sessional|semester|this week|days?|weeks|why|explain|compare|code|solve|write|algorithm)\b/.test(msg)
    || (today && tomorrow) || (nextWeek && (today || tomorrow)) || (number && (today || tomorrow || nextWeek))
    || /\d{4}-\d\d-\d\d/.test(msg)) return null;
  if ((count && !number) || /\b(?:missed|skipped|attended|absent|extra credit|per day|more than|strictly above)\b/.test(msg)) return null;
  if (!names.length && !overall && /\b[A-Z]{2,8}\b/.test(message.replace(/\b(BMS|I|OK|AM|PM)\b/g,''))) return null;
  if (!selected.length && !overall) return names.length ? 'I can’t find that class type for ' + names.join(', ') + '.' : null;
  const remaining = (c: ComponentPlan) => plan.endDate ? c.totalRemainingUntilEnd : null;
  const outcome = (c: ComponentPlan, missed: number, attended = 0) => {
    const a = c.attended + attended, n = c.conducted + missed + attended;
    const left = remaining(c);
    if (left !== null && missed + attended > left) return label(c) + ' — only ' + left + ' scheduled classes remain.';
    const met = 100 * a >= target * n;
    const verdict = met ? 'Meets ' + target + '%' : 'Below ' + target + '%';
    const remainingAfter = left === null ? null : left - missed - attended;
    const next = met && remainingAfter !== 0 && 100*a < target*(n+1)
      ? 'After that, attend the following class to stay on target.'
      : advice(a, n, target, remainingAfter);
    return label(c) + ' — ' + verdict + '. ' + score(c.attended, c.conducted) + ' → ' + score(a, n) +
      (missed ? ' after missing ' + missed : ' after attending ' + attended) + '. ' + next;
  };
  if ((today || tomorrow) && overall) return null;
  if (today || tomorrow) {
    const date = tomorrow ? plan.tomorrowISO : plan.todayISO;
    const heading = (tomorrow ? 'Tomorrow' : 'Today') + ' (' + date + ')';
    if (date < plan.startDate || (plan.endDate && date > plan.endDate)) return heading + ' is outside your semester.';
    const exam = tomorrow ? plan.tomorrowExamLabel : plan.activeExamLabel;
    if (exam) return heading + ' falls during ' + exam + '. No classes count toward attendance.';
    if (tomorrow ? plan.isTomorrowHoliday : plan.isTodayHoliday) return heading + ' is a holiday. No attendance is counted.';
    const slots = (tomorrow ? plan.tomorrowSchedule : plan.todaySchedule).filter(s =>
      (!extra || s.extra) && selected.some(c => c.subjectName === s.subjectName && c.sessionType === s.sessionType));
    if (!slots.length) return heading + ' — no matching classes scheduled.';
    if (!skip) return [heading, ...slots.map(s => {
      const c = selected.find(c => c.subjectName === s.subjectName && c.sessionType === s.sessionType);
      const status = c && /attendance|status/.test(msg) ? ' · ' + score(c.attended,c.conducted) : '';
      return s.startTime + '–' + s.endTime + ' · ' + s.subjectName +
        (s.extra ? ' extra' : '') + ' ' + s.sessionType +
        (today ? (s.present ? ' · Present' : ' · Unmarked') : '') + status;
    })].join('\n');
    const affected = selected.map(c => ({c, missed: slots.filter(s => !s.present &&
      s.subjectName === c.subjectName && s.sessionType === c.sessionType).length})).filter(x => x.missed);
    if (!affected.length) return 'All matching classes are already marked present.';
    const risky = affected.some(({c,missed}) => 100*c.attended < target*(c.conducted+missed));
    return [risky ? 'Skipping would put or keep at least one class below ' + target + '%.'
      : 'Each affected class would stay at or above ' + target + '%.',
      ...(tomorrow && plan.components.some(c => c.todayRemainingCount) ? ['Today’s unmarked classes are excluded.'] : []),
      ...affected.map(({c,missed}) => outcome(c,missed))].join('\n');
  }
  if (extra) return null;
  if (nextWeek) {
    if (overall || target !== 75) return null;
    const active = selected.filter(c => c.nextWeekCount);
    if (!active.length) return 'No matching classes next week.';
    if (!skip && !/\bbunks?\b/.test(msg)) return active.map(c => label(c) + ' — ' + c.nextWeekCount + ' next week').join('\n');
    return ['Assuming you attend all remaining classes this week and skip next week:',
      ...active.map(c => label(c) + ' — ' + c.nextWeekCount + ' missed → ' +
        c.ifAttendThisWeekThenBunkNextWeekPct + '%. ' +
        advice(c.attended+c.thisWeekRemainingCount,c.conducted+c.thisWeekRemainingCount+c.nextWeekCount,
          75,plan.endDate ? c.classesRemainingAfterNextWeek : null))].join('\n');
  }
  if (!generic && !priority && !names.length && !targetText && !skip && !number) return null;
  if (/\b(schedule|timetable|when|time|holiday|cancel|remove|add|mark|change|how does)\b/.test(msg)) return null;
  if (overall && skip && !number && /\b(next|one|a|an|can i|if i)\b/.test(msg) && !/\b(how many|kitne|ketla)\b/.test(msg)) {
    const n = plan.overallConducted + 1;
    if (plan.endDate && !plan.components.some(c => c.totalRemainingUntilEnd)) return 'No scheduled classes remain.';
    return 'Missing one class would put your overall attendance at ' + score(plan.overallAttended, n) +
      '. Check the individual lecture or lab before deciding.';
  }
  if (overall || (!names.length && !lab && !theory && /\boverall\b/.test(prior))) {
    const n = plan.overallConducted + number, a = plan.overallAttended + (skip ? 0 : number);
    const total = plan.components.reduce((s,c) => s + c.totalRemainingUntilEnd,0);
    if (plan.endDate && number > total) return 'Only ' + total + ' scheduled classes remain.';
    return 'Overall — ' + score(plan.overallAttended,plan.overallConducted) +
      (number ? ' → ' + score(a,n) : '') + '. ' + advice(a,n,target,plan.endDate ? total-number : null) +
      '\nLectures and labs also have separate attendance totals.';
  }
  if (number || (skip && !/\b(how many|kitne|ketla)\b/.test(msg) && /\b(next|one|a|an|can i|if i)\b/.test(msg))) {
    if (selected.length > 1) return 'Which subject and class type? For example, “What if I skip 2 ' + label(selected[0]) + ' classes?”';
    return selected.map(c => outcome(c,skip ? number || 1 : 0,skip ? 0 : number)).join('\n');
  }
  const ordered = selected.sort((a,b) => recovery(b.attended,b.conducted,target) - recovery(a.attended,a.conducted,target) || a.percentage-b.percentage);
  const focus = priority ? ordered.filter(c => c.conducted && 100*c.attended < target*c.conducted) : ordered;
  if (!focus.length) return ordered.some(c => c.conducted) ? 'No recorded class is below ' + target + '%.' : 'No classes recorded yet. Mark your first class to see attendance.';
  return [!names.length ? 'Overall — ' + score(plan.overallAttended,plan.overallConducted) : '',
    ...focus.map(c => label(c) + ' — ' + score(c.attended,c.conducted) + '. ' +
      advice(c.attended,c.conducted,target,remaining(c)))].filter(Boolean).join('\n');
}
