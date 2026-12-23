// A worker's timers aren't slowed when its tab is hidden, so an online match keeps going.
setInterval(() => postMessage(0), 1000 / 60);
