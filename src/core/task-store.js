// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, rename, readFile } from 'node:fs/promises';
import { join } from 'node:path';
export class TaskStore {
  constructor(directory) { this.directory = directory; }
  async save(task) {
    if (typeof task.id !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(task.id)) throw new TypeError("Invalid task id");
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    const path = join(this.directory, `${task.id}.json`);
    const temp = `${path}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(task, null, 2), { mode: 0o600, flag: 'wx' });
    await rename(temp, path);
  }
  async load(id) {
    if (typeof id !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw new Error('Invalid task id');
    return JSON.parse(await readFile(join(this.directory, `${id}.json`), 'utf8'));
  }
}
