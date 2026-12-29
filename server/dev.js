// `npm start` — runs the Tender Hub API (port 4400) and `ng serve` (port 4200) together.
// Any extra args are passed to ng serve, e.g. `npm start -- --host 0.0.0.0`.
const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const procs = [];
function run(name, cmd, args) {
  const p = spawn(cmd, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  p.on('exit', (code) => {
    console.log(`[${name}] exited with code ${code}`);
    procs.forEach((q) => q !== p && !q.killed && q.kill());
    process.exit(code ?? 0);
  });
  procs.push(p);
}
run('api', process.execPath, [path.join(__dirname, 'server.js')]);
run('ng', 'npx', ['ng', 'serve', ...process.argv.slice(2)]);
process.on('SIGINT', () => procs.forEach((p) => p.kill()));
