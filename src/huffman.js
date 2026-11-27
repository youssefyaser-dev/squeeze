export function frequencies(bytes) {
  const f = new Map();
  for (const b of bytes) f.set(b, (f.get(b) ?? 0) + 1);
  return f;
}

// Build the tree with a simple priority list. Ties break on the lowest symbol so output is deterministic.
export function buildTree(freq) {
  let nodes = [...freq].map(([sym, n]) => ({ sym, n, min: sym }));
  if (nodes.length === 0) return null;
  if (nodes.length === 1) return { n: nodes[0].n, min: nodes[0].min, left: nodes[0], right: null };
  const order = (a, b) => a.n - b.n || a.min - b.min;
  nodes.sort(order);
  while (nodes.length > 1) {
    const a = nodes.shift(), b = nodes.shift();
    const parent = { n: a.n + b.n, min: Math.min(a.min, b.min), left: a, right: b };
    let i = 0; while (i < nodes.length && order(nodes[i], parent) <= 0) i++;
    nodes.splice(i, 0, parent);
  }
  return nodes[0];
}

export function codeLengths(tree) {
  const out = new Map();
  const walk = (node, d) => {
    if (!node) return;
    if (node.sym !== undefined) { out.set(node.sym, Math.max(d, 1)); return; }
    walk(node.left, d + 1); walk(node.right, d + 1);
  };
  walk(tree, 0);
  return out;
}

// Canonical codes: sorted by (length, symbol) so only the lengths need to be stored.
export function canonical(lengths) {
  const syms = [...lengths].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const codes = new Map();
  let code = 0, prev = 0;
  for (const [sym, len] of syms) {
    code <<= len - prev; prev = len;
    codes.set(sym, { code, len });
    code++;
  }
  return codes;
}

export function entropy(freq) {
  let total = 0; for (const n of freq.values()) total += n;
  let h = 0; for (const n of freq.values()) h -= (n / total) * Math.log2(n / total);
  return h;
}

export function averageLength(freq, codes) {
  let total = 0, bits = 0;
  for (const [s, n] of freq) { total += n; bits += n * codes.get(s).len; }
  return total ? bits / total : 0;
}

// Format: u32 length, u16 symbol count, then (symbol, length) pairs, then the packed bits.
export function compress(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const freq = frequencies(bytes), tree = buildTree(freq);
  const lengths = tree ? codeLengths(tree) : new Map(), codes = canonical(lengths);
  const pairs = [...lengths].sort((a, b) => a[0] - b[0]);
  const bits = [];
  for (const b of bytes) { const { code, len } = codes.get(b); for (let i = len - 1; i >= 0; i--) bits.push((code >>> i) & 1); }
  const body = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((bit, i) => { if (bit) body[i >> 3] |= 0x80 >> (i & 7); });
  const head = new Uint8Array(6 + pairs.length * 2), dv = new DataView(head.buffer);
  dv.setUint32(0, bytes.length); dv.setUint16(4, pairs.length);
  pairs.forEach(([s, l], i) => { head[6 + i * 2] = s; head[7 + i * 2] = l; });
  const out = new Uint8Array(head.length + body.length); out.set(head); out.set(body, head.length);
  return out;
}

export function decompress(data) {
  if (data.length < 6) throw new Error('too short');
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength), n = dv.getUint32(0), count = dv.getUint16(4);
  if (data.length < 6 + count * 2) throw new Error('truncated header');
  const lengths = new Map();
  for (let i = 0; i < count; i++) lengths.set(data[6 + i * 2], data[7 + i * 2]);
  const codes = canonical(lengths), table = new Map();
  for (const [sym, { code, len }] of codes) table.set(`${len}:${code}`, sym);
  const out = new Uint8Array(n), start = 6 + count * 2;
  let code = 0, len = 0, o = 0;
  for (let i = 0; o < n; i++) {
    if (start + (i >> 3) >= data.length) throw new Error('truncated data');
    code = (code << 1) | ((data[start + (i >> 3)] >> (7 - (i & 7))) & 1); len++;
    const sym = table.get(`${len}:${code}`);
    if (sym !== undefined) { out[o++] = sym; code = 0; len = 0; }
    else if (len > 32) throw new Error('corrupt data');
  }
  return out;
}
