// Display helpers for the admin panel.

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Phnom_Penh",
});

/** "30 Nov 2026, 14:02" in Cambodia time. */
export const formatTime = (iso: string) => dateTime.format(new Date(iso));

export const formatMs = (ms: number | null) =>
  ms === null ? "–" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
