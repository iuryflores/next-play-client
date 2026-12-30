import { ApiError } from './auth';
import { t } from './i18n';
import type { LibraryItem } from './library';

export type Entry = {
  entryId?: string;
  sourceId?: string;
  key: string;
  title: string;
  kind: LibraryItem['kind'];
  coverUrl: string;
  year: string;
};
export type List = {
  id: string;
  mine: boolean;
  canEdit: boolean;
  role: 'owner' | 'editor' | 'invited' | 'viewer';
  friends?: { id: string; name: string }[];
  collaborators?: {
    id: string;
    name: string;
    status: 'pending' | 'accepted';
  }[];
  name: string;
  description: string;
  visibility: 'private' | 'friends';
  revision: number;
  ownerName: string;
  count: number;
  entries: Entry[];
};
export type Summary = Omit<List, 'entries'> & { covers: string[] };
export type Page = { lists: Summary[]; nextBefore: string | null };
export async function request<T>(
  path: string,
  method = 'GET',
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('/api/lists' + path, {
    method,
    credentials: 'same-origin',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
      : AbortSignal.timeout(30000),
    ...(body
      ? {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new ApiError(
      response.status,
      typeof data?.message === 'string'
        ? data.message
        : t('Não foi possível salvar.'),
    );
  return data;
}
