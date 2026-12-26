/**
 * @fileoverview Local Co-op Relay Server service for Atlas Rogues
 * Spawns and manages the bundled AtlasRoguesServer.exe in --relay mode so host
 * players can host co-op sessions without port forwarding.
 *
 * Binary location:
 *   Dev:      <repo>/assets/rogues-server/AtlasRoguesServer.exe
 *   Packaged: <resourcesPath>/assets/rogues-server/AtlasRoguesServer.exe
 *
 * @author Evos Launcher Team
 */

import { ChildProcess, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { app, BrowserWindow } from 'electron';
import log from 'electron-log';

export interface RoguesRelayOptions {
  server?: string;
  username: string;
  password: string;
  runAs?: string;
}

export interface RoguesRelayStatus {
  running: boolean;
  available: boolean;
  binaryPath: string;
  pid?: number;
  serverHost?: string;
  error?: string;
}

let relayProcess: ChildProcess | null = null;
let activeServerHost: string | undefined;

/**
 * Resolves the AtlasRoguesServer executable path across dev and packaged builds.
 */
export function resolveRoguesRelayBinaryPath(): string {
  const isLinux = process.platform === 'linux';
  const fileNames = isLinux
    ? ['AtlasRoguesServer', 'AtlasRoguesServer.exe']
    : ['AtlasRoguesServer.exe'];

  const assetRoots = app.isPackaged
    ? [path.join(process.resourcesPath, 'assets', 'rogues-server')]
    : [
        path.join(app.getAppPath(), 'assets', 'rogues-server'),
        path.join(__dirname, '../../../assets/rogues-server'),
        path.join(__dirname, '../../assets/rogues-server'),
      ];

  for (let i = 0; i < assetRoots.length; i += 1) {
    const root = assetRoots[i];
    for (let j = 0; j < fileNames.length; j += 1) {
      const candidate = path.join(root, fileNames[j]);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }

  return path.join(assetRoots[0], 'AtlasRoguesServer.exe');
}

function broadcastRelayStatus(status: RoguesRelayStatus): void {
  const allWindows = BrowserWindow.getAllWindows();
  allWindows.forEach((win) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('rogues-relay-status', status);
    }
  });
}

/**
 * Returns the current status of the Atlas Rogues Co-op Relay Server.
 */
export function getRoguesRelayStatus(error?: string): RoguesRelayStatus {
  const binaryPath = resolveRoguesRelayBinaryPath();
  const available = fs.existsSync(binaryPath);
  const running = Boolean(relayProcess && !relayProcess.killed);
  return {
    running,
    available,
    binaryPath,
    pid: running ? relayProcess?.pid : undefined,
    serverHost: running ? activeServerHost : undefined,
    error,
  };
}

/**
 * Extracts just the hostname from a server string like "rouges.evos.live:6051".
 */
function extractServerHost(rawServer?: string): string {
  const trimmed = (rawServer || '').trim();
  if (!trimmed) return 'rouges.evos.live';
  const [host] = trimmed.split(':');
  return (host || '').trim() || 'rouges.evos.live';
}

/**
 * Starts the local AtlasRoguesServer.exe relay process.
 */
export function startRoguesRelay(
  options: RoguesRelayOptions,
): RoguesRelayStatus {
  const binaryPath = resolveRoguesRelayBinaryPath();
  if (!fs.existsSync(binaryPath)) {
    const missingStatus: RoguesRelayStatus = {
      running: false,
      available: false,
      binaryPath,
      error: `AtlasRoguesServer.exe not found at ${binaryPath}`,
    };
    broadcastRelayStatus(missingStatus);
    return missingStatus;
  }

  if (relayProcess && !relayProcess.killed) {
    return getRoguesRelayStatus();
  }

  const username = (options.username || '').trim();
  const password = options.password || '';
  if (!username || !password) {
    return {
      running: false,
      available: true,
      binaryPath,
      error:
        'Atlas Rogues username and password are required to start the relay server.',
    };
  }

  const serverHost = extractServerHost(options.server);
  const args = [
    '--relay',
    '--server',
    serverHost,
    '--user',
    username,
    '--password',
    password,
  ];

  const isLinux = process.platform === 'linux';
  const isExeOnLinux = isLinux && /\.exe$/i.test(binaryPath);
  let spawnCommand = binaryPath;
  let spawnArgs = args;

  if (isExeOnLinux) {
    const runner = (options.runAs || '').trim() || 'wine';
    spawnCommand = runner;
    spawnArgs = [
      runner === 'wine' ? path.basename(binaryPath) : binaryPath,
      ...args,
    ];
  }

  const sanitizedArgs = spawnArgs.map((arg, index) =>
    index > 0 && spawnArgs[index - 1] === '--password' ? '***' : arg,
  );
  log.info('Starting Atlas Rogues relay server:', spawnCommand, sanitizedArgs);

  try {
    const child = spawn(spawnCommand, spawnArgs, {
      cwd: path.dirname(binaryPath),
      windowsHide: true,
    });

    relayProcess = child;
    activeServerHost = serverHost;

    child.stdout?.on('data', (data) => {
      log.info(`[Rogues Relay STDOUT] ${data.toString().trim()}`);
    });

    child.stderr?.on('data', (data) => {
      log.error(`[Rogues Relay STDERR] ${data.toString().trim()}`);
    });

    child.on('close', (code) => {
      log.info(`Atlas Rogues relay server exited with code ${code}`);
      if (relayProcess === child) {
        relayProcess = null;
        activeServerHost = undefined;
      }
      broadcastRelayStatus(
        getRoguesRelayStatus(
          code && code !== 0
            ? `Relay server exited with code ${code}`
            : undefined,
        ),
      );
    });

    child.on('error', (err) => {
      log.error('Atlas Rogues relay server error:', err);
      if (relayProcess === child) {
        relayProcess = null;
        activeServerHost = undefined;
      }
      broadcastRelayStatus(getRoguesRelayStatus(err.message));
    });

    const runningStatus = getRoguesRelayStatus();
    broadcastRelayStatus(runningStatus);
    return runningStatus;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log.error('Failed to spawn Atlas Rogues relay server:', err);
    relayProcess = null;
    activeServerHost = undefined;
    const errorStatus = getRoguesRelayStatus(message);
    broadcastRelayStatus(errorStatus);
    return errorStatus;
  }
}

/**
 * Stops the running Atlas Rogues relay server process, if any.
 */
export function stopRoguesRelay(): RoguesRelayStatus {
  if (relayProcess) {
    try {
      relayProcess.kill();
    } catch (err) {
      log.error('Failed to stop Atlas Rogues relay server:', err);
    }
    relayProcess = null;
    activeServerHost = undefined;
  }

  const status = getRoguesRelayStatus();
  broadcastRelayStatus(status);
  return status;
}
