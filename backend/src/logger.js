'use strict';

// Minimal structured (JSON) logger writing to stdout/stderr, suitable for `kubectl logs`.
function write(level, message, meta = {}) {
  const entry = { time: new Date().toISOString(), level, message, ...meta };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    process.stderr.write(line + '\n');
  } else if (process.env.NODE_ENV !== 'test') {
    process.stdout.write(line + '\n');
  }
}

module.exports = {
  info: (msg, meta) => write('info', msg, meta),
  warn: (msg, meta) => write('warn', msg, meta),
  error: (msg, meta) => write('error', msg, meta),
};
