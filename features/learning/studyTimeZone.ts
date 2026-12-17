function ianaZone(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const zone = value.trim();
  if (zone === 'UTC' || zone === 'GMT') return 'UTC';
  // ICU also accepts offset IDs and the Etc/Unknown sentinel; ZoneInfo does not.
  const named = (id: string) => /^[A-Za-z][A-Za-z0-9_]*(?:\/[A-Za-z0-9_+-]+)*$/.test(id) &&
    !/^Etc\/Unknown$/i.test(id);
  if (!named(zone)) return undefined;
  // Resolve an explicit calendar ID, never reinterpret the phone's UTC offset.
  const resolved = new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
  if (resolved && named(resolved)) return resolved;
  // Some ICU implementations return an offset even after accepting a named zone.
  return zone.includes('/') ? zone : undefined;
}

export function studyTimeZone(
  saved: string | undefined,
  fromCalendar: () => string | null | undefined,
  fromIntl = () => Intl.DateTimeFormat().resolvedOptions().timeZone,
): string {
  for (const source of [() => saved, fromCalendar, fromIntl]) {
    try {
      const zone = ianaZone(source());
      if (zone) return zone;
    } catch {
      // An unavailable native calendar or an unrecognized zone must not block setup.
    }
  }
  return 'UTC';
}
