import {
  calculateElapsedMs,
  createFocusSession,
  getFocusSessionElapsedMs,
  pauseFocusSession,
  resumeFocusSession,
  stopFocusSession,
  toIsoTimestamp,
} from '../focus-session';

const START = Date.UTC(2025, 0, 1, 9, 0, 0);

function at(offsetMs: number): number {
  return START + offsetMs;
}

describe('focus session domain', () => {
  it('creates a running session with zero elapsed time', () => {
    const session = createFocusSession({
      id: 'session-1',
      taskId: 'task-1',
      taskTitle: 'Write tests',
      nowMs: at(0),
    });

    expect(session).toMatchObject({
      id: 'session-1',
      taskId: 'task-1',
      taskTitle: 'Write tests',
      status: 'running',
      startedAt: toIsoTimestamp(at(0)),
      pausedAt: null,
      endedAt: null,
      accumulatedPauseMs: 0,
      elapsedMs: null,
    });
    expect(calculateElapsedMs(session, at(0))).toBe(0);
  });

  it('calculates elapsed time while running from timestamps', () => {
    const session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });

    expect(calculateElapsedMs(session, at(65_000))).toBe(65_000);
  });

  it('excludes pause duration after resume', () => {
    let session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });
    session = pauseFocusSession(session, at(10_000));
    session = resumeFocusSession(session, at(20_000));

    expect(session.accumulatedPauseMs).toBe(10_000);
    expect(calculateElapsedMs(session, at(35_000))).toBe(25_000);
  });

  it('keeps elapsed time frozen while paused', () => {
    let session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });
    session = pauseFocusSession(session, at(10_000));

    expect(calculateElapsedMs(session, at(10_000))).toBe(10_000);
    expect(calculateElapsedMs(session, at(50_000))).toBe(10_000);
  });

  it('persists final elapsed time when stopping while running', () => {
    let session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });
    session = stopFocusSession(session, at(30_000));

    expect(session.status).toBe('stopped');
    expect(session.endedAt).toBe(toIsoTimestamp(at(30_000)));
    expect(session.elapsedMs).toBe(30_000);
    expect(getFocusSessionElapsedMs(session, at(999_000))).toBe(30_000);
  });

  it('uses the pause timestamp when stopping while paused', () => {
    let session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });
    session = pauseFocusSession(session, at(10_000));
    session = stopFocusSession(session, at(50_000));

    expect(session.status).toBe('stopped');
    expect(session.elapsedMs).toBe(10_000);
    expect(session.pausedAt).toBeNull();
  });

  it('clamps negative elapsed time to zero', () => {
    const session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(10_000) });

    expect(calculateElapsedMs(session, at(0))).toBe(0);
  });

  it('clamps resume pause duration to zero when the clock moves backwards', () => {
    let session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });
    session = pauseFocusSession(session, at(10_000));
    session = resumeFocusSession(session, at(5_000));

    expect(session.accumulatedPauseMs).toBe(0);
    expect(calculateElapsedMs(session, at(15_000))).toBe(15_000);
  });

  it('rejects invalid state transitions', () => {
    const running = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });
    const paused = pauseFocusSession(running, at(1_000));
    const stopped = stopFocusSession(running, at(2_000));

    expect(() => pauseFocusSession(paused, at(3_000))).toThrow(/Cannot pause/);
    expect(() => resumeFocusSession(running, at(3_000))).toThrow(/Cannot resume/);
    expect(() => stopFocusSession(stopped, at(3_000))).toThrow(/already stopped/);
    expect(() =>
      resumeFocusSession({ ...paused, pausedAt: null }, at(3_000)),
    ).toThrow(/without a pause timestamp/);
  });

  it('restores elapsed time from persisted timestamps after process termination', () => {
    let session = createFocusSession({ id: 's', taskTitle: 'Run', nowMs: at(0) });
    session = pauseFocusSession(session, at(10_000));
    session = resumeFocusSession(session, at(20_000));

    const restored = JSON.parse(JSON.stringify(session)) as typeof session;

    expect(getFocusSessionElapsedMs(restored, at(40_000))).toBe(30_000);
  });
});
