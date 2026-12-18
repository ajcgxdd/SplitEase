const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date);
}

/** Today's date as YYYY-MM-DD in local time, for <input type="date">. */
export function todayInputValue() {
  return toDateInputValue(new Date());
}

export function toDateInputValue(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

/** Convert a YYYY-MM-DD input value into an ISO string at local midday (avoids timezone day shifts). */
export function dateInputToIso(value) {
  if (!value) return undefined;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

/** Display name for a user, showing "You" for the signed-in user. */
export function displayName(user, currentUserId) {
  if (!user) return 'Unknown';
  return user.id === currentUserId ? 'You' : user.name;
}
