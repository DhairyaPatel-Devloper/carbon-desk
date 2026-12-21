import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findGood, searchGoods, defaultValue, benchmark, routeLetters, formatCn, cnDigits, listCountries } from '../../src/engine/index.mjs';

test('cn helpers', () => {
  assert.equal(cnDigits('7318 15 88'), '73181588');
  assert.equal(formatCn('73181588'), '7318 15 88');
  assert.equal(formatCn('2523100090'), '2523 10 00 90');
});

test('findGood matches the longest listed prefix', () => {
  const r = findGood('7318 15 88');
  assert.equal(r.ok, true);
  assert.equal(r.value.cn, '7318 15');
  assert.equal(r.value.sector, 'Iron and steel');
});

test('findGood asks for more digits on a parent row', () => {
  const r = findGood('7318');
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'needs_more_digits');
  assert.ok(r.error.options.length > 5);
  assert.ok(r.error.options.every((o) => o.cn.startsWith('7318')));
});

test('findGood refuses goods outside CBAM and malformed codes', () => {
  assert.equal(findGood('8703 23 19').error.code, 'not_a_cbam_good'); // cars
  assert.equal(findGood('12').error.code, 'bad_cn_code');
  assert.equal(findGood('').error.code, 'bad_cn_code');
  assert.equal(findGood(null).error.code, 'bad_cn_code');
});

test('searchGoods finds by words and by code', () => {
  const byWords = searchGoods('threaded bolts');
  assert.ok(byWords.some((g) => g.cn === '7318 15'));
  const byCode = searchGoods('7208');
  assert.equal(byCode[0].cn, '7208');
  assert.deepEqual(searchGoods(''), []);
  assert.deepEqual(searchGoods('zzzzqq'), []);
});

test('defaultValue uses the country table', () => {
  const r = defaultValue('India', '73181588');
  assert.equal(r.ok, true);
  assert.equal(r.value.total, 5.72);
  assert.equal(r.value.source, 'country');
  assert.equal(r.value.routeMarker, '(C)');
});

test('defaultValue falls back for an unknown country and says so', () => {
  const good = defaultValue('Atlantis', '73181588', 'good');
  assert.equal(good.ok, true);
  assert.equal(good.value.source, 'other_countries');
  assert.equal(good.value.country, null);
  const precursor = defaultValue('Atlantis', '7213', 'precursor');
  assert.equal(precursor.ok, true);
  assert.equal(precursor.value.source, 'annex_iv');
});

test('listCountries excludes the catch-all sheet', () => {
  const countries = listCountries();
  assert.ok(countries.includes('India'));
  assert.ok(!countries.includes('Other countries and territories'));
  assert.ok(countries.length > 100);
});

test('routeLetters', () => {
  assert.deepEqual(routeLetters('(C)'), ['C']);
  assert.deepEqual(routeLetters('(C)/(F)'), ['C', 'F']);
  assert.deepEqual(routeLetters('(F)(1)'), ['F']);
  assert.deepEqual(routeLetters(''), []);
});

test('benchmark picks the row for the route from the default value table', () => {
  const b = benchmark('73181588', 'B', { year: 2026, letters: ['C'] });
  assert.equal(b.ok, true);
  assert.equal(b.value.value, 1.364);
  const e = benchmark('73181588', 'B', { year: 2026, route: 'E' });
  assert.equal(e.value.value, 0.066);
  const a = benchmark('73181588', 'A', { year: 2026 });
  assert.equal(a.value.value, 0.038);
});

test('benchmark uses the year variant', () => {
  assert.equal(benchmark('73181535', 'B', { year: 2026 }).value.value, 1.154);
  assert.equal(benchmark('73181535', 'B', { year: 2027 }).value.value, 1.154);
  assert.equal(benchmark('73181535', 'B', { year: 2028 }).value.value, 1.116);
});

test('benchmark asks for the route when it cannot tell', () => {
  const r = benchmark('72071111', 'A', { year: 2026 });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'route_needed');
  assert.equal(r.error.options.length, 3);
});

test('benchmark accepts a short code only when every good under it agrees', () => {
  const same = benchmark('7213', 'B', { year: 2026, letters: ['C'] });
  assert.equal(same.ok, true);
  assert.equal(same.value.value, 1.364);
  const differs = benchmark('731815', 'B', { year: 2026, letters: ['C'] });
  assert.equal(differs.ok, false);
  assert.equal(differs.error.code, 'needs_more_digits');
});

test('benchmark refuses unknown codes', () => {
  assert.equal(benchmark('99999999', 'B', { year: 2026 }).error.code, 'no_benchmark');
});
