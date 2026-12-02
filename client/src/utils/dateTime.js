// Date helpers that always work in the viewer's local timezone.
// Using toISOString() for a calendar date would give the UTC date, which can be a day off.

const pad = (n) => String(n).padStart(2, '0');

// Date -> 'YYYY-MM-DD' (local calendar date)
export const toLocalDateString = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Date -> 'HH:MM' (local time, 24-hour)
export const toLocalTimeString = (date) =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}`;

// 'YYYY-MM-DD' -> readable local date, e.g. "December 4, 2026"
// (new Date('YYYY-MM-DD') would be parsed as UTC and could shift the day)
export const formatLocalDay = (dayString) => {
  const [year, month, day] = dayString.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};
