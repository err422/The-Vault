/**
 * ============================================================================
 *  BootRunner.js — Real Async Boot & Preload Orchestrator
 * ============================================================================
 *
 *  Replaces the old fake "Dialing isp0... 56600" sleep loops with an actual
 *  diagnostic task runner. Every row on the boot screen maps 1-to-1 to a real
 *  promise, with real wall-clock ms timings, parallel groups for independent
 *  network/preload work, timeouts so school Wi-Fi can't softlock startup, and
 *  interactive retry if a required check eats dirt.
 *
 *  (Zero external deps so Node unit tests can beat it up directly.)
 * ============================================================================
 */

function _now() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export class BootRunner {
  /**
   * @param {Array<{
   *   id: string,
   *   label: string,
   *   required?: boolean,
   *   parallelGroup?: string|null,
   *   timeoutMs?: number,
   *   run: (ctx: object) => Promise<any>|any
   * }>} tasks
   * @param {{ onUpdate?: (snapshot: object, changedTask: object|null) => void }} [options]
   */
  constructor(tasks = [], { onUpdate = null } = {}) {
    this._onUpdate = typeof onUpdate === 'function' ? onUpdate : null;
    this._startedAt = 0;
    this._tasks = tasks.map((t) => ({
      id: String(t.id),
      label: String(t.label || t.id),
      required: t.required !== false,
      parallelGroup: t.parallelGroup || null,
      timeoutMs: Number(t.timeoutMs) > 0 ? Number(t.timeoutMs) : 0,
      run: t.run,
      status: 'pending', // 'pending' | 'running' | 'ok' | 'warn' | 'fail' | 'skip'
      detail: '',
      durationMs: null,
      error: null
    }));
  }

  getSnapshot() {
    const total = this._tasks.length;
    const completed = this._tasks.filter((t) =>
      t.status === 'ok' || t.status === 'warn' || t.status === 'fail' || t.status === 'skip'
    ).length;
    const failedRequired = this._tasks.filter((t) => t.required && t.status === 'fail');
    return {
      ok: failedRequired.length === 0,
      completed,
      total,
      totalMs: this._startedAt ? Math.round(_now() - this._startedAt) : 0,
      failedRequired: failedRequired.map((t) => ({
        id: t.id,
        label: t.label,
        detail: t.detail,
        error: t.error
      })),
      tasks: this._tasks.map((t) => ({
        id: t.id,
        label: t.label,
        required: t.required,
        parallelGroup: t.parallelGroup,
        status: t.status,
        detail: t.detail,
        durationMs: t.durationMs
      }))
    };
  }

  _emit(changedTask = null) {
    if (!this._onUpdate) return;
    try {
      this._onUpdate(this.getSnapshot(), changedTask);
    } catch {
      // Never let a UI callback crash the kernel boot loop.
    }
  }

  async _executeTask(task, ctx) {
    task.status = 'running';
    task.error = null;
    task.durationMs = null;
    this._emit(task);

    const t0 = _now();
    let timerId = null;

    try {
      const workPromise = Promise.resolve().then(() => task.run(ctx));
      let result;

      if (task.timeoutMs > 0) {
        const timeoutPromise = new Promise((_, reject) => {
          timerId = setTimeout(() => {
            const err = new Error(`Timed out after ${task.timeoutMs}ms`);
            err.code = 'BOOT_TIMEOUT';
            reject(err);
          }, task.timeoutMs);
        });
        result = await Promise.race([workPromise, timeoutPromise]);
      } else {
        result = await workPromise;
      }

      if (timerId) clearTimeout(timerId);
      task.durationMs = Math.max(0, Math.round(_now() - t0));

      if (typeof result === 'string') {
        task.status = 'ok';
        task.detail = result;
      } else if (result && typeof result === 'object') {
        const st = result.status;
        if (st === 'ok' || st === 'warn' || st === 'fail' || st === 'skip') {
          // Optional tasks never hard-fail boot; downgrade 'fail' to 'warn'.
          task.status = (!task.required && st === 'fail') ? 'warn' : st;
        } else {
          task.status = 'ok';
        }
        task.detail = typeof result.detail === 'string' ? result.detail : '';
      } else {
        task.status = 'ok';
        task.detail = '';
      }
    } catch (err) {
      if (timerId) clearTimeout(timerId);
      task.durationMs = Math.max(0, Math.round(_now() - t0));
      task.error = err?.message || String(err || 'Unknown error');

      // Optional checks degrade to WARN so offline networks or blocked CDNs never brick the OS.
      if (!task.required) {
        task.status = 'warn';
        task.detail = err?.code === 'BOOT_TIMEOUT'
          ? `Timed out (${task.timeoutMs}ms) - continuing`
          : task.error;
      } else {
        task.status = 'fail';
        task.detail = task.error;
      }
    }

    this._emit(task);
    return task;
  }

  /**
   * Run all tasks in sequence, batching consecutive tasks that share a `parallelGroup`.
   */
  async run(ctx = {}) {
    this._startedAt = _now();
    this._emit(null);

    let i = 0;
    while (i < this._tasks.length) {
      const current = this._tasks[i];
      if (current.parallelGroup) {
        const groupName = current.parallelGroup;
        const batch = [];
        while (i < this._tasks.length && this._tasks[i].parallelGroup === groupName) {
          batch.push(this._tasks[i]);
          i += 1;
        }
        // Fire independent checks together instead of waiting on them one by one like it's 1998.
        await Promise.allSettled(batch.map((t) => this._executeTask(t, ctx)));
      } else {
        await this._executeTask(current, ctx);
        i += 1;
      }
    }

    return this.getSnapshot();
  }

  /**
   * Re-run any failed checks (used by the interactive Retry button on the boot screen).
   */
  async retryFailed(ctx = {}, { includeWarnings = false } = {}) {
    const targets = this._tasks.filter((t) =>
      t.status === 'fail' || (includeWarnings && t.status === 'warn')
    );
    for (const task of targets) {
      await this._executeTask(task, ctx);
    }
    return this.getSnapshot();
  }
}

export default BootRunner;
