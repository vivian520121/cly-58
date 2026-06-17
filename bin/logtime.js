#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { convert, formatConvertResult } from '../lib/convert.js';
import { logparse, formatLogparseResult } from '../lib/logparse.js';
import { range, formatRangeResult } from '../lib/range.js';
import { timezone, formatTimezoneResult, formatTimezoneList } from '../lib/timezone.js';
import { stat, formatStatResult } from '../lib/stat.js';

process.on('uncaughtException', (err) => {
  process.stderr.write('\n' + chalk.red.bold('  ✗ 异常: ') + chalk.red(err.message) + '\n\n');
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  const msg = err instanceof Error ? err.message : String(err);
  process.stderr.write('\n' + chalk.red.bold('  ✗ 未处理异常: ') + chalk.red(msg) + '\n\n');
  process.exit(1);
});

const program = new Command();

program
  .name('logtime')
  .description('日志时间处理命令行工具 - 时间戳转换、日志解析、时段筛选、时区切换、统计报表')
  .version('1.0.0')
  .addHelpText('after', `
${chalk.cyan('示例:')}
  ${chalk.yellow('$ logtime convert 1718640000 1718640000000 "2024-06-17 16:00:00"')}
  ${chalk.yellow('$ logtime convert 1718640000 --format ts13')}
  ${chalk.yellow('$ cat app.log | logtime logparse --format beijing -v')}
  ${chalk.yellow('$ logtime logparse app.log --format utc')}
  ${chalk.yellow('$ logtime range app.log --start 1718640000 --end 1718726400')}
  ${chalk.yellow('$ logtime range app.log -s "2024-06-17 00:00:00" -e "2024-06-18 00:00:00" -o filtered.log')}
  ${chalk.yellow('$ logtime timezone app.log --tz tokyo')}
  ${chalk.yellow('$ cat app.log | logtime timezone --tz newyork')}
  ${chalk.yellow('$ logtime timezone --list')}
  ${chalk.yellow('$ logtime stat app.log --granularity hour')}
  ${chalk.yellow('$ cat app.log | logtime stat -g day')}

${chalk.gray('管道支持: 可通过 stdin/stdout 与 grep/awk/sed 等工具链式调用')}
  ${chalk.yellow('$ grep ERROR app.log | logtime logparse | logtime stat -g hour')}
`);

program
  .command('convert')
  .description('批量转换时间戳/UTC时间/北京时间')
  .argument('<times...>', '时间值 (10位/13位时间戳、UTC时间、北京时间)')
  .option('-f, --format <type>', '输出格式: all|ts10|ts13|utc|beijing', 'all')
  .action((times, opts) => {
    const results = convert(times, opts.format);
    console.log(formatConvertResult(results));
  });

program
  .command('logparse')
  .description('解析日志文件，提取时间字段并格式化')
  .argument('[file]', '日志文件路径 (不指定则从stdin读取)')
  .option('-f, --format <type>', '格式化类型: ts10|ts13|utc|beijing', 'beijing')
  .option('-v, --verbose', '显示详细转换信息')
  .option('--no-color', '禁用彩色输出')
  .action(async (file, opts) => {
    const results = await logparse(file, opts.format, opts.noColor);
    console.log(formatLogparseResult(results, opts.verbose));
  });

program
  .command('range')
  .description('按起止时间筛选日志行')
  .argument('[file]', '日志文件路径 (不指定则从stdin读取)')
  .requiredOption('-s, --start <time>', '起始时间 (时间戳/UTC/北京时间)')
  .requiredOption('-e, --end <time>', '结束时间 (时间戳/UTC/北京时间)')
  .option('-o, --output <path>', '导出文件路径')
  .option('--no-color', '禁用彩色输出')
  .action(async (file, opts) => {
    const result = await range(file, opts.start, opts.end, {
      outputPath: opts.output,
      noColor: opts.noColor
    });
    console.log(formatRangeResult(result));
  });

program
  .command('timezone')
  .description('批量切换日志时区')
  .argument('[file]', '日志文件路径 (不指定则从stdin读取)')
  .option('-t, --tz <timezone>', '目标时区 (城市名或UTC偏移，如 tokyo, UTC+09:00)')
  .option('--list', '列出所有支持的时区')
  .option('--no-color', '禁用彩色输出')
  .action(async (file, opts) => {
    if (opts.list) {
      console.log(formatTimezoneList());
      return;
    }
    if (!opts.tz) {
      process.stderr.write(chalk.red('  ✗ 请指定目标时区 (--tz) 或使用 --list 查看支持列表\n'));
      process.exit(1);
    }
    const result = await timezone(file, opts.tz, { noColor: opts.noColor });
    console.log(formatTimezoneResult(result));
  });

program
  .command('stat')
  .description('统计日志各时段数据条数')
  .argument('[file]', '日志文件路径 (不指定则从stdin读取)')
  .option('-g, --granularity <level>', '统计粒度: minute|hour|day|month', 'hour')
  .action(async (file, opts) => {
    const result = await stat(file, opts.granularity);
    console.log(formatStatResult(result));
  });

program.parse();
