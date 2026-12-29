import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/api/client';

export const statsKey = ['admin', 'corpus-stats'] as const;

export function useCorpusStats() {
  return useQuery({
    queryKey: statsKey,
    queryFn: () => unwrap(api.GET('/admin/corpus/stats')),
  });
}

/** Uploads judgments as multipart form data. Files are not kept after the request settles. */
export function useUploadCorpus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) => {
      const form = new FormData();
      for (const file of files) form.append('files', file);
      return unwrap(
        api.POST('/admin/corpus', {
          // The generated type models binary parts as strings; send real multipart instead.
          body: { files: [] },
          bodySerializer: () => form,
        }),
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: statsKey }),
  });
}
