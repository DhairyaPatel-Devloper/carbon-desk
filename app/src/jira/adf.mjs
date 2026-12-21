// Builds Atlassian Document Format (the rich text Jira Cloud expects) from plain parts.
// Only text is ever placed in text nodes, so nothing a person types can become markup.

// eslint-disable-next-line no-control-regex -- removing control characters is the point
const clean = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

export const t = (text, marks) => {
  const node = { type: 'text', text: clean(text) };
  if (marks && marks.length) node.marks = marks;
  return node;
};
export const b = (text) => t(text, [{ type: 'strong' }]);
export const link = (text, href) => t(text, [{ type: 'link', attrs: { href } }]);

const inline = (parts) => (Array.isArray(parts) ? parts : [parts]).map((x) => (typeof x === 'string' ? t(x) : x)).filter((x) => x.text !== '');

export const p = (...parts) => ({ type: 'paragraph', content: inline(parts.flat()) });
export const h = (text, level = 3) => ({ type: 'heading', attrs: { level }, content: [t(text)] });
export const ul = (items) => ({
  type: 'bulletList',
  content: items.map((item) => ({ type: 'listItem', content: [p(item)] })),
});
export const note = (text, panelType = 'info') => ({ type: 'panel', attrs: { panelType }, content: [p(text)] });

export const doc = (...blocks) => ({
  type: 'doc',
  version: 1,
  content: blocks.flat().filter(Boolean).filter((x) => x.type !== 'paragraph' || x.content.length > 0),
});

// A two-column "label: value" list, skipping empty values.
export const facts = (rows) => ul(rows.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [b(`${k}: `), t(String(v))]));
