import { extractTimestamps, dateToBeijingString } from './utils.js';
import chalk from 'chalk';
import fs from 'fs';

export async function stat(filePath, granularity = 'hour') {
  let content;
  if (filePath) {
    content = await fs.promises.readFile(filePath, 'utf8');
  } else {
    content = await readFromStdin();
  }

  const lines = content.split('\n');
  const total = lines.length;
  const buckets = new Map();
  let noTime = 0;
  let parsed = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const timestamps = extractTimestamps(line);
    if (timestamps.length === 0) {
      noTime++;
      continue;
    }
    parsed++;
    const d = timestamps[0].date;
    const key = getBucketKey(d, granularity);
    buckets.set(key, (buckets.get(key) || 0) + 1);

    if (i % 200 === 0 && total > 1000) {
      const pct = Math.round((i / total) * 100);
      process.stderr.write(`\r${chalk.gray('统计进度:')} ${pct}% (${i}/${total})`);
    }
  }

  if (total > 1000) process.stderr.write('\r' + ' '.repeat(60) + '\r');

  const sorted = [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  return { sorted, noTime, parsed, total, granularity };
}

function getBucketKey(d, granularity) {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');

  switch (granularity) {
    case 'minute': return `${y}-${mo}-${day} ${h}:${mi}`;
    case 'hour': return `${y}-${mo}-${day} ${h}:00`;
    case 'day': return `${y}-${mo}-${day}`;
    case 'month': return `${y}-${mo}`;
    default: return `${y}-${mo}-${day} ${h}:00`;
  }
}

export function formatStatResult(result) {
  const lines = [];
  lines.push(chalk.bold.cyan(`\n  📊 日志时段统计 (粒度: ${result.granularity})\n`));
  lines.push(chalk.white(`  总行数: ${result.total}  解析: ${chalk.green(result.parsed)}  无时间: ${chalk.gray(result.noTime)}`));
  lines.push('');

  if (result.sorted.length === 0) {
    lines.push(chalk.yellow('  未发现包含时间的日志行'));
    return lines.join('\n');
  }

  const maxCount = Math.max(...result.sorted.map(([, c]) => c));
  const barWidth = 40;

  lines.push(chalk.white('  时段                数量      分布'));
  lines.push(chalk.gray('  ──────────────────────────────────────────────'));

  for (const [key, count] of result.sorted) {
    const ratio = maxCount > 0 ? count / maxCount : 0;
    const filled = Math.round(ratio * barWidth);
    const empty = barWidth - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    lines.push(
      `  ${chalk.yellow(key.padEnd(20))} ${chalk.green(String(count).padStart(6))}  ${chalk.cyan(bar)}`
    );
  }

  lines.push('');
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
