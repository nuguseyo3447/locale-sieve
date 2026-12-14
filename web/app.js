const labels = {
  en: {
    title: 'Compare translations',
    hint: 'Drop a JSON file into each panel or paste your text. Results update as you type.',
    example: 'Load example',
    export: 'Export JSON',
    load: 'Open file',
    source: 'Source',
    target: 'Translation',
    local: 'Files stay on your device',
    results: 'Results',
    syntax: 'Placeholders',
    auto: 'Auto',
    off: 'Off',
    footer: 'Select an issue to jump to its line. Paths use JSON Pointer.',
    swap: 'Swap source and translation',
    replace: 'Replace your edits with the example?',
    all: 'All issues',
    missing: 'Missing',
    extra: 'Extra',
    empty: 'Empty',
    placeholder: 'Placeholder',
    type: 'Type',
    passed: ' passed',
    clean: 'No issues found.',
    invalid: 'Fix the input above to compare files.',
    blank: 'Add both JSON objects to start.',
    edited: 'Edited',
    more: 'Show more',
    read: 'Could not open this UTF-8 file.',
    large: 'File exceeds 5 MiB. Try the CLI.',
    many: 'Drop one file at a time.',
    emptyData: 'No values to compare.',
    waiting: 'Reading file…',
  },
  ko: {
    title: '번역 파일 비교',
    hint: '각 칸에 JSON 파일을 끌어다 놓거나 내용을 붙여 넣으세요. 입력하면 바로 검사합니다.',
    example: '예제 불러오기',
    export: 'JSON 저장',
    load: '파일 열기',
    source: '원본',
    target: '번역본',
    local: '파일은 기기 안에서만 처리됩니다',
    results: '검사 결과',
    syntax: '변수 형식',
    auto: '자동',
    off: '끄기',
    footer: '문제를 누르면 해당 줄로 이동합니다. 경로는 JSON Pointer 형식입니다.',
    swap: '원본과 번역본 바꾸기',
    replace: '편집 중인 내용을 예제로 바꿀까요?',
    all: '전체',
    missing: '누락',
    extra: '추가',
    empty: '빈 값',
    placeholder: '변수 불일치',
    type: '자료형',
    passed: '개 통과',
    clean: '문제가 발견되지 않았습니다.',
    invalid: '위 입력 오류를 해결하면 다시 검사합니다.',
    blank: '두 칸 모두 JSON 객체를 입력하세요.',
    edited: '편집됨',
    more: '더 보기',
    read: 'UTF-8 파일을 읽을 수 없습니다.',
    large: '5 MiB를 초과합니다. CLI를 사용하세요.',
    many: '한 번에 한 파일만 넣어 주세요.',
    emptyData: '비교할 값이 없습니다.',
    waiting: '파일을 읽는 중입니다…',
  },
};
const $ = (selector) => document.querySelector(selector);
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}
let language = navigator.language.startsWith('ko') ? 'ko' : 'en';
const t = (key) => labels[language][key];
function explanation(issue) {
  if (language === 'en') return describeIssue(issue);
  switch (issue.code) {
    case 'missing':
      return '번역본에 키가 없습니다';
    case 'extra':
      return '원본에 없는 키입니다';
    case 'empty':
      return '번역이 비어 있습니다';
    case 'type':
      return '원본은 ' + issue.expected + ', 번역본은 ' + issue.actual + '입니다';
    case 'placeholder':
      return [
        issue.missing.length && '누락 ' + issue.missing.join(', '),
        issue.extra.length && '추가 ' + issue.extra.join(', '),
      ]
        .filter(Boolean)
        .join(' · ');
  }
}
function inputError(error) {
  const where = error.line
    ? (language === 'ko' ? error.line + '줄' : 'Line ' + error.line) + ' · '
    : '';
  if (language === 'en') return where + error.message;
  return (
    where +
    error.message
      .replace(
        /^Invalid JSON(?: at column (\d+))?/,
        (_, col) => (col ? col + '열 · ' : '') + 'JSON 형식 오류',
      )
      .replace(/^Duplicate key /, '중복 키 ')
      .replace(/^Expected a JSON object at the root/, '최상위 값은 JSON 객체여야 합니다')
      .replace(/^Nesting exceeds 128 levels/, '중첩 깊이가 128단계를 초과합니다')
  );
}

