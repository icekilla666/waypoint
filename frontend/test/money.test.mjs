import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatMoney } from '../src/lib/money.ts';

test('крупные суммы форматируются без потери копеек', () => {
  assert.equal(
    formatMoney('999999999999999.99', 'RUB').replaceAll('\u00a0', ' '),
    '999 999 999 999 999,99 ₽',
  );
  assert.equal(
    formatMoney('123456789012.34', 'EUR').replaceAll('\u00a0', ' '),
    '123 456 789 012,34 €',
  );
});

test('нулевая сумма и отрицательный остаток сохраняют точность', () => {
  assert.equal(formatMoney('0.00', 'USD').replaceAll('\u00a0', ' '), '0,00 $');
  assert.equal(
    formatMoney('-0.01', 'RUB').replaceAll('\u00a0', ' '),
    '−0,01 ₽',
  );
  assert.equal(
    formatMoney('-1000000000000.01', 'RUB').replaceAll('\u00a0', ' '),
    '−1 000 000 000 000,01 ₽',
  );
});
