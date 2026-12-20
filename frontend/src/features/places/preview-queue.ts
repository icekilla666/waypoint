let active = 0;
const queue: (() => void)[] = [];

export function loadPlacePreview<T>(
  task: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = () => {
      if (signal.aborted) {
        reject(signal.reason);
        next();
        return;
      }
      active++;
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          active--;
          next();
        });
    };
    function next() {
      if (active < 2) queue.shift()?.();
    }
    queue.push(run);
    next();
  });
}
