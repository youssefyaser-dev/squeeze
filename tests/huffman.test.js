import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frequencies, buildTree, codeLengths, canonical, entropy, averageLength, compress, decompress } from '../src/huffman.js';

const enc = (s) => new TextEncoder().encode(s);
const text = (b) => new TextDecoder().decode(b);

test('frequencies count bytes', () => {
  const f = frequencies(enc('abca'));
  assert.equal(f.get(97), 2); assert.equal(f.get(98), 1);
});

test('classic example gives the optimal lengths', () => {
  // a:45 b:13 c:12 d:16 e:9 f:5 from the textbook; optimal cost is 224 bits per 100 symbols
  const f = new Map([[97, 45], [98, 13], [99, 12], [100, 16], [101, 9], [102, 5]]);
  const lens = codeLengths(buildTree(f));
  let cost = 0; for (const [s, n] of f) cost += n * lens.get(s);
  assert.equal(cost, 224);
  assert.equal(lens.get(97), 1);
});

test('lengths satisfy the Kraft equality for a full tree', () => {
  const lens = codeLengths(buildTree(frequencies(enc('the quick brown fox jumps over the lazy dog'))));
  const kraft = [...lens.values()].reduce((a, l) => a + 2 ** -l, 0);
  assert.ok(Math.abs(kraft - 1) < 1e-12);
});

test('canonical codes are prefix free and ordered', () => {
  const codes = canonical(codeLengths(buildTree(frequencies(enc('mississippi river')))));
  const list = [...codes.values()].map((c) => c.code.toString(2).padStart(c.len, '0'));
  for (const a of list) for (const b of list) if (a !== b) assert.ok(!b.startsWith(a), `${a} prefixes ${b}`);
});

test('average length sits between entropy and entropy + 1', () => {
  const f = frequencies(enc('abracadabra alakazam'));
  const avg = averageLength(f, canonical(codeLengths(buildTree(f))));
  assert.ok(avg >= entropy(f) - 1e-9 && avg < entropy(f) + 1);
});

test('round trip text, binary and unicode', () => {
  for (const s of ['hello hello hello', 'a', 'aaaaaaaa', 'héllo wörld ✓', 'The quick brown fox.'.repeat(20)]) assert.equal(text(decompress(compress(s))), s);
  const bin = Uint8Array.from({ length: 1000 }, (_, i) => (i * 7 + (i >> 3)) & 255);
  assert.deepEqual(decompress(compress(bin)), bin);
});

test('empty input round trips', () => {
  assert.equal(decompress(compress('')).length, 0);
});

test('repetitive text shrinks and random bytes barely do', () => {
  const rep = enc('abcabcabc'.repeat(200));
  assert.ok(compress(rep).length < rep.length / 2);
  let seed = 1; const rnd = Uint8Array.from({ length: 2000 }, () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed >> 16; });
  assert.ok(compress(rnd).length > rnd.length * 0.8);
});

test('compression is deterministic', () => {
  assert.deepEqual(compress('same input'), compress('same input'));
});

test('corrupt or short data throws', () => {
  assert.throws(() => decompress(new Uint8Array([1, 2])));
  const good = compress('hello world hello');
  assert.throws(() => decompress(good.slice(0, good.length - 3)));
});
