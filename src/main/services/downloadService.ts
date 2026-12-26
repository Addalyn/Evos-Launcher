/**
 * @fileoverview Download service for managing game file downloads and analytics
 * Handles worker thread management for downloads, progress tracking, and analytics initialization.
 * Provides functions for starting downloads and communicating with the download worker.
 * @author Evos Launcher Team
 * @since 1.0.0
 */

import { Worker as NativeWorker } from 'worker_threads';
import fs from 'fs';
import path from 'path';
import { app, BrowserWindow } from 'electron';
import log from 'electron-log';
import { translate } from './translationService';
import type { GameId } from '../types';

export const ROGUES_MANIFEST_URL = 'http://rouges.evos.live/Live/manifest.txt';
export const ROGUES_FILE_DIRECTORY = 'http://rouges.evos.live/Live';

let worker: NativeWorker | null = null;

/**
 * Resolves the downloadWorker script for both packaged (retail) and development environments.
 * Returns either a real filesystem path or inline source for eval fallback when inside app.asar.
 */
function resolveDownloadWorker(): { pathOrCode: string; useEval: boolean } {
  if (app.isPackaged) {
    const unpackedCandidates = [
      path.join(
        process.resourcesPath,
        'app.asar.unpacked',
        'dist',
        'main',
        'downloadWorker.js',
      ),
      path.join(
        __dirname.replace('app.asar', 'app.asar.unpacked'),
        'downloadWorker.js',
      ),
      path.join(
        process.resourcesPath,
        'app',
        'dist',
        'main',
        'downloadWorker.js',
      ),
    ];

    const foundUnpacked = unpackedCandidates.find((candidate) =>
      fs.existsSync(candidate),
    );
    if (foundUnpacked) {
      return { pathOrCode: foundUnpacked, useEval: false };
    }

    // Fallback: worker_threads cannot load directly from inside app.asar,
    // so read the bundled worker source via Electron's asar-aware fs and run with eval: true.
    const asarCandidates = [
      path.join(__dirname, 'downloadWorker.js'),
      path.join(
        process.resourcesPath,
        'app.asar',
        'dist',
        'main',
        'downloadWorker.js',
      ),
    ];

    const foundAsar = asarCandidates.find((candidate) =>
      fs.existsSync(candidate),
    );
    if (foundAsar) {
      const workerSource = fs.readFileSync(foundAsar, 'utf-8');
      return { pathOrCode: workerSource, useEval: true };
    }

    throw new Error(
      `Download worker script not found in packaged app (checked ${unpackedCandidates.join(', ')})`,
    );
  }

  const devCandidates = [
    path.join(__dirname, '..', 'download', 'downloadWorker.js'),
    path.join(__dirname, 'downloadWorker.js'),
  ];
  const foundDev = devCandidates.find((candidate) => fs.existsSync(candidate));
  return {
    pathOrCode: foundDev || devCandidates[0],
    useEval: false,
  };
}

/**
 * Starts the download process using a worker thread
 * @param downloadPath - The local directory path where files should be downloaded
 * @param mainWindow - The main Electron window for sending progress updates
 * @param gameId - Target game to download ('atlas-reactor' or 'atlas-rogues')
 * @returns Promise that resolves when download initialization is complete
 */
export async function startDownload(
  downloadPath: string,
  mainWindow: BrowserWindow | null,
  gameId: GameId = 'atlas-reactor',
): Promise<void> {
  if (worker) {
    try {
      await worker.terminate();
    } catch (err) {
      log.warn('Failed to terminate previous download worker:', err);
    }
    worker = null;
  }

  const isRogues = gameId === 'atlas-rogues';
  const workerData = isRogues
    ? {
        downloadPath,
        manifestUrl: ROGUES_MANIFEST_URL,
        fileDirectory: ROGUES_FILE_DIRECTORY,
        gameFolderName: 'AtlasRogues',
        skipNewPath: false,
      }
    : {
        downloadPath,
        globalDownloadFile: 'https://media.evos.live/getfileurls.json',
        gameFolderName: 'AtlasReactor',
        skipNewPath: false,
      };

  try {
    const { pathOrCode, useEval } = resolveDownloadWorker();
    log.info(
      `Starting ${gameId} download worker (${useEval ? 'eval from asar' : pathOrCode})`,
    );

    worker = new NativeWorker(pathOrCode, {
      eval: useEval,
      workerData,
    });
  } catch (error) {
    log.error('Failed to spawn download worker:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    mainWindow?.webContents.send('download-progress-completed', {
      text: errorMessage,
    });
    return;
  }

  worker.on('message', async (message) => {
    switch (message.type) {
      case 'progress':
        mainWindow?.webContents.send('download-progress', message.data);
        break;
      case 'heartbeat':
        // Send heartbeat to renderer to show download is still active
        mainWindow?.webContents.send('download-heartbeat', message.data);
        break;
      case 'result':
        if (message.data) {
          const completeMessage = await translate(
            'downloadComplete',
            mainWindow,
          );
          mainWindow?.webContents.send('download-progress-completed', {
            text: completeMessage,
            downloadPath: message.downloadPath,
          });
        } else {
          const errorMessage = await translate('errorDownloading', mainWindow);
          mainWindow?.webContents.send('download-progress-completed', {
            text: errorMessage,
          });
        }
        break;
      case 'error':
        if (message.data) {
          mainWindow?.webContents.send('download-progress-completed', {
            text: message.data,
          });
        } else {
          const errorMessage = await translate('errorDownloading', mainWindow);
          mainWindow?.webContents.send('download-progress-completed', {
            text: errorMessage,
          });
        }
        break;
      default:
        break;
    }
  });

  worker.on('error', (error) => {
    log.error('Worker thread error:', error);
    mainWindow?.webContents.send('download-progress-completed', {
      text: error.message || 'Download worker failed',
    });
    worker = null;
  });

  worker.on('exit', (code) => {
    if (code !== 0) {
      log.error('Worker thread exited with code:', code);
    }
    worker = null;
  });
}

export function terminateDownload(): void {
  worker?.terminate();
  worker = null;
}
