// MathJax loads asynchronously and can't run two typesets at once, so every
// call is queued on one promise chain (the pattern the MathJax docs recommend).
let queue = null;

function whenReady() {
  if (window.MathJax?.startup?.promise) return window.MathJax.startup.promise;
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      if (window.MathJax?.startup?.promise) {
        clearInterval(timer);
        resolve(window.MathJax.startup.promise);
      }
    }, 120);
  });
}

export function typeset(el) {
  queue = (queue ?? whenReady())
    .then(() => {
      if (!el.isConnected) return;
      window.MathJax.typesetClear([el]);
      return window.MathJax.typesetPromise([el]);
    })
    .catch(() => {});
  return queue;
}