// Use text nodes even for invalid JSON. A plain textarea takes over for large edits.
function paint(panel) {
  const { area, backdrop, numbers } = panel;
  const text = area.value;
  const simple = text.length > 60000;
  panel.node.classList.toggle('plain', simple);
  numbers.hidden = simple;
  backdrop.replaceChildren();
  if (simple) return;
  const count = text.split('\n').length;
  numbers.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
  const fragment = document.createDocumentFragment();
  let last = 0;
  for (const match of text.matchAll(/"(?:[^"\\\n]|\\.)*"(\s*:)?/g)) {
    const end = match.index + match[0].length - (match[1]?.length ?? 0);
    const value = text.slice(match.index, end);
    fragment.append(text.slice(last, match.index), make('span', match[1] ? 'key' : 'string', value));
    last = end;
  }
  fragment.append(text.slice(last), '\n');
  backdrop.append(fragment);
  sync(panel);
}
function sync({ area, backdrop, numbers }) {
  backdrop.style.width = area.clientWidth + 'px';
  backdrop.style.height = area.clientHeight + 'px';
  backdrop.scrollTop = numbers.scrollTop = area.scrollTop;
  backdrop.scrollLeft = area.scrollLeft;
}
function jump(panel, line) {
  const { area } = panel;
  const lines = area.value.split('\n');
  const start = lines.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
  area.focus();
  area.setSelectionRange(start, start + lines[line - 1].length);
  area.scrollTop = (line - 1) * parseFloat(getComputedStyle(area).lineHeight) - area.clientHeight / 3;
  area.scrollLeft = 0;
  area.scrollIntoView({ block: 'nearest' });
  sync(panel);
}

function setPanel(panel, text, filename) {
  panel.request++;
  panel.problem = '';
  panel.file = filename;
  panel.area.value = text;
  panel.area.scrollTop = panel.area.scrollLeft = 0;
  paint(panel);
}

async function openFile(panel, files) {
  if (!files.length) return;
  const file = files[0];
  const request = ++panel.request;
  filter = 'all';
  panel.problem = files.length > 1 ? 'many' : file.size > 5 * 1024 * 1024 ? 'large' : 'waiting';
  refresh();
  if (panel.problem !== 'waiting') return;
  try {
    const bytes = await file.arrayBuffer();
    if (panel.request !== request) return;
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    setPanel(panel, text, file.name);
  } catch {
    if (panel.request !== request) return;
    panel.problem = 'read';
  }
  refresh();
}

