const singaporeOffset = 8 * 60 * 60 * 1000;

function singaporeClock(now: Date) {
  return new Date(now.getTime() + singaporeOffset);
}

export function startOfSingaporeDay(now = new Date()) {
  const clock = singaporeClock(now);
  return new Date(clock.setUTCHours(0, 0, 0, 0) - singaporeOffset);
}

export function singaporeWeekday(now: Date) {
  return singaporeClock(now).getUTCDay();
}

export function singaporeDate(now = new Date()) {
  return singaporeClock(now).toISOString().slice(0, 10);
}

export function singaporeTimestamp(now = new Date()) {
  return singaporeClock(now).toISOString().replace(/Z$/, "+08:00");
}
