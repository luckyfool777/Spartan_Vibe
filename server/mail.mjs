import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Development-only mail adapter. This writes private files; it does not send email.
 * An actual mail provider can implement the same { delivery, send(message) } shape.
 */
export function createLocalMailService(dataDir) {
  const outboxDir = join(dataDir, 'outbox');
  return {
    delivery: 'local-outbox',
    async send(message) {
      const id = randomUUID();
      await mkdir(outboxDir, { recursive: true, mode: 0o700 });
      await writeFile(join(outboxDir, `${id}.json`), JSON.stringify({ id, ...message }, null, 2), {
        encoding: 'utf8', flag: 'wx', mode: 0o600,
      });
    },
  };
}
