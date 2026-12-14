const marker = /^ {0,3}<!--\s*relay:([a-zA-Z0-9][a-zA-Z0-9._-]*)\s*-->\s*$/;
function splitSections(markdown, label) {
  const result = new Map();
  const lines = markdown
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
  let current, fence;
  const fail = (line, why) => {
    throw new Error(label + ' line ' + line + ': ' + why);
  };
  lines.forEach((row, i) => {
    const line = i + 1;
    const match = !fence && marker.exec(row);
    if (match) {
      if (result.has(match[1])) fail(line, 'duplicate section ' + match[1]);
      current = { line, body: [], blocks: [] };
      result.set(match[1], current);
      return;
    }
    if (!fence && /^\s*<!--\s*relay\b/.test(row)) fail(line, 'invalid section marker');
    if (!current) {
      if (row.trim()) fail(line, 'start with <!-- relay:intro -->');
      return;
    }
    current.body.push(row);
    if (fence) {
      if (fence.end.test(row)) fence = null;
      else fence.block.push(row);
      return;
    }
    const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(row);
    if (open) {
      const block = [open[2].trim()];
      current.blocks.push(block);
      fence = {
        line,
        block,
        end: new RegExp('^ {0,3}' + open[1][0] + '{' + open[1].length + ',}[ \\t]*$'),
      };
    }
  });
  if (fence) fail(fence.line, 'unclosed code fence');
  if (!result.size) fail(1, 'no marked sections');
  for (const [id, section] of result) {
    while (section.body.length && !section.body.at(-1).trim()) section.body.pop();
    if (!section.body.length) fail(section.line, 'empty section ' + id);
    section.body = section.body.join('\n');
  }
  return result;
}

async function digest(text) {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}

function validate(receipt) {
  if (
    !receipt ||
    receipt.version !== 1 ||
    !receipt.sections ||
    typeof receipt.sections !== 'object' ||
    Array.isArray(receipt.sections) ||
    !Object.keys(receipt.sections).length
  )
    throw new Error('Invalid review file');
  for (const [id, pair] of Object.entries(receipt.sections)) {
    if (
      !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id) ||
      ![pair?.source, pair?.translation].every((x) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x))
    ) {
      throw new Error('Invalid review entry: ' + id);
    }
  }
}

// With no review file, check the structure and examples only. A review file
// records the two texts independently so editing either side can be detected.
export async function inspect(sourceText, translationText, receipt) {
  if (receipt !== undefined) validate(receipt);
  const source = splitSections(sourceText, 'Source');
  const target = splitSections(translationText, 'Translation');
  const before = new Map(Object.entries(receipt?.sections ?? {}));
  const ids = new Set([...source.keys(), ...target.keys(), ...before.keys()]);
  const fresh = new Map();
  const sections = [];
  for (const id of ids) {
    const a = source.get(id),
      b = target.get(id),
      prev = before.get(id);
    const row = { id, sourceLine: a?.line ?? null, targetLine: b?.line ?? null };
    if (!a || !b) row.status = a ? 'missing' : b ? 'orphan' : 'deleted';
    else {
      const pair = { source: await digest(a.body), translation: await digest(b.body) };
      fresh.set(id, pair);
      const sourceChanged = prev && prev.source !== pair.source;
      const targetChanged = prev && prev.translation !== pair.translation;
      if (JSON.stringify(a.blocks) !== JSON.stringify(b.blocks)) row.status = 'code-drift';
      else if (!receipt) row.status = 'paired';
      else if (!prev) row.status = 'added';
      else if (sourceChanged) row.status = targetChanged ? 'both-edited' : 'source-edited';
      else row.status = targetChanged ? 'translation-edited' : 'clean';
    }
    sections.push(row);
  }
  const pending = sections.filter((r) => !['paired', 'clean'].includes(r.status)).length;
  return {
    mode: receipt ? 'review' : 'structure',
    pending,
    sections,
    baseline: sections.some((r) => ['missing', 'orphan', 'code-drift'].includes(r.status))
      ? null
      : { version: 1, sections: Object.fromEntries(fresh) },
  };
}

export async function snapshot(sourceText, translationText) {
  const { baseline, sections } = await inspect(sourceText, translationText);
  if (!baseline)
    throw new Error(
      'Resolve section or example differences before recording: ' +
        sections
          .filter((s) => s.status !== 'paired')
          .map((s) => s.id)
          .join(', '),
    );
  return baseline;
}
