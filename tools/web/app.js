const $ = (selector) => document.querySelector(selector);
const ferry = settings.name === 'locale-ferry',
  plural = settings.name === 'plural-pairs';
let lang = navigator.language.startsWith('ko') ? 'ko' : 'en';
const tr = (en, ko) => (lang === 'ko' ? ko : en);
const ui = {
  'locale-ferry': [
    ['Move translation keys', '번역 키 이동'],
    [
      'Only exact, unique matches move automatically.',
      '원문이 같고 중복이 없으면 기존 번역을 옮깁니다.',
    ],
    ['Changes', '변경 내역'],
    ['Previous source', '이전 원문'],
    ['New source', '새 원문'],
    ['Translation', '기존 번역'],
  ],
  'plural-pairs': [
    ['Plural tests', '복수형 테스트'],
    ['Separate locale codes and numbers with commas.', '언어 코드와 숫자는 쉼표로 구분하세요.'],
    ['Results', '결과'],
    ['Locales (2–8)', '언어 코드 (2~8개)'],
    ['Rule', '규칙'],
    ['Numbers (optional)', '숫자 (선택)'],
  ],
  'section-relay': [
    ['Markdown changes', '문단별 변경 내역'],
    [
      'Start each section with <!-- relay:id --> in both files.',
      '두 문서의 같은 문단 앞에 <!-- relay:id -->를 붙이세요.',
    ],
    ['Results', '비교 결과'],
    ['Source Markdown', '원문'],
    ['Translation', '번역문'],
    ['Baseline JSON (optional)', '비교 기준 JSON (선택)'],
  ],
}[settings.name];
const names = {
  moved: ['Move', '이동'],
  review: ['Review', '검토'],
  new: ['New key', '새 키'],
  'source-changed': ['Source changed', '원문 수정'],
  ambiguous: ['Repeated text', '같은 문구가 여러 개'],
  'invalid-translation': ['Blank or mismatched variables', '빈 번역 또는 변수 불일치'],
  'source-key-reused': ['Old key still in use', '기존 키 사용 중'],
  'occupied-destination': ['Translation already present', '이미 번역이 있는 키'],
  untranslated: ['No translation', '기존 번역 없음'],
  clean: ['Unchanged', '변경 없음'],
  paired: ['Paired', 'ID 일치'],
  added: ['Added', '추가'],
  deleted: ['Removed from both', '양쪽에서 삭제'],
  missing: ['Translation missing', '번역 누락'],
  orphan: ['Source missing', '원문 누락'],
  'code-drift': ['Example mismatch', '코드 불일치'],
  'source-edited': ['Source edited', '원문 수정'],
  'translation-edited': ['Translation edited', '번역 수정'],
  'both-edited': ['Both edited', '양쪽 수정'],
};
const meaning = (code) => tr(...names[code]);
const fieldNames = ui.slice(3);
const inputs = [];
const pendingFiles = new Map(),
  errors = new Map();
let revision = 0,
  dirty = false;
