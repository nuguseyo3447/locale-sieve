#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs, TextDecoder } from 'node:util';
import { parseCatalog, compareCatalogs, describeIssue, syntaxes, CatalogError } from '../src/core.js';

const usage = `Usage: locale-sieve [options] <source.json> <target.json> [...]

  --format text|json|github                 Output format (default: text)
  --syntax auto|double|single|dollar|off    Placeholder style (default: auto)
  -h, --help                                Print this help

Use - for one input from stdin. Use -- before filenames that start with a dash.
Exit codes: 0 clean, 1 differences found, 2 invalid input or arguments.`;

function load(file) {
  const bytes = readFileSync(file === '-' ? 0 : file);
  let input;
  try {
    input = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new CatalogError('Invalid UTF-8');
  }
  return parseCatalog(input);
}

function failure(file, error) {
  if (!(error instanceof CatalogError) && !error.code) throw error;
  return { file, line: error.line ?? null, message: error.message };
}

// Preserve one physical line per diagnostic, including for unusual filenames.
const visible = (value) => JSON.stringify(value).slice(1, -1);
const data = (value) => value.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
const property = (value) => data(value).replaceAll(':', '%3A').replaceAll(',', '%2C');

function print(report, format) {
  if (format === 'json') {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  function diagnostic(file, line, message) {
    if (format === 'github') {
      const where = file === '-' ? '' : ' file=' + property(file) + (line ? ',line=' + line : '');
      console.log('::error' + where + '::' + data(message));
    } else {
      console.log('  ' + visible(file) + (line ? ':' + line : '') + '  ' + message);
    }
  }
  for (const { file, passed, issues } of report.results) {
    console.log('• ' + visible(file) + ' — ' + passed + ' passed, ' + issues.length + ' issues');
    for (const issue of issues) {
      // A missing entry has no target line. Link to the source declaration.
      const missing = issue.targetLine === null;
      const prefix = missing ? 'in ' + visible(file) + ': ' : '';
      diagnostic(
        missing ? report.source : file,
        issue.targetLine ?? issue.sourceLine,
        '[' + issue.code + '] ' + prefix + visible(issue.path) + ' — ' + describeIssue(issue),
      );
    }
  }
  for (const error of report.errors) diagnostic(error.file, error.line, visible(error.message));
}

function main() {
  let args;
  try {
    args = parseArgs({
      options: {
        help: { type: 'boolean', short: 'h' },
        format: { type: 'string', default: 'text' },
        syntax: { type: 'string', default: 'auto' },
      },
      allowPositionals: true,
    });
  } catch (error) {
    console.error(visible(error.message) + '\n' + usage);
    return 2;
  }
  const { format, syntax, help } = args.values;
  if (help) {
    console.log(usage);
    return 0;
  }
  const [source, ...targets] = args.positionals;
  if (
    !targets.length ||
    !syntaxes.includes(syntax) ||
    !['text', 'json', 'github'].includes(format) ||
    args.positionals.filter((x) => x === '-').length > 1
  ) {
    console.error(usage);
    return 2;
  }
  const report = { source, syntax, results: [], errors: [] };
  let base;
  try {
    base = load(source);
  } catch (error) {
    report.errors.push(failure(source, error));
  }
  if (base) {
    for (const file of targets) {
      try {
        report.results.push({ file, ...compareCatalogs(base, load(file), { syntax }) });
      } catch (error) {
        report.errors.push(failure(file, error));
      }
    }
  }
  print(report, format);
  if (report.errors.length) return 2;
  return report.results.some((result) => result.issues.length) ? 1 : 0;
}

process.exitCode = main();