function createPanel(id) {
  const node = $('#panel').content.firstElementChild.cloneNode(true);
  $('.editors').append(node);
  const area = node.querySelector('textarea');
  area.id = id;
  node.querySelector('.error').id = id + '-error';
  area.setAttribute('aria-describedby', id + '-error');
  const label = node.querySelector('label');
  label.htmlFor = id;
  label.dataset.text = id;
  const panel = {
    node,
    area,
    request: 0,
    backdrop: node.querySelector('.paint'),
    numbers: node.querySelector('.numbers'),
  };
  const input = node.querySelector('input');
  node.querySelector('.load').onclick = () => input.click();
  input.onchange = () => {
    openFile(panel, Array.from(input.files));
    input.value = '';
  };
  node.ondragover = (event) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    node.classList.add('drag');
  };
  node.ondragleave = () => node.classList.remove('drag');
  node.ondrop = (event) => {
    node.classList.remove('drag');
    if (event.dataTransfer.files.length) {
      event.preventDefault();
      openFile(panel, event.dataTransfer.files);
    }
  };
  area.onscroll = () => sync(panel);
  area.oninput = () => {
    panel.request++;
    panel.problem = '';
    panel.file = '';
    paint(panel);
    refresh();
  };
  return panel;
}
const panels = [createPanel('source'), createPanel('target')];
let report;
let filter = 'all';
let limit = 100;
function renderRows() {
  const rows = $('#rows');
  rows.replaceChildren();
  const issues = report.issues.filter((issue) => filter === 'all' || issue.code === filter);
  for (const issue of issues.slice(0, limit)) {
    const row = make('button', 'row');
    const panel = issue.targetLine === null ? panels[0] : panels[1];
    const line = issue.targetLine ?? issue.sourceLine;
    const location = make('span', 'location', t(panel.area.id) + ':' + line);
    location.append(icon('jump'));
    row.append(
      make('span', 'badge ' + issue.code, t(issue.code)),
      make('code', '', issue.path),
      make('span', 'detail', explanation(issue)),
      location,
    );
    row.onclick = () => jump(panel, line);
    rows.append(row);
  }
  $('#more').hidden = issues.length <= limit;
  if (!issues.length)
    rows.append(
      make(
        'div',
        report.passed ? 'message clean' : 'message',
        t(report.passed ? 'clean' : 'emptyData'),
      ),
    );
}
function refresh() {
  let invalid = false;
  const parsed = panels.map((panel) => {
    const error = panel.node.querySelector('.error');
    panel.node.querySelector('.filename').textContent = panel.file || t('edited');
    error.textContent = panel.problem ? t(panel.problem) : '';
    let doc;
    if (!panel.problem && panel.area.value.trim()) {
      try {
        doc = parseCatalog(panel.area.value);
      } catch (e) {
        error.textContent = inputError(e);
      }
    }
    error.hidden = !error.textContent;
    if (!error.hidden) invalid = true;
    panel.area.setAttribute('aria-invalid', String(!error.hidden));
    return doc;
  });
  $('#reverse').disabled = panels.some((p) => p.problem);
  const status = $('#status');
  const filters = $('.filters');
  filters.replaceChildren();
  status.replaceChildren();
  limit = 100;
  report = null;
  $('#export').disabled = true;
  $('#more').hidden = true;
  if (!parsed.every(Boolean)) {
    $('#rows').replaceChildren(make('div', 'message', t(invalid ? 'invalid' : 'blank')));
    return;
  }
  const syntax = $('#syntax').value;
  report = { syntax, ...compareCatalogs(...parsed, { syntax }) };
  $('#export').disabled = false;
  status.append(icon('ok'), String(report.passed) + t('passed'));
  if (report.issues.length) {
    const counts = { all: report.issues.length };
    for (const { code } of report.issues) counts[code] = (counts[code] || 0) + 1;
    if (!counts[filter]) filter = 'all';
    for (const [code, count] of Object.entries(counts)) {
      const button = make('button', '', t(code));
      button.setAttribute('aria-pressed', String(filter === code));
      button.append(make('span', '', count));
      button.onclick = () => {
        filter = code;
        limit = 100;
        for (const item of filters.children) item.setAttribute('aria-pressed', String(item === button));
        renderRows();
      };
      filters.append(button);
    }
  } else filter = 'all';
  renderRows();
}
function localize(lang) {
  language = document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
  for (const panel of panels) {
    panel.node.querySelector('.load').setAttribute('aria-label', t('load') + ' · ' + t(panel.area.id));
  }
  for (const id of ['en', 'ko']) $('#' + id).setAttribute('aria-pressed', String(lang === id));
  $('#reverse').title = t('swap');
  $('#reverse').setAttribute('aria-label', t('swap'));
  $('#syntax').setAttribute('aria-label', t('syntax'));
  refresh();
}
function loadExamples() {
  panels.forEach((panel, i) => setPanel(panel, samples[i], i ? 'ko.json' : 'en.json'));
  $('#syntax').value = 'auto';
  filter = 'all';
}
$('#example').onclick = () => {
  if (panels.some((p, i) => p.area.value !== samples[i]) && !confirm(t('replace'))) return;
  loadExamples();
  refresh();
};
$('#reverse').onclick = () => {
  const copy = panels.map((p) => [p.area.value, p.file]);
  panels.forEach((p, i) => setPanel(p, ...copy[1 - i]));
  filter = 'all';
  refresh();
};
$('#export').onclick = () => {
  if (!report) return;
  const blob = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' });
  const link = make('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'locale-sieve-report.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$('#en').onclick = () => localize('en');
$('#ko').onclick = () => localize('ko');
$('#more').onclick = () => {
  limit += 100;
  renderRows();
};
$('#syntax').onchange = refresh;
window.addEventListener('resize', () => panels.forEach(sync));
loadExamples();
localize(language);
