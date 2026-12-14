// Both the CLI and the offline page use this module. No filesystem or DOM access.
const own = (object, key) => Object.hasOwn(object, key);
const kind = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);
const child = (path, key) => path + '/' + String(key).replaceAll('~', '~0').replaceAll('/', '~1');

export class CatalogError extends Error {
  constructor(message, line = null) {
    super(message);
    this.name = 'CatalogError';
    this.line = line;
  }
}

// JSON.parse validates the grammar. A second pass indexes key locations before
// duplicate properties can disappear from the comparison. Decode keys so that
// "a" and "\u0061" in the same object count as a duplicate.
function indexLines(text) {
  const tokens = /"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g;
  const lines = new Map();
  let end = 0;
  let line = 1;
  function next() {
    const match = tokens.exec(text);
    for (let i = end; i < match.index; i++) {
      if (text[i] === '\n' || (text[i] === '\r' && text[i + 1] !== '\n')) line++;
    }
    end = tokens.lastIndex;
    return match[0];
  }
  function visit(token, path, depth) {
    if (depth > 128) throw new CatalogError('Nesting exceeds 128 levels', line);
    const object = token === '{';
    if (!object && token !== '[') return;
    let index = 0;
    let item = next();
    while (item !== (object ? '}' : ']')) {
      const key = object ? JSON.parse(item) : index++;
      const pointer = child(path, key);
      if (lines.has(pointer)) {
        throw new CatalogError('Duplicate key ' + JSON.stringify(pointer), line);
      }
      lines.set(pointer, line);
      if (object) {
        next(); // colon
        item = next();
      }
      visit(item, pointer, depth + 1);
      item = next();
      if (item === ',') item = next();
    }
  }
  const start = next();
  lines.set('', line);
  visit(start, '', 0);
  return lines;
}

export function parseCatalog(input) {
  const text = input.replace(/^\uFEFF/, '');
  let value;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const location = error.message.match(/line (\d+) column (\d+)/i);
    // Do not echo translation contents from engine-specific error messages.
    throw new CatalogError(
      'Invalid JSON' + (location ? ' at column ' + location[2] : ''),
      location ? Number(location[1]) : null,
    );
  }
  if (kind(value) !== 'object') throw new CatalogError('Expected a JSON object at the root');
  return { value, lines: indexLines(text) };
}

// Keep the interpolation style significant. Order and repetition can change
// between languages. This is deliberately not a full ICU MessageFormat parser.
function placeholders(text, syntax) {
  const names = new Set();
  const pattern =
    /\{\{\s*(-\s*)?([\p{L}\p{N}\p{M}_.$-]+)\s*(?:,[^{}]*)?\}\}|\$\{\s*([\p{L}\p{N}\p{M}_.$-]+)\s*\}|(?<!\{)\{\s*([\p{L}\p{N}\p{M}_.$-]+)\s*\}(?!\})/gu;
  for (const [, raw, double, dollar, single] of text.matchAll(pattern)) {
    if (double && (syntax === 'auto' || syntax === 'double')) {
      names.add('{{' + (raw ? '- ' : '') + double + '}}');
    }
    if (dollar && (syntax === 'auto' || syntax === 'dollar')) names.add('${' + dollar + '}');
    if (single && (syntax === 'auto' || syntax === 'single')) names.add('{' + single + '}');
  }
  return names;
}

export const syntaxes = ['auto', 'double', 'single', 'dollar', 'off'];

export function compareCatalogs(source, target, { syntax = 'auto' } = {}) {
  if (!syntaxes.includes(syntax)) throw new RangeError('Unknown placeholder syntax: ' + syntax);
  const issues = [];
  let passed = 0;
  function report(code, path, details = {}) {
    issues.push({
      code,
      path,
      sourceLine: source.lines.get(path) ?? null,
      targetLine: target.lines.get(path) ?? null,
      ...details,
    });
  }
  function walk(a, b, path) {
    const type = kind(a);
    if (type !== kind(b)) {
      report('type', path, { expected: type, actual: kind(b) });
      return;
    }
    if (type === 'object' || type === 'array') {
      for (const key of Object.keys(a)) {
        const pointer = child(path, key);
        if (own(b, key)) walk(a[key], b[key], pointer);
        else report('missing', pointer);
      }
      for (const key of Object.keys(b)) {
        if (!own(a, key)) report('extra', child(path, key));
      }
      return;
    }
    if (type === 'string') {
      if (a.trim() && !b.trim()) {
        report('empty', path);
        return;
      }
      if (syntax !== 'off') {
        const expected = placeholders(a, syntax);
        const actual = placeholders(b, syntax);
        const missing = [...expected].filter((name) => !actual.has(name));
        const extra = [...actual].filter((name) => !expected.has(name));
        if (missing.length || extra.length) {
          report('placeholder', path, { missing, extra });
          return;
        }
      }
    }
    passed++;
  }
  walk(source.value, target.value, '');
  return { passed, issues };
}

export function compare(sourceText, targetText, options) {
  return compareCatalogs(parseCatalog(sourceText), parseCatalog(targetText), options);
}

export function describeIssue(issue) {
  switch (issue.code) {
    case 'missing':
      return 'Key missing from translation';
    case 'extra':
      return 'Key absent from source';
    case 'empty':
      return 'Translation is blank';
    case 'type':
      return 'Expected ' + issue.expected + ', got ' + issue.actual;
    case 'placeholder':
      return [
        issue.missing.length && 'Missing ' + issue.missing.join(', '),
        issue.extra.length && 'Unexpected ' + issue.extra.join(', '),
      ]
        .filter(Boolean)
        .join(' · ');
  }
}
