import React from 'react';

const DAYS = [
  { key: 'MON', label: '週一' },
  { key: 'TUE', label: '週二' },
  { key: 'WED', label: '週三' },
  { key: 'THU', label: '週四' },
  { key: 'FRI', label: '週五' },
];

const PERIODS = [
  { num: 1, time: '08:10-09:00' },
  { num: 2, time: '09:10-10:00' },
  { num: 3, time: '10:10-11:00' },
  { num: 4, time: '11:10-12:00' },
  { num: 5, time: '12:10-13:00' },
  { num: 6, time: '13:10-14:00' },
  { num: 7, time: '14:10-15:00' },
  { num: 8, time: '15:10-16:00' },
  { num: 9, time: '16:10-17:00' },
  { num: 10, time: '17:10-18:00' },
  { num: 11, time: '18:10-19:00' },
  { num: 12, time: '19:10-20:00' },
  { num: 13, time: '20:10-21:00' },
  { num: 14, time: '21:10-22:00' },
];

function normalizeSlots(course) {
  const raw = course?.time_slots ?? course?.timeSlots ?? course?.slots ?? [];
  if (!Array.isArray(raw)) return [];
  return raw
    .map((slot) => String(slot).trim().toUpperCase())
    .map((slot) => {
      const match = slot.match(/^(MON|TUE|WED|THU|FRI)[_\-\s]?(\d{1,2})$/);
      if (!match) return null;
      return `${match[1]}_${Number(match[2])}`;
    })
    .filter(Boolean);
}

export default function WeeklyTimetable({ courses = [] }) {
  const slotMap = new Map();

  courses.forEach((course) => {
    const normalized = normalizeSlots(course);
    normalized.forEach((key) => {
      if (!slotMap.has(key)) {
        slotMap.set(key, []);
      }
      slotMap.get(key).push(course);
    });
  });

  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[640px] border-collapse text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-700">
            <th className="w-24 border-b border-r border-slate-200 p-2 text-left font-semibold">
              節次 / 時間
            </th>
            {DAYS.map((day) => (
              <th
                key={day.key}
                className="border-b border-r border-slate-200 p-2 text-center font-semibold last:border-r-0"
              >
                {day.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((period) => (
            <tr key={period.num} className="h-12">
              <td className="border-b border-r border-slate-200 bg-slate-50/60 px-2 py-1 text-slate-600">
                <div className="font-semibold">第 {period.num} 節</div>
                <div className="text-[10px] text-slate-400">{period.time}</div>
              </td>
              {DAYS.map((day) => {
                const cellKey = `${day.key}_${period.num}`;
                const matchedCourses = slotMap.get(cellKey) || [];
                const hasConflict = matchedCourses.length > 1;

                return (
                  <td
                    key={cellKey}
                    className="border-b border-r border-slate-200 p-1 align-top last:border-r-0"
                  >
                    {matchedCourses.map((c) => (
                      <div
                        key={`${cellKey}-${c.id ?? c.course_code ?? c.name}`}
                        className={`mb-1 rounded px-1.5 py-1 leading-tight last:mb-0 ${
                          hasConflict
                            ? 'bg-rose-100 text-rose-800 ring-1 ring-rose-300'
                            : 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200'
                        }`}
                        title={`${c.name ?? c.course_name ?? ''} (${cellKey})`}
                      >
                        <div className="truncate font-medium">
                          {c.name ?? c.course_name ?? '未命名課程'}
                        </div>
                        {c.instructor && (
                          <div className="truncate text-[10px] opacity-80">
                            {c.instructor}
                          </div>
                        )}
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
