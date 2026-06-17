import chalk from 'chalk';

const TS_10_PATTERN = /(?<!\d)\d{10}(?!\d)/g;
const TS_13_PATTERN = /(?<!\d)\d{13}(?!\d)/g;
const ISO_PATTERN = /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g;
const LOG_TIME_PATTERN = /\d{4}[-/]\d{2}[-/]\d{2}[\sT]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g;

export function detectInputType(input) {
  const trimmed = input.trim();
  if (/^\d{10}$/.test(trimmed)) return 'ts10';
  if (/^\d{13}$/.test(trimmed)) return 'ts13';
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(trimmed)) {
    if (trimmed.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(trimmed)) return 'utc';
    return 'local';
  }
  return 'unknown';
}

export function ts10ToDate(ts) {
  return new Date(Number(ts) * 1000);
}

export function ts13ToDate(ts) {
  return new Date(Number(ts));
}

export function dateToTs10(d) {
  return Math.floor(d.getTime() / 1000);
}

export function dateToTs13(d) {
  return d.getTime();
}

export function dateToUTCString(d) {
  return d.toISOString();
}

export function dateToBeijingString(d) {
  const offset = 8 * 60;
  const utc = d.getTime() + offset * 60000;
  const local = new Date(utc);
  const y = local.getUTCFullYear();
  const mo = String(local.getUTCMonth() + 1).padStart(2, '0');
  const day = String(local.getUTCDate()).padStart(2, '0');
  const h = String(local.getUTCHours()).padStart(2, '0');
  const mi = String(local.getUTCMinutes()).padStart(2, '0');
  const s = String(local.getUTCSeconds()).padStart(2, '0');
  const ms = String(local.getUTCMilliseconds()).padStart(3, '0');
  return `${y}-${mo}-${day} ${h}:${mi}:${s}.${ms} CST`;
}

export function dateToTzString(d, offsetMinutes) {
  const utc = d.getTime() + offsetMinutes * 60000;
  const local = new Date(utc);
  const y = local.getUTCFullYear();
  const mo = String(local.getUTCMonth() + 1).padStart(2, '0');
  const day = String(local.getUTCDate()).padStart(2, '0');
  const h = String(local.getUTCHours()).padStart(2, '0');
  const mi = String(local.getUTCMinutes()).padStart(2, '0');
  const s = String(local.getUTCSeconds()).padStart(2, '0');
  const ms = String(local.getUTCMilliseconds()).padStart(3, '0');
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOff = Math.abs(offsetMinutes);
  const oh = String(Math.floor(absOff / 60)).padStart(2, '0');
  const om = String(absOff % 60).padStart(2, '0');
  return `${y}-${mo}-${day} ${h}:${mi}:${s}.${ms} UTC${sign}${oh}:${om}`;
}

export function parseDateInput(input) {
  const trimmed = input.trim();
  const type = detectInputType(trimmed);
  switch (type) {
    case 'ts10': return ts10ToDate(trimmed);
    case 'ts13': return ts13ToDate(trimmed);
    case 'utc': return new Date(trimmed);
    case 'local': return new Date(trimmed + '+08:00');
    default: return null;
  }
}

export function extractTimestamps(text) {
  const results = [];
  let m;
  const ts13Re = new RegExp(TS_13_PATTERN.source, 'g');
  while ((m = ts13Re.exec(text)) !== null) {
    results.push({ match: m[0], index: m.index, type: 'ts13', date: ts13ToDate(m[0]) });
  }
  const ts10Re = new RegExp(TS_10_PATTERN.source, 'g');
  while ((m = ts10Re.exec(text)) !== null) {
    const existing = results.find(r => m.index >= r.index && m.index < r.index + r.match.length);
    if (!existing) {
      results.push({ match: m[0], index: m.index, type: 'ts10', date: ts10ToDate(m[0]) });
    }
  }
  const isoRe = new RegExp(LOG_TIME_PATTERN.source, 'g');
  while ((m = isoRe.exec(text)) !== null) {
    const d = new Date(m[0].replace('/', '-').replace('/', '-'));
    if (!isNaN(d.getTime())) {
      results.push({ match: m[0], index: m.index, type: 'iso', date: d });
    }
  }
  results.sort((a, b) => a.index - b.index);
  return results;
}

export function highlightTime(text, timestamps) {
  if (!timestamps.length) return text;
  let result = '';
  let lastIdx = 0;
  for (const ts of timestamps) {
    result += text.slice(lastIdx, ts.index);
    result += chalk.cyan.bold(ts.match);
    lastIdx = ts.index + ts.match.length;
  }
  result += text.slice(lastIdx);
  return result;
}

export function formatTimestamps(timestamps, format) {
  return timestamps.map(ts => {
    const d = ts.date;
    let formatted;
    switch (format) {
      case 'ts10': formatted = String(dateToTs10(d)); break;
      case 'ts13': formatted = String(dateToTs13(d)); break;
      case 'utc': formatted = dateToUTCString(d); break;
      case 'beijing': formatted = dateToBeijingString(d); break;
      default: formatted = dateToBeijingString(d);
    }
    return { ...ts, formatted };
  });
}

export function progressBar(current, total, width = 30) {
  const ratio = total > 0 ? current / total : 0;
  const filled = Math.round(ratio * width);
  const empty = width - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  const percent = Math.round(ratio * 100);
  return chalk.green(`[${bar}]`) + ` ${percent}% (${current}/${total})`;
}

export function readStream(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.setEncoding('utf8');
    stream.on('data', chunk => chunks.push(chunk));
    stream.on('end', () => resolve(chunks.join('')));
    stream.on('error', reject);
  });
}

export async function readFileLines(filePath) {
  const fs = await import('fs');
  const content = await fs.promises.readFile(filePath, 'utf8');
  return content.split('\n');
}

export async function writeOutput(content, filePath) {
  const fs = await import('fs');
  if (filePath) {
    await fs.promises.writeFile(filePath, content, 'utf8');
  } else {
    process.stdout.write(content);
  }
}

export { TS_10_PATTERN, TS_13_PATTERN, ISO_PATTERN, LOG_TIME_PATTERN };
