export function isAssessmentSessionExpired(
  startedAt: string,
  durationMinutes: number,
  now = Date.now(),
): boolean {
  const startTime = Date.parse(startedAt);

  return (
    Number.isFinite(startTime) &&
    Number.isFinite(durationMinutes) &&
    durationMinutes > 0 &&
    now >= startTime + durationMinutes * 60_000
  );
}
