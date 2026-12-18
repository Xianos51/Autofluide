import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration, formatNumber, formatRate, formatRelativeTime } from '../src/format.js';

test('les petits nombres restent lisibles en français', () => {
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(999), '999');
  assert.equal(formatRate(1.25), '1,25');
});

test('les grands nombres utilisent des suffixes progressifs', () => {
  assert.equal(formatNumber(1000), '1 k');
  assert.equal(formatNumber(1000000), '1 M');
  assert.equal(formatNumber(1000000000), '1 Md');
  assert.equal(formatNumber(1234, 'scientific'), '1,23e3');
  assert.equal(formatNumber(1e36), '1,00e36');
  assert.equal(formatNumber(1e300).length < 12, true);
});

test('les valeurs invalides sont affichées comme zéro', () => {
  assert.equal(formatNumber(Number.NaN), '0');
  assert.equal(formatNumber(-10), '0');
  assert.equal(formatRate(Number.POSITIVE_INFINITY), '0');
});

test('les durées sont compactes et lisibles', () => {
  assert.equal(formatDuration(45), '45 s');
  assert.equal(formatDuration(120), '2 min');
  assert.equal(formatDuration(7380), '2 h 3 min');
  assert.equal(formatDuration(90000), '1 j 1 h');
});

test('les horodatages relatifs restent discrets', () => {
  const now = 1000000000;
  assert.equal(formatRelativeTime(now - 10000, now), 'à l’instant');
  assert.equal(formatRelativeTime(now - 120000, now), 'il y a 2 min');
  assert.equal(formatRelativeTime(now - 7200000, now), 'il y a 2 h');
  assert.equal(formatRelativeTime(now - 172800000, now), 'il y a 2 j');
});
