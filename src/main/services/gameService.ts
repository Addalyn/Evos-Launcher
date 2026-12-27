/**
 * @fileoverview Game service for managing Atlas Reactor game processes and configurations
 * Handles game launching, process management, registry modifications, and game lifecycle events.
 * Provides functions for chat settings, game termination, and process monitoring.
 * @author Evos Launcher Team
 * @since 1.0.0
 */

import { ChildProcess, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { app, BrowserWindow } from 'electron';
import regedit from 'regedit';
import { Games, LaunchOptions } from '../types';
import log from 'electron-log';

/**
 * Parses a raw CLI arguments string into tokens while preserving quoted segments.
 */
export function parseCustomArgsString(rawArgs?: string): string[] {
  if (!rawArgs || !rawArgs.trim()) return [];
  const matches = rawArgs.match(/(?:[^\s"]+|"[^"]*")+/g);
  if (!matches) return [];
  return matches.map((token) => token.replace(/^"(.*)"$/, '$1'));
}

/**
 * Extracts a co-op session ID from an `atlasrogues://` protocol URI
 * (e.g. `atlasrogues://game/155/region/live/0da71cec-5e3a-4443-9574-10bbcf24ea74`).
 *
 * @param uri - The incoming protocol URI
 * @returns The extracted session ID, or null if the URI is invalid
 */
export function parseRoguesProtocolSessionId(uri: string): string | null {
  const trimmed = (uri || '').trim();
  if (!/^atlasrogues:\/\//i.test(trimmed)) {
    return null;
  }

  const withoutQuery = trimmed.split(/[?#]/)[0].replace(/\/+$/, '');
  const segments = withoutQuery
    .replace(/^atlasrogues:\/\//i, '')
    .split('/')
    .filter(Boolean);

  if (segments.length === 0) {
    return null;
  }

  const sessionId = decodeURIComponent(segments[segments.length - 1]).trim();
  if (!sessionId || !/^[A-Za-z0-9._-]+$/.test(sessionId)) {
    return null;
  }

  return sessionId;
}

/**
 * Registry of currently running game processes, indexed by player username.
 */
const games: Games = {};

/**
 * Sends a game state update to all renderer windows.
 *
 * @param playerName - The username of the player
 * @param isActive - Whether the game is active or not
 */
function notifyRenderersGameStateChange(
  playerName: string,
  isActive: boolean,
): void {
  // Send to all renderer windows
  const allWindows = BrowserWindow.getAllWindows();
  allWindows.forEach((window) => {
    if (window && !window.isDestroyed()) {
      window.webContents.send('setActiveGame', playerName, isActive);
    }
  });
}

/**
 * Creates a folder if it doesn't already exist.
 *
 * @param folderPath - The path to the folder to create
 */
function createFolderIfNotExists(folderPath: string): void {
  try {
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
      // eslint-disable-next-line no-console
      console.log(`Created folder: ${folderPath}`);
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Failed to create folder ${folderPath}:`, error);
  }
}

/**
 * Ensures the Atlas Rogues local config file exists one folder up from the executable
 * inside `Config/AtlasRoguesConfig.local.json`. Only creates the file if it does not exist.
 *
 * @param exePath - Full path to the Atlas Rogues executable
 */
function ensureRoguesLocalConfig(exePath: string): void {
  try {
    const configFolderPath = path.join(
      path.dirname(path.dirname(exePath)),
      'Config',
    );
    createFolderIfNotExists(configFolderPath);

    const localConfigPath = path.join(
      configFolderPath,
      'AtlasRoguesConfig.local.json',
    );

    if (!fs.existsSync(localConfigPath)) {
      const defaultRoguesLocalConfig = {
        PlatformConfig: {
          AllowRequestTickets: true,
          AllowFakeTickets: true,
        },
      };
      fs.writeFileSync(
        localConfigPath,
        `${JSON.stringify(defaultRoguesLocalConfig, null, 2)}\n`,
        'utf-8',
      );
      log.info(`Created Atlas Rogues local config: ${localConfigPath}`);
    }
  } catch (error) {
    log.error('Failed to ensure AtlasRoguesConfig.local.json:', error);
  }
}

/**
 * Applies or disables the "All Chat" feature in Atlas Reactor by modifying Windows registry.
 * This setting only works on Windows and may not take effect on the first game launch.
 *
 * @param enabled - String value indicating if all chat should be enabled ('true') or disabled
 */
export function applyAllChat(enabled: string | undefined): void {
  const enableAllChat = enabled === 'true' ? 1 : 0;

  // Try Enabling All Chat based on config, will not work for the first time they launch the game, but works for any other times, and only on windows
  if (process.platform !== 'win32') {
    log.info(
      'Skipping registry modification: All Chat is only supported on Windows',
    );
    return;
  }

  try {
    const valuesToPut = {
      'HKCU\\Software\\Trion Worlds\\Atlas Reactor': {
        OptionsShowAllChat_h3656758089: {
          value: enableAllChat,
          type: 'REG_DWORD' as const,
        },
      },
    };

    regedit.createKey(
      ['HKCU\\Software\\Trion Worlds\\Atlas Reactor'],
      (err) => {
        if (!err) {
          regedit.putValue(valuesToPut, (putErr) => {
            if (putErr) {
              // eslint-disable-next-line no-console
              console.error('Error setting all chat registry value:', putErr);
            } else {
              // eslint-disable-next-line no-console
              console.log('All chat registry value set successfully');
            }
          });
        } else {
          // eslint-disable-next-line no-console
          console.error('Error creating registry key:', err);
        }
      },
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Error in applyAllChat:', err);
  }
}

/**
 * Launches the Atlas Reactor game with the specified configuration.
 * Applies all chat settings, tracks the launch event, and spawns the game process.
 *
 * @param launchOptions - Configuration options for launching the game
 * @param enableAllChat - Whether to enable all chat functionality
 * @param selectedArguments - Additional command line arguments to pass to the game
 * @param onGameExit - Optional callback function called when the game process exits
 * @param onGameStart - Optional callback function called when the game process starts successfully
 * @returns The spawned ChildProcess instance for the game
 */
export function launchGame(
  launchOptions: LaunchOptions,
  enableAllChat: string,
  selectedArguments: Record<string, string | null>,
  onGameExit?: (playerName: string) => void,
  onGameStart?: (playerName: string) => void,
): ChildProcess {
  const isRogues = launchOptions.gameId === 'atlas-rogues';
  const gameKey = isRogues
    ? `atlas-rogues:${launchOptions.name}`
    : launchOptions.name;

  if (!isRogues) {
    applyAllChat(enableAllChat);
  }

  // Validate executable exists
  if (!fs.existsSync(launchOptions.exePath)) {
    const error = new Error(
      `Game executable not found: ${launchOptions.exePath}`,
    );
    // eslint-disable-next-line no-console
    console.error('Launch failed:', error.message);
    throw error;
  }

  // eslint-disable-next-line no-console
  console.log('Launching game with options:', {
    gameId: launchOptions.gameId || 'atlas-reactor',
    exePath: launchOptions.exePath,
    ip: launchOptions.ip,
    port: launchOptions.port,
    name: launchOptions.name,
    hasTicket: !!launchOptions.ticket,
    hasConfig: !!launchOptions.config,
    noLogEnabled: launchOptions.noLogEnabled,
    hasRoguesUsername: Boolean(launchOptions.roguesUsername),
    hasRoguesPassword: Boolean(launchOptions.roguesPassword),
    hasCoopSessionId: Boolean(launchOptions.coopSessionId),
    customArgs: launchOptions.customArgs,
    selectedArguments: isRogues ? undefined : selectedArguments,
  });

  let args: string[];

  if (isRogues) {
    ensureRoguesLocalConfig(launchOptions.exePath);

    args = [];
    const trimmedServer = (launchOptions.ip || '').trim();
    if (trimmedServer) {
      const [hostPart, portPart] = trimmedServer.split(':');
      const host = (hostPart || '').trim();
      const port = (
        portPart || (launchOptions.port ? String(launchOptions.port) : '')
      ).trim();
      if (host) {
        args.push('-s', host);
      }
      if (port) {
        args.push('-o', `DirectoryServerPort=${port}`);
      }
    }

    const roguesUser = (launchOptions.roguesUsername || '').trim();
    if (roguesUser) {
      args.push('-o', `PlatformUserName=${roguesUser}`);
    }

    const roguesPass = launchOptions.roguesPassword || '';
    if (roguesPass) {
      args.push('-o', `PlatformPassword=${roguesPass}`);
    }

    Object.entries(selectedArguments || {}).forEach(([key, value]) => {
      const formattedValue = value !== null ? `=${value}` : '';
      args.push('-o');
      args.push(`${key}${formattedValue}`);
    });

    const coopSessionId = (launchOptions.coopSessionId || '').trim();
    if (coopSessionId) {
      args.push('-o', `CoOpAutoLaunchSessionId=${coopSessionId}`);
    }

    if (launchOptions.customArgs && launchOptions.customArgs.length > 0) {
      args.push(...launchOptions.customArgs);
    }
  } else if (launchOptions.ticket) {
    // Write ticket to temporary file like in original implementation
    const { ticket } = launchOptions;
    const tempPath = app.getPath('temp');
    const authTicketPath = path.join(tempPath, 'authTicket.xml');

    try {
      fs.writeFileSync(authTicketPath, ticket, 'utf-8');
      args = [
        '-s',
        `${launchOptions.ip}:${launchOptions.port}`,
        '-t',
        authTicketPath,
      ];
      if (
        launchOptions.noLogEnabled !== undefined &&
        launchOptions.noLogEnabled !== 'false'
      ) {
        args.push('-nolog');
      }

      Object.entries(selectedArguments).forEach(([key, value]) => {
        const formattedValue = value !== null ? `=${value}` : '';
        args.push('-o');
        args.push(`${key}${formattedValue}`);
      });
    } catch (e) {
      log.info('Failed to write ticket file', e);
      throw new Error(`Failed to write auth ticket: ${e}`);
    }
  } else {
    args = ['-s', `${launchOptions.ip}:${launchOptions.port}`];
    if (
      launchOptions.noLogEnabled !== undefined &&
      launchOptions.noLogEnabled !== 'false'
    ) {
      args.push('-nolog');
    }
    if (launchOptions.config !== undefined && launchOptions.config !== '') {
      args.push('-c', launchOptions.config);
    }

    Object.entries(selectedArguments).forEach(([key, value]) => {
      const formattedValue = value !== null ? `=${value}` : '';
      args.push('-o');
      args.push(`${key}${formattedValue}`);
    });
  }

  const sanitizedArgs = args.map((arg) =>
    arg.startsWith('PlatformPassword=') ? 'PlatformPassword=***' : arg,
  );
  // eslint-disable-next-line no-console
  console.log('Game launch command:', launchOptions.exePath, sanitizedArgs);

  if (!isRogues) {
    // Make sure we create a Log folder if it doesn't exist
    const logFolderPath = path.join(
      path.dirname(path.dirname(launchOptions.exePath)),
      'Logs',
    );
    createFolderIfNotExists(logFolderPath);
  }

  const isLinux = process.platform === 'linux';
  let { runAs } = launchOptions;
  // On Linux, default to wine if runAs is not set or if it's an .exe
  if (isLinux && (!runAs || runAs === '')) {
    runAs = 'wine';
  }

  // On Windows, if runAs is 'wine', we should ignore it and run the exe directly
  if (process.platform === 'win32') {
    runAs = launchOptions.exePath;
  }

  const spawnCommand = runAs && runAs !== '' ? runAs : launchOptions.exePath;
  const isWine = isLinux && spawnCommand === 'wine';
  const spawnArgs =
    spawnCommand !== launchOptions.exePath
      ? [
          isWine ? path.basename(launchOptions.exePath) : launchOptions.exePath,
          ...args,
        ]
      : args;

  const gameProcess = spawn(spawnCommand, spawnArgs, {
    cwd: path.dirname(launchOptions.exePath),
  });

  // Log process start
  // eslint-disable-next-line no-console
  console.log(`Game process started with PID: ${gameProcess.pid}`);

  // Capture stdout and stderr for logging
  gameProcess.stdout?.on('data', (data) => {
    log.info(`[Game STDOUT] ${data.toString().trim()}`);
  });

  gameProcess.stderr?.on('data', (data) => {
    log.error(`[Game STDERR] ${data.toString().trim()}`);
  });

  games[gameKey] = gameProcess;

  // Notify that game has started (like in original implementation)
  if (onGameStart) {
    onGameStart(gameKey);
  }

  // Set up process exit listeners
  gameProcess.on('close', () => {
    // eslint-disable-next-line no-console
    console.log(`Game process for ${gameKey} closed`);

    // Remove from active games registry
    delete games[gameKey];

    // Notify all renderer windows that game has closed
    notifyRenderersGameStateChange(gameKey, false);

    // Also call the exit callback if provided (for backward compatibility)
    if (onGameExit) {
      onGameExit(gameKey);
    }
  });

  gameProcess.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error(`Game process for ${gameKey} encountered an error:`, err);

    // Remove from active games registry
    delete games[gameKey];

    // Notify all renderer windows that game has closed due to error
    notifyRenderersGameStateChange(gameKey, false);

    // Also call the exit callback if provided (for backward compatibility)
    if (onGameExit) {
      onGameExit(gameKey);
    }
  });

  return gameProcess;
}

/**
 * Terminates a running game process by player name.
 * Removes the game from the active games registry.
 *
 * @param gameName - The username/name of the player whose game should be closed
 * @param onGameExit - Optional callback function called when the game process is terminated
 * @returns True if the game was found and terminated, false if no game was running for that player
 */
export function closeGame(
  gameName: string,
  onGameExit?: (playerName: string) => void,
): boolean {
  if (games[gameName]) {
    games[gameName].kill();
    delete games[gameName];

    // Call the exit callback if provided
    if (onGameExit) {
      onGameExit(gameName);
    }

    return true;
  }
  return false;
}

/**
 * Gets a reference to all currently running game processes.
 *
 * @returns An object containing all active game processes, indexed by player username
 */
export function getRunningGames(): Games {
  return games;
}

/**
 * Checks if there are any currently running game processes.
 *
 * @returns True if at least one game is running, false if no games are active
 */
export function hasRunningGames(): boolean {
  return Object.keys(games).length > 0;
}
