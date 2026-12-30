import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickOrder } from '../src/pick-order.ts';

test('surpresa prioriza os três primeiros, sem mutação nem repetição', () => {
  const items = Object.freeze([1, 2, 3, 4, 5]);
  assert.deepEqual(
    pickOrder(items, true, () => 0.99),
    [3, 1, 2, 4, 5],
  );
  assert.deepEqual(pickOrder(items, false), [1, 2, 3, 4, 5]);
  assert.deepEqual(pickOrder([], true), []);
  assert.deepEqual(pickOrder([1], true), [1]);
  assert.deepEqual(
    pickOrder([1, 2], true, () => 0.75),
    [2, 1],
  );
});
