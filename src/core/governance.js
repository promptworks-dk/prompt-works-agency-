// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
export class GovernancePolicy {
  #tools; #maxSteps; #maxDurationMs;
  constructor({ allowedTools = [], maxSteps = 100, maxDurationMs = 300000 } = {}) {
    if (!Array.isArray(allowedTools) || Array.from(allowedTools).some(x => typeof x !== 'string' || !x.length)) throw new TypeError('Invalid allowedTools');
    if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100 || !Number.isSafeInteger(maxDurationMs) || maxDurationMs < 1) throw new RangeError('Invalid governance budget');
    this.#tools = new Set(allowedTools); this.#maxSteps = maxSteps; this.#maxDurationMs = maxDurationMs;
  }
  authorize(tools, maxSteps, maxDurationMs) {
    if (!Array.isArray(tools) || Array.from(tools).some(id => typeof id !== "string" || !id.length)) throw new TypeError("Invalid tools");
    if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100 || !Number.isSafeInteger(maxDurationMs) || maxDurationMs < 1) throw new RangeError("Invalid governance budget");
    if (tools.some(id => !this.#tools.has(id))) throw new Error('Governance tool permission denied');
    return { maxSteps: Math.min(maxSteps, this.#maxSteps), maxDurationMs: Math.min(maxDurationMs, this.#maxDurationMs) };
  }
}
