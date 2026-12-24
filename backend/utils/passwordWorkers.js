'use strict';
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const { availableParallelism } = require('node:os');

if (!isMainThread) {
  const bcrypt = require('bcryptjs');
  parentPort.on('message', ({ operation, password, value }) => {
    try {
      const result = operation === 'compare' ? bcrypt.compareSync(password, value) : bcrypt.hashSync(password, value);
      parentPort.postMessage({ result });
    } catch (_) {
      parentPort.postMessage({ failed: true });
    }
  });
} else {
  const maxWorkers = Math.min(2, Math.max(1, availableParallelism() - 1));
  const maxWaiting = 6;
  const workers = new Set();
  const queue = [];

  function busy() {
    return Object.assign(new Error('Password service busy'), { code: 'LOGIN_BUSY' });
  }

  function remove(slot) {
    if (!workers.delete(slot)) return;
    if (slot.job) {
      clearTimeout(slot.timer);
      slot.job.reject(busy());
    }
    void slot.worker.terminate();
    pump();
  }

  function create() {
    const worker = new Worker(__filename, { env: {} });
    const slot = { worker };
    workers.add(slot);
    worker.on('message', ({ result, failed }) => {
      const job = slot.job;
      if (!job) return;
      clearTimeout(slot.timer);
      slot.job = null;
      worker.unref();
      if (failed) job.reject(new Error('Password processing failed'));
      else job.resolve(result);
      pump();
    });
    worker.on('error', () => remove(slot));
    worker.on('exit', () => remove(slot));
    worker.unref();
    return slot;
  }

  function pump() {
    while (queue.length) {
      let slot = [...workers].find(candidate => !candidate.job);
      if (!slot && workers.size < maxWorkers) {
        try { slot = create(); } catch (_) { queue.splice(0).forEach(job => job.reject(busy())); return; }
      }
      if (!slot) return;
      slot.job = queue.shift();
      const { operation, password, value } = slot.job;
      slot.worker.ref();
      slot.timer = setTimeout(() => remove(slot), 20000);
      slot.worker.postMessage({ operation, password, value });
    }
  }

  function submit(operation, password, value) {
    if (queue.length >= maxWaiting) return Promise.reject(busy());
    return new Promise((resolve, reject) => {
      queue.push({ operation, password, value, resolve, reject });
      pump();
    });
  }

  module.exports = {
    compare: (password, hash) => submit('compare', password, hash),
    hash: (password, rounds) => submit('hash', password, rounds),
    loginCapacity: maxWorkers + maxWaiting
  };
}
