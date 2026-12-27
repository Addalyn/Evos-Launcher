/**
 * @fileoverview Main process entry point for the Evos Launcher Electron application
 * Initializes the main window, Discord RPC, analytics, and handles application lifecycle events.
 * This file orchestrates the startup sequence and manages global application state.
 * @author Evos Launcher Team
 * @since 1.0.0
 */

/* eslint global-require: off, no-console: off, promise/always-return: off */
import {
  BrowserWindow,
  app,
  dialog,
  shell,
  Tray,
  Menu,
  nativeImage,
} from 'electron';
import fs from 'fs';
import path from 'path';
import regedit from 'regedit';
import log from 'electron-log';
import { autoUpdater } from 'electron-updater';

// Initialize modules
import {
  initializeDiscordRPC,
  authResult,
  authResultLinked,
  setMainWindow,
} from './services/discordService';
import { createConfigFile, readConfig } from './config';
import {
  launchGame,
  parseCustomArgsString,
  parseRoguesProtocolSessionId,
} from './services/gameService';
import { stopRoguesRelay } from './services/roguesRelayService';
import { createMainWindow, createSplashWindow } from './windows/windowManager';
import { setAuthCallbacks } from './discord/services/auth';
import {
  setupIpcHandlers,
  setupGlobalShortcuts,
  setupWindowCloseHandler,
  setupWindowMinimizeHandler,
} from './handlers/ipcHandlers';

// Initialize Discord RPC
initializeDiscordRPC();

// Setup auth callbacks
setAuthCallbacks(authResult, authResultLinked);

// Setup VBS directory for registry operations (Windows only)
if (process.platform === 'win32') {
  const vbsDirectory = path.join(
    path.dirname(app.getPath('exe')),
    './resources/assets/vbs',
  );
  regedit.setExternalVBSLocation(vbsDirectory);
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let pendingProtocolUri: string | null = null;
log.transports.file.level = 'info';

const ROGUES_PROTOCOL_SCHEME = 'atlasrogues';

/**
 * Extracts an `atlasrogues://` protocol URI from an argv list if present.
 */
function findProtocolUriInArgv(argv: string[]): string | null {
  const match = argv.find(
    (arg) => typeof arg === 'string' && /^atlasrogues:\/\//i.test(arg.trim()),
  );
  return match ? match.trim() : null;
}

/**
 * Handles an incoming `atlasrogues://` protocol URI by extracting the co-op session ID
 * and launching Atlas Rogues with `-o CoOpAutoLaunchSessionId=<sessionId>`.
 */
async function handleRoguesProtocolUri(uri: string): Promise<void> {
  const sessionId = parseRoguesProtocolSessionId(uri);
  if (!sessionId) {
    log.warn(`Ignoring unrecognized Atlas Rogues protocol URI: ${uri}`);
    return;
  }

  log.info(`Handling Atlas Rogues protocol join for session: ${sessionId}`);

  try {
    const config = await readConfig();
    const roguesExePath = (config?.roguesExePath || '').trim();

    if (!roguesExePath || !fs.existsSync(roguesExePath)) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
      dialog.showErrorBox(
        'Atlas Rogues Not Configured',
        'Please select your Atlas Rogues executable in Evos Launcher Settings before joining a co-op session.',
      );
      return;
    }

    const userName = config?.activeUser?.user || 'player';
    const customArgs = parseCustomArgsString(config?.roguesLaunchArgs);
    const selectedArguments = config?.roguesSelectedArguments || {};

    launchGame(
      {
        gameId: 'atlas-rogues',
        exePath: roguesExePath,
        ip: config?.roguesServerIp || 'rouges.evos.live:6051',
        name: userName,
        runAs: config?.roguesRunAs || '',
        roguesUsername: config?.roguesUsername || '',
        roguesPassword: config?.roguesPassword || '',
        customArgs,
        coopSessionId: sessionId,
      },
      'false',
      selectedArguments,
      undefined,
      (startedKey) => {
        BrowserWindow.getAllWindows().forEach((win) => {
          if (win && !win.isDestroyed()) {
            win.webContents.send('setActiveGame', startedKey, true);
          }
        });
      },
    );
  } catch (error) {
    log.error('Failed to launch Atlas Rogues from protocol URI:', error);
    dialog.showErrorBox(
      'Failed to Join Atlas Rogues Co-op Session',
      error instanceof Error ? error.message : String(error),
    );
  }
}

