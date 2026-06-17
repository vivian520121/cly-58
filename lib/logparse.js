import { extractTimestamps, formatTimestamps, highlightTime, dateToBeijingString } from './utils.js';
import chalk from 'chalk';
import fs from 'fs';
import readline from 'readline';

export async function logparse(filePath, format = 'beijing', noColor = false) {
  let content;
  if (filePath) {
    content = await fs.promises.readFile(filePath, 'utf8');
  } else {
    content = await readFromStdin();
  }

  const lines = content.split('\n');
  const total = lines.length;
  const results = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const timestamps = extractTimestamps(line);
    if (timestamps.length === 0) continue;
    const formatted = formatTimestamps(timestamps, format);
    const output = noColor ? line : highlightTime(line, timestamps);
    results.push({ line: output, timestamps: formatted, lineNum: i + 1 });
    if (i % 100 === 0 && total > 500) {
      const pct = Math.round((i / total) * 100);
      process.stderr.write(`\r${chalk.gray('解析进度:')} ${pct}% (${i}/${total})`);
    }
  }

  if (total > 500) process.stderr.write('\r' + ' '.repeat(60) + '\r');
  return results;
}

export function formatLogparseResult(results, verbose = false) {
  const lines = [];
  lines.push(chalk.bold.cyan(`\n  📋 解析结果: 共 ${results.length} 行包含时间字段\n`));

  for (const r of results) {
    if (verbose) {
      lines.push(chalk.gray(`  [行${r.lineNum}] `) + r.line);
      for (const ts of r.timestamps) {
        lines.push(chalk.white(`         → `) + chalk.green(ts.formatted));
      }
    } else {
      lines.push(r.line);
    }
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