function el(tag, text, cls) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
function addInputs() {
  const parent = $('#inputs');
  const container = plural ? el('div', undefined, 'options') : parent;
  if (plural) parent.append(container);
  fieldNames.forEach((_, i) => {
    const field = el('div', undefined, plural ? 'option' : 'field');
    const control = el(plural ? (i === 1 ? 'select' : 'input') : 'textarea');
    control.id = 'input' + i;
    const label = el('label');
    label.htmlFor = control.id;
    const top = el('div', undefined, plural ? '' : 'fieldtop');

    label.append(el('span'));
    top.append(label);
    if (plural && i === 1) {
      for (const type of ['cardinal', 'ordinal']) {
        const option = el('option', type);
        option.value = type;
        control.append(option);
      }
    }
    if (!plural) {
      const file = el('input');
      file.type = 'file';
      file.hidden = true;
      file.accept = ferry || i === 2 ? '.json' : '.md,.markdown,.txt';
      const open = el('button');
      open.onclick = () => file.click();
      file.onchange = async () => {
        const chosen = file.files[0];
        if (!chosen) return;
        file.value = '';
        const token = {};
        pendingFiles.set(i, token);
        errors.delete(i);
        refresh();
        try {
          if (chosen.size > 5 * 1024 * 1024) throw new Error('5 MiB');
          const buffer = await chosen.arrayBuffer();
          if (pendingFiles.get(i) !== token) return;
          control.value = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
          dirty = true;
        } catch {
          if (pendingFiles.get(i) !== token) return;
          errors.set(i, chosen.name);
        }
        pendingFiles.delete(i);
        refresh();
      };
      top.append(open, file);
    }
    control.spellcheck = false;
    control.oninput = () => {
      pendingFiles.delete(i);
      errors.delete(i);
      dirty = true;
      refresh();
    };
    field.append(top, control);
    container.append(field);
    inputs.push(control);
  });
}
function reset() {
  const values = plural ? ['en, ko, ar, pl', 'cardinal', ''] : settings.samples;
  inputs.forEach((input, i) => (input.value = values[i]));
  pendingFiles.clear();
  errors.clear();
  dirty = false;
  refresh();
}
function localize() {
  document.documentElement.lang = lang;
  for (const key of ['en', 'ko']) $('#' + key).setAttribute('aria-pressed', String(lang === key));

  $('#headline').textContent = tr(...ui[0]);
  $('#subtitle').textContent = tr(...ui[1]);
  $('#resulttitle').textContent = tr(...ui[2]);
  $('#reset span').textContent = tr('Load example', '예제 불러오기');
  $('#save span').textContent = plural
    ? tr('Save JSON', 'JSON 저장')
    : tr('Save report', '보고서 저장');
  $('#foot').textContent = tr(
    'Files stay local. Changes aren’t saved automatically.',
    '파일을 전송하거나 자동 저장하지 않습니다.',
  );
  fieldNames.forEach((name, i) => {
    const title = tr(...name);
    $('label[for="input' + i + '"] span').textContent = title;
    if (!plural) {
      const button = inputs[i].parentElement.querySelector('button');
      button.textContent = tr('Open', '열기');
      button.setAttribute('aria-label', button.textContent + ' · ' + title);
    }
  });
  if (plural) {
    inputs[1].options[0].textContent = tr('Cardinal', '기수');
    inputs[1].options[1].textContent = tr('Ordinal', '서수');
    inputs[2].placeholder = tr('Default sample', '비워 두면 기본값 사용');
  }
}
function download(name, value) {
  const link = el('a');
  link.download = name + '.json';
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function summary(pairs) {
  for (const [count, label] of pairs) {
    const stat = el('div', undefined, 'stat');
    stat.append(el('span', label), el('strong', count));
    $('#summary').append(stat);
  }
}
function table(headers, rows, render) {
  const scroll = el('div', undefined, 'scroll');
  scroll.tabIndex = 0;
  const table = el('table');
  const top = table.createTHead().insertRow();
  for (const name of headers) top.append(el('th', name));
  const body = table.createTBody();
  for (const row of rows.slice(0, 500)) {
    const tr = body.insertRow();
    render(row).forEach((value, i) => {
      const cell = tr.insertCell();
      cell.dataset.label = headers[i];
      cell.append(value);
    });
  }
  scroll.append(table);
  $('#output').append(scroll);
  if (rows.length > 500)
    $('#output').append(
      el(
        'p',
        tr(
          'First 500 rows. Download for all results.',
          '처음 500개만 표시합니다. 전체 결과는 보고서에 있습니다.',
        ),
      ),
    );
}
function details(title, object) {
  const box = el('details');
  box.append(el('summary', title), el('pre', JSON.stringify(object, null, 2)));
  $('#output').append(box);
}
function secondary(text, name, object) {
  const button = $('#secondary');
  button.hidden = false;
  button.textContent = text;
  button.onclick = () => download(name, object);
}
function showFerry(r) {
  const c = r.counts;
  summary([
    [c.kept, tr('Kept', '유지')],
    [c.moved, tr('Moved', '이동')],
    [c.review, tr('Review', '검토')],
    [c.retired, tr('Unused', '미사용')],
  ]);
  if (r.actions.length)
    table(
      [
        tr('Status', '상태'),
        tr('New key', '새 키'),
        tr('Old key or reason', '기존 키 또는 사유'),
        tr('Line', '줄 번호'),
      ],
      r.actions,
      (a) => [
        el('span', meaning(a.status), 'tag ' + (a.from ? 'good' : 'warn')),
        el('code', a.path),
        a.from
          ? el('code', a.from)
          : meaning(a.reason) + (a.candidates ? ' · ' + a.candidates.join(', ') : ''),
        String(a.line),
      ],
    );
  details(tr('Preview draft', '초안 미리보기'), r.draft);
  if (r.retired.length) details(tr('Unused translations', '미사용 번역'), r.retired);
  secondary(tr('Save draft', '초안 저장'), 'translation.draft', r.draft);
  $('#note').textContent = tr(
    'Review items are blank in the draft. The report includes unused translations.',
    '초안에는 검토할 항목을 비워 둡니다. 미사용 번역은 보고서에 남습니다.',
  );
}
function showPlural(r) {
  summary([
    [r.examined, tr('Inputs', '입력')],
    [r.observedPairs, tr('Pairs', '조합')],
    [r.cases.length, tr('Cases', '테스트')],
  ]);
  table([tr('Number', '숫자'), ...r.locales], r.cases, (row) => [
    el('code', row.text),
    ...row.categories.map((x) => el('span', x, 'tag ' + x)),
  ]);
  const unseen = Object.entries(r.unseen)
    .filter(([, v]) => v.length)
    .map(([k, v]) => k + ' · ' + v.join(', '));
  $('#note').textContent =
    tr(
      'Keep trailing zeros. Some languages distinguish 1 from 1.0.',
      '언어에 따라 1과 1.0의 복수형이 다릅니다.',
    ) +
    (unseen.length ? tr(' Missing categories · ', ' 표본에 없는 범주 · ') + unseen.join(' / ') : '');
}
function showRelay(r) {
  const all = r.sections.length;
  summary([
    [all, tr('Sections', '전체 문단')],
    [all - r.pending, r.mode === 'review' ? tr('Unchanged', '변경 없음') : tr('Paired', '구조 일치')],
    [r.pending, tr('Review', '검토')],
  ]);
  table(
    [
      tr('Section', '문단'),
      tr('Status', '상태'),
      tr('Source line', '원문 줄 번호'),
      tr('Translation line', '번역문 줄 번호'),
    ],
    r.sections,
    (row) => [
      el('code', row.id),
      el(
        'span',
        meaning(row.status),
        'tag ' +
          (['paired', 'clean'].includes(row.status)
            ? 'good'
            : row.status === 'code-drift'
              ? 'bad'
              : 'warn'),
      ),
      String(row.sourceLine ?? '—'),
      String(row.targetLine ?? '—'),
    ],
  );
  if (r.baseline) secondary(tr('Save baseline', '비교 기준 저장'), 'review', r.baseline);
  $('#note').textContent =
    (r.mode === 'structure' ? tr('Checked IDs and code only. ', 'ID와 코드만 비교했습니다. ') : '') +
    (r.baseline
      ? tr('Review both files before saving a baseline.', '두 문서를 검토한 뒤 비교 기준을 저장하세요.')
      : tr(
          'Match section IDs and code blocks before saving a baseline.',
          '문단 ID와 코드가 일치해야 비교 기준을 저장할 수 있습니다.',
        ));
}
async function refresh() {
  const version = ++revision;
  $('#save').disabled = true;
  $('#secondary').hidden = true;
  $('#report').hidden = true;
  $('#error').hidden = true;
  $('#output').replaceChildren();
  $('#summary').replaceChildren();
  try {
    if (errors.size)
      throw new Error(
        tr('Choose a UTF-8 file up to 5 MiB. ', '5 MiB 이하의 UTF-8 파일을 선택하세요. ') +
          [...errors.values()].join(', '),
      );
    if (pendingFiles.size) return;
    const [a, b, c] = inputs.map((x) => x.value);
    let result;
    if (ferry) {
      result = migrate(a, b, c);
      showFerry(result);
    } else if (plural) {
      result = generate(a.trim().split(/[,\s]+/), {
        type: b,
        numbers: c.trim() ? c.trim().split(/[,\s]+/) : defaultNumbers(),
      });
      showPlural(result);
    } else {
      const report = await inspect(a, b, c.trim() ? JSON.parse(c) : undefined);
      if (version !== revision) return;
      showRelay(report);
      result = { mode: report.mode, pending: report.pending, sections: report.sections };
    }
    $('#report').hidden = false;
    $('#save').disabled = false;
    $('#save').onclick = () => download(settings.name, result);
  } catch (error) {
    if (version !== revision) return;
    $('#error').hidden = false;
    $('#error').textContent = errorText(error);
  }
}
addInputs();
for (const key of ['en', 'ko'])
  $('#' + key).onclick = () => {
    lang = key;
    localize();
    refresh();
  };
$('#reset').onclick = () => {
  if (!dirty || confirm(tr('Replace edits with the sample?', '편집 내용을 예제로 바꿀까요?'))) reset();
};
localize();
reset();

function errorText(error) {
  if (error instanceof SyntaxError) return tr('Invalid baseline JSON.', '비교 기준 JSON 형식 오류');
  if (lang === 'en') return error.message;
  if (error instanceof RangeError && plural) return '언어 코드를 확인하세요.';
  return error.message
    .replace(/^old source: /, '이전 원문 · ')
    .replace(/^new source: /, '새 원문 · ')
    .replace(/^translation: /, '기존 번역 · ')
    .replace(/Invalid JSON(?: at column (\d+))?/, (_, col) =>
      col ? 'JSON 형식 오류 (' + col + '열)' : 'JSON 형식 오류',
    )
    .replace(/\(line (\d+)\)/, '($1줄)')
    .replace('Duplicate key ', '중복 키 ')
    .replace('expected string or object at ', '문자열 또는 객체만 허용 · ')
    .replace('Expected a JSON object at the root', '최상위 값은 객체여야 합니다.')
    .replace('Nesting exceeds 128 levels', '중첩 깊이 128단계 초과')
    .replace('Choose 2–8 distinct locales.', '언어 코드를 2~8개 입력하세요.')
    .replace('Duplicate locale.', '언어 코드가 중복됩니다.')
    .replace('Unsupported locale in this runtime.', '이 브라우저에서 지원하지 않는 언어 코드입니다.')
    .replace(
      'Use unsigned decimal strings with 1–9 integer and up to 4 fraction digits.',
      '0 이상, 정수부 9자리, 소수점 이하 4자리까지 입력하세요.',
    )
    .replace('Supply 1–5000 input numbers.', '숫자는 1~5,000개까지 입력하세요.')
    .replace(/^Source line (\d+): /, '원문 $1줄 · ')
    .replace(/^Translation line (\d+): /, '번역문 $1줄 · ')
    .replace('duplicate section ', '중복 문단 ID ')
    .replace('invalid section marker', '문단 ID 형식 오류')
    .replace('start with <!-- relay:intro -->', '첫 줄에 <!-- relay:intro -->를 추가하세요.')
    .replace('unclosed code fence', '코드 블록이 닫히지 않았습니다.')
    .replace('no marked sections', '문단 ID가 없습니다.')
    .replace('empty section ', '빈 문단 ')
    .replace('Invalid review file', '비교 기준 파일 형식 오류')
    .replace('Invalid review entry: ', '비교 기준 항목 오류 · ');
}
