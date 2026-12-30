import test from 'node:test';
import assert from 'node:assert/strict';
import {
  comparisonActions,
  eligibleSelection,
} from '../src/comparison-access.ts';

test('a comparação privada exige pedido antes de selecionar e distingue remetente e destinatário', () => {
  for (const reason of [
    'private',
    'disabled',
    'my-settings',
    'declined',
    'revoked',
    'cancelled',
  ]) {
    assert.deepEqual(comparisonActions({ reason, eligible: false }), [
      'request',
    ]);
  }
  assert.deepEqual(comparisonActions({ reason: 'sent' }), ['cancel']);
  assert.deepEqual(comparisonActions({ reason: 'received' }), [
    'accept',
    'decline',
  ]);
  assert.deepEqual(comparisonActions({ reason: 'cooldown' }), []);
  assert.deepEqual(
    comparisonActions({ reason: 'individual', eligible: true }),
    ['compare', 'revoke'],
  );
  assert.deepEqual(comparisonActions({ reason: 'available', eligible: true }), [
    'compare',
  ]);
});

test('o grupo perde amigos removidos ou revogados sem incluir novos amigos por conta própria', () => {
  const selected = ['a', 'b', 'c'];
  assert.deepEqual(
    eligibleSelection(selected, [
      { id: 'a', eligible: false },
      { id: 'c', eligible: true },
      { id: 'd', eligible: true },
    ]),
    ['c'],
  );
  assert.deepEqual(eligibleSelection(selected, []), []);
});
