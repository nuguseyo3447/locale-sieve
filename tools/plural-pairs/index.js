// Keep the input spelling. A numeric literal alone cannot distinguish 1 and 1.0.
function decimal(text) {
  if (typeof text !== 'string' || !/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(text)) {
    throw new Error('Use unsigned decimal strings with 1–9 integer and up to 4 fraction digits.');
  }
  return text.split('.')[1]?.length || 0;
}

export function defaultNumbers(integersOnly = false) {
  const values = Array.from({ length: 201 }, (_, n) => String(n));
  values.push('1000', '10000', '100000', '1000000', '2000000');
  if (!integersOnly)
    for (let i = 0; i <= 24; i++)
      for (const tail of ['0', '1', '5', '00', '01', '10']) values.push(i + '.' + tail);
  return values;
}

function canonicalize(locales) {
  if (!Array.isArray(locales) || locales.length < 2 || locales.length > 8)
    throw new Error('Choose 2–8 distinct locales.');
  const names = Intl.getCanonicalLocales(locales);
  if (names.length !== locales.length) throw new Error('Duplicate locale.');
  if (Intl.PluralRules.supportedLocalesOf(names).length !== names.length)
    throw new Error('Unsupported locale in this runtime.');
  return names;
}

// Each row covers one category combination for every pair of locale columns.
function pairs(row) {
  const out = [];
  for (let i = 0; i < row.length; i++)
    for (let j = i + 1; j < row.length; j++) out.push(i + ':' + row[i] + '|' + j + ':' + row[j]);
  return out;
}

export function generate(locales, { type = 'cardinal', numbers = defaultNumbers() } = {}) {
  const names = canonicalize(locales);
  if (!['cardinal', 'ordinal'].includes(type)) throw new Error('Expected cardinal or ordinal.');
  if (!Array.isArray(numbers) || !numbers.length || numbers.length > 5000)
    throw new Error('Supply 1–5000 input numbers.');
  const cache = new Map();
  function rules(digits) {
    if (!cache.has(digits))
      cache.set(
        digits,
        names.map(
          (name) =>
            new Intl.PluralRules(name, {
              type,
              minimumFractionDigits: digits,
              maximumFractionDigits: digits,
            }),
        ),
      );
    return cache.get(digits);
  }
  const unique = new Map(),
    contrasts = new Map();
  const labels = rules(0).map((rule) => rule.resolvedOptions().pluralCategories);
  const rows = [];
  for (const text of new Set(numbers)) {
    const precision = decimal(text);
    const categories = rules(precision).map((rule) => rule.select(Number(text)));
    const row = { text, precision, categories };
    rows.push(row);
    const key = categories.join('/');
    if (!unique.has(key)) unique.set(key, row);
    if (text === '1' || text === '1.0') contrasts.set(text, row);
  }
  const choices = [...unique.values()];
  const coverage = choices.map((row) => pairs(row.categories));
  const uncovered = new Set(coverage.flat());
  const pairCount = uncovered.size;
  const selected = [];
  function take(row) {
    selected.push(row);
    for (const id of pairs(row.categories)) uncovered.delete(id);
  }
  // Prefer the specific 1 / 1.0 contrast when observable across the inputs.
  if (
    contrasts.size === 2 &&
    contrasts.get('1').categories.join('/') !== contrasts.get('1.0').categories.join('/')
  ) {
    take(contrasts.get('1'));
    take(contrasts.get('1.0'));
  }
  const pinned = selected.length;
  while (uncovered.size) {
    let best = -1,
      gain = 0;
    coverage.forEach((ids, i) => {
      const score = ids.reduce((sum, id) => sum + Number(uncovered.has(id)), 0);
      if (score > gain) {
        gain = score;
        best = i;
      }
    });
    take(choices[best]);
  }
  // Remove redundant greedy choices without losing a single observed pair.
  const counts = new Map();
  for (const row of selected)
    for (const id of pairs(row.categories)) counts.set(id, (counts.get(id) || 0) + 1);
  for (let i = selected.length - 1; i >= pinned; i--) {
    const ids = pairs(selected[i].categories);
    if (ids.every((id) => counts.get(id) > 1)) {
      for (const id of ids) counts.set(id, counts.get(id) - 1);
      selected.splice(i, 1);
    }
  }
  const unseen = Object.fromEntries(
    names.map((name, i) => [name, labels[i].filter((c) => !rows.some((r) => r.categories[i] === c))]),
  );
  return {
    locales: names,
    type,
    examined: rows.length,
    observedPairs: pairCount,
    unseen,
    cases: selected,
  };
}
