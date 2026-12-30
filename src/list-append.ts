import type { List } from './list-api';

export function appendTitle(list: List, itemId: string) {
  if (list.entries.some((entry) => entry.sourceId === itemId)) return null;
  // A API não revela o ID da biblioteca de outro editor. Preservamos o ID da entrada.
  return {
    name: list.name,
    description: list.description,
    visibility: list.visibility,
    revision: list.revision,
    itemIds: [
      ...list.entries.map((entry) => entry.entryId || entry.sourceId),
      itemId,
    ],
  };
}
