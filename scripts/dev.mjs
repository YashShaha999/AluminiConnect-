import { execFileSync, spawn } from 'node:child_process';

const processes = [];

function launch(name, command, args) {
  const isWin = process.platform === 'win32';
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: isWin,
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  processes.push(child);
  return child;
}

console.log('Starting AluminiConnect Full Stack (Python AI/ML + Express/MongoDB + React Vite)...');
launch('AI-ML', 'python', ['-m', 'uvicorn', 'main:app', '--app-dir', 'ai-service', '--host', '127.0.0.1', '--port', '8001', '--reload']);
launch('API', 'npm', ['--prefix', 'backend', 'run', 'dev']);
launch('WEB', 'npm', ['--prefix', 'frontend', 'run', 'dev']);

function shutdown() {
  const isWin = process.platform === 'win32';
  for (const child of processes) {
    if (!child.pid) continue;
    try {
      if (isWin) {
        execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }
    } catch {
      // ignore if process already exited
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
