import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { decode, recover } from './core/save.js';
import { valid } from './core/story.js';

async function read(path) {
  try { return await readFile(path, 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
async function replace(path, text) {
  await writeFile(`${path}.tmp`, text, { mode: 0o600, flush: true });
  await rename(`${path}.tmp`, path);
}
export function fileStore(profile) {
  const dir = join(profile, 'minsk');
  const key = join(dir, 'current.json');
  const backup = join(dir, 'previous.json');
  return {
    async read() { return recover(await read(key), await read(backup)); },
    async write(state) {
      if (!valid(state)) throw new Error('Нельзя записать повреждённое состояние');
      await mkdir(dir, { recursive: true });
      const previous = await read(key);
      if (decode(previous)) await replace(backup, previous);
      await replace(key, JSON.stringify(state));
    },
  };
}
