import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const numericPorts = [];
const portFiles = [];

for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === '--from-file') {
    const filePath = args[index + 1];
    if (filePath) {
      portFiles.push(filePath);
      index++;
    }
    continue;
  }
  const port = Number(arg);
  if (Number.isInteger(port) && port >= 1 && port <= 65535) {
    numericPorts.push(port);
  }
}

function readPortsFromFile(filePath) {
  let raw;
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch {
    console.log(`[kill-port] 跳过端口文件: ${filePath}`);
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    const values = Array.isArray(parsed) ? parsed : Object.values(parsed);
    return values.filter(
      (value) => Number.isInteger(value) && value >= 1 && value <= 65535,
    );
  } catch {
    console.warn(`[kill-port] 端口文件解析失败: ${filePath}`);
    return [];
  }
}

const ports = [
  ...new Set([
    ...numericPorts,
    ...portFiles.flatMap((filePath) => readPortsFromFile(filePath)),
  ]),
];

if (ports.length === 0) {
  if (portFiles.length > 0) {
    console.log('[kill-port] 没有需要释放的端口');
    process.exit(0);
  }
  console.error(`[kill-port] 无效端口: ${process.argv[2] ?? '(空)'}`);
  process.exit(1);
}

const isWindows = process.platform === 'win32';

function safeExec(cmd) {
  try {
    return execSync(cmd, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return '';
  }
}

function getListeningPids(port) {
  if (isWindows) {
    // netstat -ano 输出示例: "  TCP    0.0.0.0:9090    0.0.0.0:0    LISTENING    1234"
    const out = safeExec(`netstat -ano | findstr :${port}`);
    if (!out) return [];
    const pids = out
      .split(/\r?\n/)
      .filter((line) => /LISTENING/i.test(line))
      .map((line) => line.trim().split(/\s+/).pop())
      .filter((pid) => pid && /^\d+$/.test(pid));
    return [...new Set(pids)];
  }

  // macOS / Linux
  const out = safeExec(`lsof -ti tcp:${port} -sTCP:LISTEN 2>/dev/null`);
  if (out) {
    return [...new Set(out.split(/\r?\n/).filter(Boolean))];
  }
  // fuser 回退（部分精简 Linux 镜像没有 lsof）
  const fuserOut = safeExec(`fuser ${port}/tcp 2>/dev/null`);
  if (fuserOut) {
    return [
      ...new Set(
        fuserOut
          .trim()
          .split(/\s+/)
          .filter((p) => /^\d+$/.test(p)),
      ),
    ];
  }
  return [];
}

function killPid(pid) {
  try {
    if (isWindows) {
      execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
    } else {
      process.kill(Number(pid), 'SIGKILL');
    }
    return true;
  } catch {
    return false;
  }
}

let failed = false;

for (const port of ports) {
  const pids = getListeningPids(port);
  if (pids.length === 0) {
    console.log(`[kill-port] 端口 ${port} 上没有进程`);
    continue;
  }

  let killed = 0;
  for (const pid of pids) {
    if (killPid(pid)) {
      console.log(`[kill-port] 已结束 PID ${pid}（端口 ${port}）`);
      killed++;
    } else {
      console.warn(`[kill-port] 结束 PID ${pid} 失败（端口 ${port}）`);
    }
  }

  if (killed === 0) {
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
