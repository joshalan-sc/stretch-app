// A monotonic clock keeps the countdown accurate between render ticks.
export function createTimer(steps, now = () => performance.now()) {
  let index = 0;
  let remaining = steps[0].seconds * 1000;
  let started = null;

  function advance(time) {
    index += 1;
    remaining = (steps[index]?.seconds ?? 0) * 1000;
    started = steps[index] && started !== null ? time : null;
  }

  return {
    resume() {
      if (steps[index] && started === null) started = now();
    },
    pause(at = now()) {
      if (started === null) return;
      while (started !== null && at - started >= remaining) advance(started + remaining);
      if (started === null) return;
      remaining = Math.max(0, remaining - Math.max(0, at - started));
      started = null;
    },
    restartAt(step, seconds = steps[step]?.seconds) {
      if (!steps[step]) return;
      index = step;
      remaining = Math.min(steps[index].seconds, Math.max(0, seconds)) * 1000;
      if (started !== null) started = now();
    },
    skip() {
      if (steps[index]) advance(now());
    },
    read() {
      const time = now();
      while (started !== null && time - started >= remaining) advance(started + remaining);
      return {
        index,
        running: started !== null,
        seconds: Math.ceil((started === null ? remaining : remaining - (time - started)) / 1000),
      };
    },
  };
}
