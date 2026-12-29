import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { afterAll, beforeAll } from 'vitest';

/**
 * jsdom replaces FormData/File/Blob with its own classes, which Node's fetch cannot serialise
 * (the request hangs). Use Node's native ones for tests that upload files. Real browsers are
 * unaffected; the Playwright suite covers the actual multipart request.
 */
export function installNodeMultipart(): void {
  const saved = { FormData: globalThis.FormData, File: globalThis.File, Blob: globalThis.Blob };

  beforeAll(async () => {
    // Node's FormData class is reachable from a parsed Response, even though jsdom shadows the global.
    const parsed = await new Response('a=1', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }).formData();
    globalThis.FormData = parsed.constructor as typeof FormData;
    globalThis.File = NodeFile as unknown as typeof File;
    globalThis.Blob = NodeBlob as unknown as typeof Blob;
  });

  afterAll(() => Object.assign(globalThis, saved));
}
