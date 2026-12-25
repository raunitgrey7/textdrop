/** 31 December 9999. Later times can be written in more than one way, so they are refused. */
export const MAX_TIME = Date.UTC(9999, 11, 31, 23, 59, 59);

/** The time used for expiry. A test may send its own time, but only when TEST_MODE=1 is set. */
export function currentTime(headers: Pick<Headers, 'get'>): Date {
  const sent = headers.get('x-test-now-ms');
  if (process.env.TEST_MODE === '1' && sent && /^\d+$/.test(sent) && Number(sent) <= MAX_TIME) {
    return new Date(Number(sent));
  }
  return new Date();
}
