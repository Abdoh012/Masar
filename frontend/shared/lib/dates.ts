// Shared date formatting utilities.
// Promoted from features/applications/student/components/my-applications/constants.ts
// (behavior-preserving: function body unchanged; exactly four existing imports updated).
// Additional messaging helpers for raw MySQL datetimes (naive, Africa/Cairo wall-clock).

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "Africa/Cairo",
});

export function formatApplicationDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return SHORT_DATE.format(date);
}

// -----------------------------------------------------------------------------
// Messaging helpers - treat the API raw MySQL datetimes as Africa/Cairo wall-clock.
// Do NOT pass a naive string directly to new Date() or append a fixed offset.
// Parse and resolve Africa/Cairo timezone rules (including DST) explicitly.
// Invalid or null values fail safely to empty/omitted.

function parseMysqlDateTimeCairo(mysqlDateTime: string | null | undefined): Date | null {
  if (!mysqlDateTime) return null;
  const m = mysqlDateTime.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, year, month, day, hour, minute, second] = m;
  const naiveDate = new Date(Date.UTC(
    parseInt(year, 10),
    parseInt(month, 10) - 1,
    parseInt(day, 10),
    parseInt(hour, 10),
    parseInt(minute, 10),
    parseInt(second, 10)
  ));
  if (Number.isNaN(naiveDate.getTime())) return null;
  const offsetMs = getCairoOffsetMs(naiveDate);
  return new Date(naiveDate.getTime() - offsetMs);
}

function getCairoOffsetMs(utcDate: Date): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    hour12: false,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = fmt.formatToParts(utcDate);
  const hour = parseInt(parts.find(p => p.type === "hour")?.value ?? "0", 10);
  const minute = parseInt(parts.find(p => p.type === "minute")?.value ?? "0", 10);
  const second = parseInt(parts.find(p => p.type === "second")?.value ?? "0", 10);
  const localMs = ((hour * 60 + minute) * 60 + second) * 1000;
  const utcMs = (utcDate.getUTCHours() * 3600 + utcDate.getUTCMinutes() * 60 + utcDate.getUTCSeconds()) * 1000;
  return localMs - utcMs;
}
export function formatMessageClock(mysqlDateTime: string | null | undefined): string {
  const date = parseMysqlDateTimeCairo(mysqlDateTime);
  if (!date) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Cairo",
  });
}

export function formatDayLabel(mysqlDateTime: string | null | undefined): string {
  const date = parseMysqlDateTimeCairo(mysqlDateTime);
  if (!date) return "";
  const now = new Date();
  const cairoNow = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  const cairoDate = new Date(date.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  const diffDays = Math.floor((cairoNow.setHours(0,0,0,0) - cairoDate.setHours(0,0,0,0)) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Africa/Cairo",
  });
}

export function formatRelativeActivity(mysqlDateTime: string | null | undefined): string {
  const date = parseMysqlDateTimeCairo(mysqlDateTime);
  if (!date) return "";
  const now = new Date();
  const cairoNow = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  const cairoDate = new Date(date.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  const diffMs = cairoNow.getTime() - cairoDate.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Africa/Cairo",
    });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return date.toLocaleDateString("en-US", { weekday: "short", timeZone: "Africa/Cairo" });
  }
  const thisYear = cairoNow.getFullYear();
  const dateYear = cairoDate.getFullYear();
  if (dateYear === thisYear) {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "Africa/Cairo" });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Africa/Cairo" });
}