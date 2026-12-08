/** Runs `callback` once the browser has painted and has nothing else to do. */
export default function runAfterPaint(callback: () => void): () => void {
  let cancelled = false;
  let handle = 0;
  const frame = requestAnimationFrame(() => {
    handle = window.setTimeout(() => {
      if (!cancelled) {
        callback();
      }
    }, 0);
  });
  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    clearTimeout(handle);
  };
}
