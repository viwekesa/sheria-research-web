import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '@/api/client';

/** Generic name on purpose: no question, matter or party details in the file name. */
export const EXPORT_FILENAME = 'research-note.docx';

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Word export is built by the server (docs/API_CONTRACT.md: `format=docx`); we only download it. */
export function useExportNote(runId: string) {
  return useMutation({
    mutationFn: async () => {
      const blob = await unwrap<Blob>(
        api.GET('/runs/{id}/note', {
          params: { path: { id: runId }, query: { format: 'docx' } },
          parseAs: 'blob',
        }),
      );
      saveBlob(blob, EXPORT_FILENAME);
    },
  });
}
