import {
  detectInputType,
  ts10ToDate,
  ts13ToDate,
  dateToTs10,
  dateToTs13,
  dateToUTCString,
  dateToBeijingString,
  parseDateInput
} from './utils.js';
import chalk from 'chalk';

export function convert(inputs, format = 'all') {
  const results = [];
  for (const input of inputs) {
    const type = detectInputType(input);
    const d = parseDateInput(input);
    if (!d) {
      results.push({ input, error: '无法识别的时间格式' });
      continue;
    }
    const entry = { input, detectedType: type };
    if (format === 'all' || format === 'ts10') entry.ts10 = dateToTs10(d);
    if (format === 'all' || format === 'ts13') entry.ts13 = dateToTs13(d);
    if (format === 'all' || format === 'utc') entry.utc = dateToUTCString(d);
    if (format === 'all' || format === 'beijing') entry.beijing = dateToBeijingString(d);
    results.push(entry);
  }
  return results;
}

export function formatConvertResult(results) {
  const lines = [];
  for (const r of results) {
    if (r.error) {
      lines.push(chalk.red(`  ✗ ${r.input} → ${r.error}`));
      continue;
    }
    lines.push(chalk.white(`  ┌─ ${chalk.yellow(r.input)}`) + chalk.gray(` (检测为 ${r.detectedType})`));
    if (r.ts10 !== undefined) lines.push(chalk.white(`  │ 10位时间戳: `) + chalk.green(r.ts10));
    if (r.ts13 !== undefined) lines.push(chalk.white(`  │ 13位时间戳: `) + chalk.green(r.ts13));
    if (r.utc !== undefined) lines.push(chalk.white(`  │ UTC时间:   `) + chalk.cyan(r.utc));
    if (r.beijing !== undefined) lines.push(chalk.white(`  │ 北京时间:  `) + chalk.magenta(r.beijing));
    lines.push(chalk.white(`  └─`));
  }
  return lines.join('\n');
}
