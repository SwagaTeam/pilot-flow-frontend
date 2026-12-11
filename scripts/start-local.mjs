import { spawn } from 'node:child_process';
const server = spawn(
  process.execPath,
  ['node_modules/@angular/cli/bin/ng.js', 'serve', '--host', '127.0.0.1'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      PILOTFLOW_API_TARGET: 'http://localhost:5037',
      PILOTFLOW_AUTH_TARGET: 'http://localhost:18080',
    },
  },
);
server.on('exit', (code) => process.exit(code ?? 1));
