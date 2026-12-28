
import os from 'node:os';
import process from 'node:process';
import path from 'node:path';
import fs from 'node:fs/promises';
import { parseArgs } from 'node:util';

let values;

try {
  ({ values } = parseArgs({
    options: {
      json: {
        type: 'boolean',
        short: 'j'
      },
      save: {
        type: 'boolean',
        short: 's'
      },
      help: {
        type: 'boolean',
        short: 'h'
      }
    },
    strict: true
  }));
} catch (error) {
  console.error(`Error: ${error.message}`);
  console.error('Run "node sysinfo.js --help" for usage.');
  process.exitCode = 1;
}

if (values?.help) {
  console.log('Usage: node sysinfo.js [--json] [--save] [--help]');
} else if (values) {

  const cpu = os.cpus()[0];
  const system = {
    os: os.type(),
    release: os.release(),
    platform: os.platform(),
    architecture: os.arch(),
    cpu: cpu.model,
    availableParallelism: os.availableParallelism(),
    freeMemoryMB: Math.round(os.freemem() / 1024 ** 2),
    totalMemoryMB: Math.round(os.totalmem() / 1024 ** 2),
    uptimeHours: Number((os.uptime() / 3600).toFixed(1))
  };

  const memory = process.memoryUsage();

  const proc = {
    nodeVersion: process.version,
    v8Version: process.versions.v8,
    pid: process.pid,
    heapUsedMB: Math.round(memory.heapUsed / 1024 ** 2),
    rssMB: Math.round(memory.rss / 1024 ** 2)
  };

  const createdAt = new Date().toISOString();

  const data = {
    system,
    process: proc,
    createdAt
  };

  if (values.json) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    console.log('=== System ===');
    console.log(
      `OS: ${system.os} ${system.release} (${system.platform}, ${system.architecture})`
    );
    console.log(
      `CPU: ${system.cpu} x ${system.availableParallelism}`
    );
    console.log(
      `Memory: ${system.freeMemoryMB} MB free of ${system.totalMemoryMB} MB`
    );
    console.log(`Uptime: ${system.uptimeHours} h`);

    console.log('=== Process ===');
    console.log(
      `Node: ${proc.nodeVersion} (V8 ${proc.v8Version})`
    );
    console.log(`PID: ${proc.pid}`);
    console.log(
      `Memory: heap ${proc.heapUsedMB} MB, rss ${proc.rssMB} MB`
    );
  }

  if (values.save) {
    try {
      const reportsDir = path.join(import.meta.dirname, 'reports');        
      await fs.mkdir(reportsDir, { recursive: true });
      const timestamp = Date.now();
      const filename = `report-${timestamp}.json`;
      const filePath = path.join(reportsDir, filename);

      await fs.writeFile(
        filePath,
        JSON.stringify(data, null, 2),
        'utf8'
      );

      const relativePath = path.relative(process.cwd(), filePath);
      console.log(`Saved: ${relativePath}`);

    } catch (error) {
      console.error(`Error saving report: ${error.message}`);
      process.exitCode = 1;
    }
  }
}