// Register `atlasrogues://` custom URL protocol handler
if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient(ROGUES_PROTOCOL_SCHEME, process.execPath, [
      path.resolve(process.argv[1]),
    ]);
  }
} else {
  app.setAsDefaultProtocolClient(ROGUES_PROTOCOL_SCHEME);
}

// Capture any protocol URI passed on cold start
pendingProtocolUri = findProtocolUriInArgv(process.argv);

// Ensure single instance so `atlasrogues://` links forward to the running launcher
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const protocolUri = findProtocolUriInArgv(commandLine);
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    if (protocolUri) {
      handleRoguesProtocolUri(protocolUri);
    }
  });
}

// macOS custom protocol handler
app.on('open-url', (event, url) => {
  event.preventDefault();
  if (/^atlasrogues:\/\//i.test(url)) {
    if (app.isReady()) {
      handleRoguesProtocolUri(url);
    } else {
      pendingProtocolUri = url;
    }
  }
});

if (process.env.NODE_ENV === 'production') {
  const sourceMapSupport = require('source-map-support');
  sourceMapSupport.install();
}

const launchMainWindow = async (splash: BrowserWindow) => {
  // Create main window (hidden)
  mainWindow = await createMainWindow();

  // Set main window reference in Discord service
  setMainWindow(mainWindow);

  // Setup Tray
  const getAssetPath = (...paths: string[]): string => {
    const RESOURCES_PATH = app.isPackaged
      ? path.join(process.resourcesPath, 'assets')
      : path.join(__dirname, '../../assets');
    return path.join(RESOURCES_PATH, ...paths);
  };

  const iconPath = getAssetPath('logo.png');
  const trayIcon = nativeImage.createFromPath(iconPath);
  tray = new Tray(trayIcon);
  tray.setToolTip('Evos Launcher');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Restore',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.restore();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.restore();
      }
    }
  });

  // Setup all handlers and listeners
  setupGlobalShortcuts(mainWindow);
  setupIpcHandlers(mainWindow);
  createConfigFile();

  // Wait for window to be ready, content loaded, DOM ready, and a small buffer
  let isWindowReady = false;
  let isContentLoaded = false;
  let isDomReady = false;

  const showMainWindowWhenReady = () => {
    if (isWindowReady && isContentLoaded && isDomReady) {
      // Add a delay to ensure React components are fully rendered
      setTimeout(() => {
        if (!mainWindow) {
          throw new Error('Main window is not defined');
        }

        if (process.env.START_MINIMIZED) {
          mainWindow.minimize();
        } else {
          mainWindow.show();
        }

        // Ensure splash is properly closed
        if (splash && !splash.isDestroyed()) {
          splash.close();
        }
      }, 5000); // 5s delay to ensure React app is fully rendered
    }
  };

  mainWindow.on('ready-to-show', () => {
    isWindowReady = true;
    showMainWindowWhenReady();
  });

  mainWindow.webContents.on('did-finish-load', () => {
    isContentLoaded = true;
    showMainWindowWhenReady();
  });

  mainWindow.webContents.on('dom-ready', () => {
    isDomReady = true;
    showMainWindowWhenReady();
  });

  setupWindowCloseHandler(mainWindow);
  setupWindowMinimizeHandler(mainWindow);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  app.on(
    'certificate-error',
    (event, webContents, url, error, certificate, callback) => {
      // Prevent having error
      event.preventDefault();
      // and continue
      callback(true);
    },
  );

  // Open urls in the user's browser
  mainWindow.webContents.setWindowOpenHandler((edata) => {
    shell.openExternal(edata.url);
    return { action: 'deny' };
  });
};

function getAppCacheDir() {
  const homedir = require('os').homedir(); // https://github.com/electron/electron/issues/1404#issuecomment-194391247

  let result;

  if (process.platform === 'win32') {
    result = process.env.LOCALAPPDATA || path.join(homedir, 'AppData', 'Local');
  } else if (process.platform === 'darwin') {
    result = path.join(homedir, 'Library', 'Application Support', 'Caches');
  } else {
    result = process.env.XDG_CACHE_HOME || path.join(homedir, '.cache');
  }

  return result;
}

/**
 * Creates and initializes the main application window
 * Sets up splash screen, IPC handlers, and event listeners
 * @returns Promise that resolves when window creation is complete
 */
