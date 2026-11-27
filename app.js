import { frequencies, buildTree, codeLengths, canonical, entropy, averageLength, compress } from './src/huffman.js';

const $ = (id) => document.getElementById(id);
$('in').value = 'she sells sea shells by the sea shore, the shells she sells are sea shells for sure';
const show = (c) => (c === 32 ? '␠' : c === 10 ? '↵' : String.fromCharCode(c));

function tidy(node, x = { n: 0 }, d = 0) {
  if (!node) return null;
  if (node.sym !== undefined) return { ...node, d, x: x.n++ };
  const l = tidy(node.left, x, d + 1), r = tidy(node.right, x, d + 1);
  return { ...node, d, l, r, x: ((l?.x ?? r.x) + (r?.x ?? l.x)) / 2 };
}
function svgTree(root) {
  if (!root) return '';
  const nodes = [], edges = [], maxD = (n) => (n ? Math.max(n.d, maxD(n.l), maxD(n.r)) : 0), D = maxD(root);
  let leaves = 0; (function c(n) { if (!n) return; if (n.sym !== undefined) leaves++; c(n.l); c(n.r); })(root);
  const X = (x) => 24 + x * (Math.min(46, 640 / leaves)), Y = (d) => 24 + d * 44;
  (function walk(n) {
    if (!n) return; nodes.push(n);
    for (const [c, bit] of [[n.l, 0], [n.r, 1]]) if (c) { edges.push(`<line x1="${X(n.x)}" y1="${Y(n.d)}" x2="${X(c.x)}" y2="${Y(c.d)}" stroke="var(--line)" stroke-width="2"/><text x="${(X(n.x) + X(c.x)) / 2 + (bit ? 5 : -9)}" y="${(Y(n.d) + Y(c.d)) / 2}" font-size="10" fill="var(--mut)" font-family="Fira Code">${bit}</text>`); walk(c); }
  })(root);
  const dots = nodes.map((n) => n.sym !== undefined
    ? `<g><rect x="${X(n.x) - 13}" y="${Y(n.d) - 12}" width="26" height="24" rx="6" fill="var(--a)"/><text x="${X(n.x)}" y="${Y(n.d) + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#16140d" font-family="Fira Code">${show(n.sym)}</text></g>`
    : `<circle cx="${X(n.x)}" cy="${Y(n.d)}" r="9" fill="var(--bg)" stroke="var(--line)" stroke-width="2"/><text x="${X(n.x)}" y="${Y(n.d) + 3.5}" text-anchor="middle" font-size="9" fill="var(--mut)" font-family="Fira Code">${n.n}</text>`).join('');
  return `<svg viewBox="0 0 ${X(leaves) + 10} ${Y(D) + 24}">${edges.join('')}${dots}</svg>`;
}
function draw() {
  const bytes = new TextEncoder().encode($('in').value), f = frequencies(bytes), tree = buildTree(f);
  if (!tree) { $('stats').innerHTML = ''; $('tree').innerHTML = ''; $('table').innerHTML = ''; return; }
  const codes = canonical(codeLengths(tree)), packed = compress(bytes).length, avg = averageLength(f, codes);
  $('stats').innerHTML = [['original', bytes.length + ' B'], ['packed', packed + ' B'], ['ratio', Math.round((packed / bytes.length) * 100) + '%', 1], ['bits per char, H ' + entropy(f).toFixed(2), avg.toFixed(2)]].map(([k, v, hi]) => `<div class="stat${hi ? ' hi' : ''}"><b>${v}</b><span>${k}</span></div>`).join('');
  $('tree').innerHTML = svgTree(tidy(tree));
  const max = Math.max(...f.values());
  $('table').innerHTML = [...f].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([s, n]) => `<div class="row"><i>${show(s)}</i><div><div class="bar" style="width:${(n / max) * 100}%"></div></div><span class="code">${codes.get(s).code.toString(2).padStart(codes.get(s).len, '0')}</span></div>`).join('');
}
$('in').oninput = draw;
$('theme').onclick = () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'dark' ? '' : 'dark'; draw(); };
draw(); window.__ready = true;
