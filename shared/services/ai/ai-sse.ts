/** Parsea un frame SSE (`data: ...`) a JSON. */
export function parseSseFrame<T = unknown>(frame: string): T | null {
  const data = frame
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .join('\n');

  if (!data) return null;
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}

export interface SseFrameResult<T> {
  events: T[];
  rest: string;
}

/**
 * Extrae los frames completos de un buffer SSE. Soporta separadores `\n\n`
 * y `\r\n\r\n` aunque lleguen partidos entre chunks.
 */
export function drainSseBuffer<T = unknown>(buffer: string): SseFrameResult<T> {
  const events: T[] = [];
  let rest = buffer;
  let match = /\r?\n\r?\n/.exec(rest);

  while (match) {
    const frame = rest.slice(0, match.index);
    rest = rest.slice(match.index + match[0].length);
    const event = parseSseFrame<T>(frame);
    if (event) events.push(event);
    match = /\r?\n\r?\n/.exec(rest);
  }

  return { events, rest };
}
