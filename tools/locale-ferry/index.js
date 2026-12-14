import { parseCatalog, compareCatalogs } from './sieve.js';

function catalog(text, label) {
  let doc;
  try {
    doc = parseCatalog(text);
  } catch (error) {
    throw new Error(label + ': ' + error.message + (error.line ? ' (line ' + error.line + ')' : ''));
  }
  const values = new Map(),
    byText = new Map();
  mapLeaves(doc.value, '', (value, path) => {
    if (typeof value !== 'string') throw new Error(label + ': expected string or object at ' + path);
    values.set(path, value);
    if (!byText.has(value)) byText.set(value, []);
    byText.get(value).push(path);
  });
  return { doc, values, byText };
}

// Build the result from the new source shape, never by assigning untrusted keys.
function mapLeaves(value, path, fn) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fn(value, path);
  return Object.fromEntries(
    Object.entries(value).map(([key, childValue]) => {
      const pointer = path + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
      return [key, mapLeaves(childValue, pointer, fn)];
    }),
  );
}

export function migrate(oldText, newText, translationText) {
  const old = catalog(oldText, 'old source');
  const next = catalog(newText, 'new source');
  const target = catalog(translationText, 'translation');
  const issues = compareCatalogs(old.doc, target.doc).issues;
  const unsafe = new Set(
    issues.filter((i) => i.code === 'placeholder' || i.code === 'empty').map((i) => i.path),
  );
  const consumed = new Set(),
    actions = [];
  const counts = { kept: 0, moved: 0, review: 0, retired: 0 };
  const draft = mapLeaves(next.doc.value, '', (value, path) => {
    const line = next.doc.lines.get(path);
    let from = path;
    function review(reason, candidates) {
      counts.review++;
      actions.push({ status: 'review', path, line, reason, ...(candidates ? { candidates } : {}) });
      return '';
    }
    if (old.values.has(path)) {
      if (old.values.get(path) !== value) return review('source-changed');
    } else {
      if (target.values.has(path)) return review('occupied-destination');
      const candidates = old.byText.get(value) || [];
      if (!value.trim() || !candidates.length) return review('new');
      if (candidates.length !== 1 || next.byText.get(value).length !== 1)
        return review('ambiguous', candidates.slice(0, 5));
      from = candidates[0];
      if (next.values.has(from)) return review('source-key-reused', [from]);
    }
    if (!target.values.has(from)) return review('untranslated', [from]);
    if (unsafe.has(from)) return review('invalid-translation', [from]);
    consumed.add(from);
    if (from === path) counts.kept++;
    else {
      counts.moved++;
      actions.push({ status: 'moved', from, path, line });
    }
    return target.values.get(from);
  });
  const retired = [];
  for (const [path, translation] of target.values) {
    if (!consumed.has(path)) retired.push({ path, translation, source: old.values.get(path) ?? null });
  }
  counts.retired = retired.length;
  return { counts, draft, actions, retired };
}
