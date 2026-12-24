export type LogLevel = 'info' | 'warn' | 'error';

export function logPipeline(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {},
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    service: 'ig-avatar-pipeline',
    event,
    ...meta,
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