const createWindow = async (): Promise<void> => {
  // Create splash window first (it will show itself when ready)
  const splash = createSplashWindow();

  // delete cache folder getAppCacheDir
  const cacheDir = path.join(getAppCacheDir(), 'evoslauncher-updater');
  log.info(`Clearing cache directory: ${cacheDir}`);
  try {
    await app.whenReady();
    await require('fs').promises.rm(cacheDir, { recursive: true, force: true });
    log.info('Cache directory cleared successfully');
  } catch (error) {
    log.error('Error clearing cache directory:', error);
  }

  // Listen for update events
  splash.webContents.on('did-finish-load', () => {
    splash.webContents.send('update-checking');

    const cleanupUpdaterListeners = () => {
      autoUpdater.removeAllListeners('checking-for-update');
      autoUpdater.on('checking-for-update', () => {}); // noop to prevent default behavior if any
      autoUpdater.removeAllListeners('update-available');
      autoUpdater.removeAllListeners('update-not-available');
      autoUpdater.removeAllListeners('download-progress');
      autoUpdater.removeAllListeners('update-downloaded');
      autoUpdater.removeAllListeners('error');
    };

    // Fallback: If no update events are received within 5 seconds, proceed to launch main window

    const timeout = setTimeout(() => {
      if (!splash.isDestroyed()) {
        splash.webContents.send('update-not-available');
      }
      setTimeout(() => {
        cleanupUpdaterListeners();
        launchMainWindow(splash);
      }, 1000);
    }, 5000);

    autoUpdater.on('checking-for-update', () => {
      if (!splash.isDestroyed()) {
        splash.webContents.send('update-checking');
      }
    });

    autoUpdater.on('update-available', () => {
      clearTimeout(timeout);
      if (!splash.isDestroyed()) {
        splash.webContents.send('update-available');
      }
    });

    autoUpdater.on('update-not-available', () => {
      clearTimeout(timeout);
      if (!splash.isDestroyed()) {
        splash.webContents.send('update-not-available');
      }
      // cleanup listeners as we are about to transition
      cleanupUpdaterListeners();
      // wait 1 second before launching main window
      setTimeout(() => {
        launchMainWindow(splash);
      }, 1000);
    });

    autoUpdater.on('download-progress', (progress: { percent: number }) => {
      try {
        clearTimeout(timeout);
        if (!splash.isDestroyed()) {
          splash.webContents.send('update-progress', progress);
        }
      } catch (error) {
        log.error('Error sending update progress:', error);
      }
    });

    autoUpdater.on('update-downloaded', () => {
      try {
        clearTimeout(timeout);
        if (!splash.isDestroyed()) {
          splash.webContents.send('update-downloaded');
        }
        cleanupUpdaterListeners();
        autoUpdater.quitAndInstall();
      } catch (error) {
        log.error('Error sending update downloaded:', error);
      }
    });

    autoUpdater.on('error', (err) => {
      log.error('Auto-updater error:', err);
      clearTimeout(timeout);
      cleanupUpdaterListeners();
      launchMainWindow(splash);
    });

    if (process.env.APP_EDITION === 'lite') {
      autoUpdater.channel = 'lite';
    } else {
      autoUpdater.channel = 'latest';
    }

    // Setting autoUpdater.channel automatically sets allowDowngrade = true in electron-updater.
    // Explicitly disable downgrades so higher local/newer builds never downgrade to an older GitHub release.
    autoUpdater.allowDowngrade = false;
    autoUpdater.allowPrerelease = false;

    autoUpdater.checkForUpdates();
  });
};

app.on('before-quit', () => {
  stopRoguesRelay();
});

app.on('window-all-closed', () => {
  // Respect the OSX convention of having the application in memory even
  // after all windows have been closed
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

if (gotTheLock) {
  app
    .whenReady()
    .then(() => {
      const appUserModelId =
        process.env.APP_EDITION === 'lite'
          ? 'baby.addalyn.evoslauncher.lite'
          : 'baby.addalyn.evoslauncher';
      app.setAppUserModelId(appUserModelId);
      createWindow();
      if (pendingProtocolUri) {
        const uriToHandle = pendingProtocolUri;
        pendingProtocolUri = null;
        handleRoguesProtocolUri(uriToHandle);
      }
      app.on('activate', () => {
        // On macOS it's common to re-create a window in the app when the
        // dock icon is clicked and there are no other windows open.
        if (mainWindow === null) createWindow();
      });
    })
    .catch(log.info);
}

// Export functions that might be needed by other modules
// eslint-disable-next-line import/prefer-default-export
export { authResultLinked as setAuthResultLinked } from './services/discordService';
