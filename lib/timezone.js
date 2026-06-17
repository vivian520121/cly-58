import { extractTimestamps, dateToTzString } from './utils.js';
import chalk from 'chalk';
import fs from 'fs';

const TIMEZONE_MAP = {
  'beijing': { name: '北京', offset: 480 },
  'shanghai': { name: '上海', offset: 480 },
  'hongkong': { name: '香港', offset: 480 },
  'taipei': { name: '台北', offset: 480 },
  'tokyo': { name: '东京', offset: 540 },
  'seoul': { name: '首尔', offset: 540 },
  'singapore': { name: '新加坡', offset: 480 },
  'bangkok': { name: '曼谷', offset: 420 },
  'dubai': { name: '迪拜', offset: 240 },
  'moscow': { name: '莫斯科', offset: 180 },
  'london': { name: '伦敦', offset: 0 },
  'paris': { name: '巴黎', offset: 60 },
  'berlin': { name: '柏林', offset: 60 },
  'newyork': { name: '纽约', offset: -300 },
  'chicago': { name: '芝加哥', offset: -360 },
  'denver': { name: '丹佛', offset: -420 },
  'losangeles': { name: '洛杉矶', offset: -480 },
  'sydney': { name: '悉尼', offset: 660 },
  'auckland': { name: '奥克兰', offset: 780 },
  'mumbai': { name: '孟买', offset: 330 },
  'jakarta': { name: '雅加达', offset: 420 },
  'cairo': { name: '开罗', offset: 120 },
  'saopaulo': { name: '圣保罗', offset: -180 },
};

export function getTimezoneList() {
  return Object.entries(TIMEZONE_MAP).map(([key, val]) => ({
    key,
    name: val.name,
    offset: val.offset,
    offsetStr: formatOffset(val.offset)
  }));
}

function formatOffset(minutes) {
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  const h = String(Math.floor(abs / 60)).padStart(2, '0');
  const m = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${h}:${m}`;
}

export function resolveTimezone(tzInput) {
  const lower = tzInput.toLowerCase().replace(/[\s_-]/g, '');
  if (TIMEZONE_MAP[lower]) return TIMEZONE_MAP[lower];
  if (/^utc[+-]\d{1,2}(:?\d{2})?$/.test(lower)) {
    const match = lower.match(/^utc([+-])(\d{1,2}):?(\d{2})?$/);
    if (match) {
      const sign = match[1] === '+' ? 1 : -1;
      const h = parseInt(match[2], 10);
      const m = match[3] ? parseInt(match[3], 10) : 0;
      return { name: `UTC${match[1]}${h}:${String(m).padStart(2, '0')}`, offset: sign * (h * 60 + m) };
    }
  }
  return null;
}

export async function timezone(filePath, targetTz, { noColor = false } = {}) {
  const tz = resolveTimezone(targetTz);
  if (!tz) throw new Error(`不支持的时区: ${targetTz}，使用 logtime timezone --list 查看支持列表`);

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
    if (timestamps.length === 0) {
      results.push({ line, lineNum: i + 1, converted: false });
      continue;
    }
    let converted = line;
    let offset = 0;
    for (const ts of timestamps) {
      const original = ts.match;
      const replacement = dateToTzString(ts.date, tz.offset);
      converted = converted.slice(0, ts.index + offset) + replacement + converted.slice(ts.index + offset + original.length);
      offset += replacement.length - original.length;
    }
    results.push({
      line: noColor ? converted : chalk.green(converted),
      lineNum: i + 1,
      converted: true,
      tzName: tz.name,
      tzOffset: tz.offset
    });
    if (i % 100 === 0 && total > 500) {
      const pct = Math.round((i / total) * 100);
      process.stderr.write(`\r${chalk.gray('转换进度:')} ${pct}% (${i}/${total})`);
    }
  }

  if (total > 500) process.stderr.write('\r' + ' '.repeat(60) + '\r');
  return { results, tz, total };
}

export function formatTimezoneResult(result) {
  const lines = [];
  lines.push(chalk.bold.cyan(`\n  🌍 时区转换: → ${result.tz.name} (${formatOffset(result.tz.offset)})`));
  const converted = result.results.filter(r => r.converted).length;
  lines.push(chalk.white(`  总行数: ${result.total}  转换行: ${chalk.green(converted)}`));
  lines.push('');

  for (const r of result.results) {
    lines.push(r.line);
  }
  return lines.join('\n');
}

export function formatTimezoneList() {
  const list = getTimezoneList();
  const lines = [];
  lines.push(chalk.bold.cyan('\n  🌍 支持的时区列表:\n'));
  lines.push(chalk.white('  城市标识            名称      偏移量'));
  lines.push(chalk.gray('  ─────────────────────────────────────'));
  for (const tz of list) {
    lines.push(`  ${chalk.yellow(tz.key.padEnd(20))} ${tz.name.padEnd(8)} ${chalk.green(tz.offsetStr)}`);
  }
  lines.push('');
  lines.push(chalk.gray('  也支持 UTC 偏移格式，如: UTC+08:00, UTC-05:00'));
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
