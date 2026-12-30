import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendTitle } from '../src/list-append.ts';

const list = {
  name: 'Jogos de férias',
  description: 'Cooperativos',
  visibility: 'friends',
  revision: 3,
  entries: [{ sourceId: 'meu' }, { entryId: 'colaborador' }],
};

test('adicionar título mantém ordem, colaboração, acesso e revisão', () => {
  assert.deepEqual(appendTitle(list, 'novo'), {
    name: list.name,
    description: list.description,
    visibility: 'friends',
    revision: 3,
    itemIds: ['meu', 'colaborador', 'novo'],
  });
  assert.equal(list.entries.length, 2);
});

test('não envia edição se o título já está na lista', () => {
  assert.equal(appendTitle(list, 'meu'), null);
});
