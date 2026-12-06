import { queryOptions, useQuery } from '@tanstack/react-query';

import { loadRuntimeConfig } from '@/config/runtime-config';

// /runtime-config.json changes only with a new container, so the admin reads it once per visit.
export function runtimeConfigQueryOptions() {
  return queryOptions({
    queryKey: ['runtime-config'] as const,
    queryFn: loadRuntimeConfig,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** The home of the web of the same environment, or null while it loads or when there is none (AC11). */
export function useWebUrl(): string | null {
  const { data } = useQuery(runtimeConfigQueryOptions());
  return data?.webUrl ?? null;
}
