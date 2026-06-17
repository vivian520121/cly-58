import { extractTimestamps, parseDateInput, highlightTime } from './utils.js';
import chalk from 'chalk';
import fs from 'fs';

export async function range(filePath, startStr, endStr, { outputPath, noColor = false } = {}) {
  const start = parseDateInput(startStr);
  const end = parseDateInput(endStr);

  if (!start) throw new Error(`无法解析起始时间: ${startStr}`);
  if (!end) throw new Error(`无法解析结束时间: ${endStr}`);
  if (start >= end) throw new Error('起始时间必须早于结束时间');

  let content;
  if (filePath) {
    content = await fs.promises.readFile(filePath, 'utf8');
  } else {
    content = await readFromStdin();
  }

  const lines = content.split('\n');
  const total = lines.length;
  const matched = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const timestamps = extractTimestamps(line);
    if (timestamps.length === 0) continue;
    const firstTs = timestamps[0].date;
    if (firstTs >= start && firstTs <= end) {
      const output = noColor ? line : highlightTime(line, timestamps);
      matched.push({ line: output, lineNum: i + 1, time: firstTs });
    }
    if (i % 200 === 0 && total > 1000) {
      const pct = Math.round((i / total) * 100);
      process.stderr.write(`\r${chalk.gray('筛选进度:')} ${pct}% (${i}/${total})`);
    }
  }

  if (total > 1000) process.stderr.write('\r' + ' '.repeat(60) + '\r');

  if (outputPath) {
    const rawLines = matched.map(m => lines[m.lineNum - 1]);
    await fs.promises.writeFile(outputPath, rawLines.join('\n'), 'utf8');
  }

  return { matched, total, startStr, endStr, outputPath };
}

export function formatRangeResult(result) {
  const lines = [];
  lines.push(chalk.bold.cyan(`\n  🔍 时间范围筛选: ${result.startStr} ~ ${result.endStr}`));
  lines.push(chalk.white(`  总行数: ${result.total}  匹配行: ${chalk.green(result.matched.length)}`));
  if (result.outputPath) {
    lines.push(chalk.green(`  已导出至: ${result.outputPath}`));
  }
  lines.push('');

  for (const m of result.matched) {
    lines.push(m.line);
  }
  return lines.join('\n');
}

function readFromStdin() {
  return new Promise((resolve, reject) => {
    const chunks = [];
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => chunks.push(chunk));
    process.stdin.on('end', () => resolve(chunks.join('')));
    process.stdin.on('error', reject);
    setTimeout(() => {
      if (chunks.length === 0) {
        reject(new Error('未检测到标准输入，请指定日志文件路径'));
      }
    }, 2000);
  });
}
