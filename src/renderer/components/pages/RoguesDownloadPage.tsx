/**
 * @fileoverview Game download & repair page for Atlas Rogues
 * Downloads and verifies Atlas Rogues files from http://rouges.evos.live/Live/manifest.txt
 * into an AtlasRogues folder and configures roguesExePath upon completion.
 *
 * @author Evos Launcher Team
 */

/* eslint-disable react/destructuring-assignment */
/* eslint-disable react/jsx-props-no-spreading */
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Grid,
  InputAdornment,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import LinearProgress, {
  LinearProgressProps,
} from '@mui/material/LinearProgress';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import EvosStore from 'renderer/lib/EvosStore';
import { getPathSeparator, withElectron } from 'renderer/utils/electronUtils';
import truncateDynamicPath from 'renderer/utils/pathUtils';

type TranslationFunction = TFunction;

interface DownloadProgressEvent {
  filePath: string;
  percent: number;
  bytes: number;
  totalBytes: number;
}

interface DownloadHeartbeatEvent {
  currentFile?: number;
  totalFiles?: number;
  percent?: number;
  status?: string;
}

interface DownloadCompleteEvent {
  text: string;
  downloadPath?: string;
}

interface LinearProgressWithLabelProps extends LinearProgressProps {
  value: number;
  text: string | null | undefined;
  bytes: number;
  totalbytes: number;
  t: TranslationFunction;
}

function LinearProgressWithLabel(props: LinearProgressWithLabelProps) {
  const { value, text, bytes, totalbytes, t, ...progressProps } = props;

  if (!text || text.trim() === '') {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Box sx={{ width: '100%', mr: 1 }}>
          <LinearProgress
            variant="determinate"
            value={value}
            {...progressProps}
          />
        </Box>
        <Box sx={{ minWidth: 200 }}>
          <Typography variant="body2" color="text.secondary">
            {`${Math.round(value)}%`}
          </Typography>
        </Box>
      </Box>
    );
  }

  const pathArray = text ? text.split(/[\\/]/) : [];
  const filenameWithExtension =
    pathArray.length > 0 ? pathArray[pathArray.length - 1] : '';

  const isChecking = bytes === 0 && totalbytes === 0;
  const statusText = isChecking
    ? t('download.checkingfiles', 'Checking files')
    : t('download.downloading', 'Downloading');

  return (
    <>
      <Typography variant="body2" color="text.secondary">
        {statusText} {filenameWithExtension}{' '}
        {!isChecking &&
          text &&
          text.trim() !== '' &&
          `${t('download.to', 'To')} ${truncateDynamicPath(text, 45)}`}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Box sx={{ width: '100%', mr: 1 }}>
          <LinearProgress
            variant="determinate"
            value={value}
            {...progressProps}
          />
        </Box>
        <Box sx={{ minWidth: 200 }}>
          <Typography variant="body2" color="text.secondary">
            {`${Math.round(value)}%`} {(bytes / 1000000).toFixed(3)}/
            {(totalbytes / 1000000).toFixed(3)} {t('download.megaBytes', 'MB')}
          </Typography>
        </Box>
      </Box>
    </>
  );
}

/**
 * Atlas Rogues Download & Repair page.
 */
export default function RoguesDownloadPage(): React.ReactElement | null {
  const {
    activeUser,
    roguesFolderPath,
    setRoguesFolderPath,
    isDownloading,
    setIsDownloading,
    setRoguesExePath,
  } = EvosStore();

  const navigate = useNavigate();
  const { t } = useTranslation();

  const [progressFile, setProgressFile] = useState('');
  const [progress, setProgress] = useState(0);
  const [bytes, setBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [overallFiles, setOverallFiles] = useState<{
    current: number;
    total: number;
    percent: number;
  } | null>(null);
  const [completed, setCompleted] = useState('');

  const folderPathRef = useRef(roguesFolderPath);
  useEffect(() => {
    folderPathRef.current = roguesFolderPath;
  }, [roguesFolderPath]);

  const isAuthenticated =
    activeUser !== null &&
    Object.keys(activeUser).length !== 0 &&
    activeUser.token !== '';

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSelectFolderClick = async (): Promise<void> => {
    const result = await withElectron(
      (electron) => electron.ipcRenderer.getSelectedFolder(),
      null,
    );

    if (!result) return;

    setRoguesFolderPath(result);
  };

  const handleDownloadClick = (): void => {
    if (isDownloading) {
      withElectron((electron) => electron.ipcRenderer.cancelDownloadGame());
      setCompleted('');
      setIsDownloading(false);
      setProgressFile('');
      setProgress(0);
      setBytes(0);
      setTotalBytes(0);
      setOverallFiles(null);
      return;
    }

    setCompleted('');
    setOverallFiles(null);
    setIsDownloading(true);
    withElectron((electron) =>
      electron.ipcRenderer.downloadGame(roguesFolderPath, 'atlas-rogues'),
    );
  };

  useEffect(() => {
    const handleProgressWrapper = (...args: unknown[]): void => {
      const event = args[0] as DownloadProgressEvent;
      setProgressFile(event.filePath || '');
      setProgress(event.percent || 0);
      setBytes(event.bytes || 0);
      setTotalBytes(event.totalBytes || 0);
    };

    const handleHeartbeatWrapper = (...args: unknown[]): void => {
      const event = args[0] as DownloadHeartbeatEvent;
      if (
        typeof event?.currentFile === 'number' &&
        typeof event?.totalFiles === 'number' &&
        event.totalFiles > 0
      ) {
        setOverallFiles({
          current: event.currentFile,
          total: event.totalFiles,
          percent: event.percent ?? 0,
        });
      }
    };

    const handleCompleteWrapper = (...args: unknown[]): void => {
      const event = args[0] as DownloadCompleteEvent;
      setIsDownloading(false);
      setCompleted(event.text);
      const installDir = event.downloadPath;
      if (installDir) {
        const sep = getPathSeparator();
        const trimmedBase = installDir.replace(/[\\/]+$/, '');
        const relativeExePath = ['Win64', 'AtlasRogues.exe'].join(sep);
        setRoguesExePath(`${trimmedBase}${sep}${relativeExePath}`);
      }
    };

    let cleanupProgress: (() => void) | undefined;
    let cleanupComplete: (() => void) | undefined;
    let cleanupHeartbeat: (() => void) | undefined;

    withElectron((electron) => {
      cleanupProgress = electron.ipcRenderer.on(
        'download-progress',
        handleProgressWrapper,
      );
      cleanupComplete = electron.ipcRenderer.on(
        'download-progress-completed',
        handleCompleteWrapper,
      );
      cleanupHeartbeat = electron.ipcRenderer.on(
        'download-heartbeat',
        handleHeartbeatWrapper,
      );
    });

    return () => {
      if (cleanupProgress) cleanupProgress();
      if (cleanupComplete) cleanupComplete();
      if (cleanupHeartbeat) cleanupHeartbeat();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isAuthenticated) {
    return null;
  }

  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      {/* Information alert */}
      <Alert severity="info" sx={{ m: '1em', borderRadius: '12px' }}>
        {t(
          'rogues.download.infoLine1',
          "For a fresh install, select any folder — this will create an 'AtlasRogues' folder and download all game files inside it.",
        )}
        <br />
        {t(
          'rogues.download.infoLine2',
          "To repair an existing installation, select the folder that directly contains your 'Win64' folder (for example, your 'Live' folder) — otherwise the launcher will redownload the game.",
        )}
        <br />
        {t(
          'rogues.download.infoLine3',
          'Once finished, your Atlas Rogues executable path will be configured automatically.',
        )}
      </Alert>

      {/* Warning alert shown during download */}
      {isDownloading && (
        <Alert severity="warning" sx={{ m: '1em', borderRadius: '12px' }}>
          {t('download.warningLine1')} <br />
          {t('download.warningLine2')} <br />
          {t('download.warningLine3')}
        </Alert>
      )}

      {/* Folder selection section */}
      <Paper
        elevation={3}
        sx={{ padding: '1em', margin: '1em', borderRadius: '12px' }}
      >
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 7 }}>
            <TextField
              placeholder={t(
                'rogues.download.placeholder',
                'Atlas Rogues download path',
              )}
              value={
                roguesFolderPath
                  ? truncateDynamicPath(roguesFolderPath, 45)
                  : ''
              }
              variant="outlined"
              disabled
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Box
                      sx={{
                        width: 36,
                        height: 36,
                        borderRadius: '8px',
                        background:
                          'linear-gradient(135deg, #bf360c 0%, #ff8f00 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Typography
                        sx={{
                          fontWeight: 900,
                          fontSize: '0.85rem',
                          color: '#ffffff',
                        }}
                      >
                        AR
                      </Typography>
                    </Box>
                  </InputAdornment>
                ),
              }}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Button
              variant="contained"
              color="warning"
              onClick={handleSelectFolderClick}
              fullWidth
              disabled={isDownloading}
              sx={{
                height: '56px',
                fontWeight: 700,
                background: 'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
                '&:hover': {
                  background:
                    'linear-gradient(135deg, #ef6c00 0%, #ffa726 100%)',
                },
              }}
            >
              {t('download.selectFolder', 'Select Folder')}
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Download/Cancel button section */}
      <Paper
        elevation={3}
        sx={{ padding: '1em', margin: '1em', borderRadius: '12px' }}
      >
        <Grid container spacing={2} alignItems="center">
          <Grid size={12}>
            <Button
              variant="contained"
              onClick={handleDownloadClick}
              fullWidth
              disabled={roguesFolderPath === ''}
              sx={{
                height: '56px',
                fontWeight: 700,
                background: isDownloading
                  ? 'linear-gradient(135deg, #d32f2f 0%, #b71c1c 100%)'
                  : 'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
                '&:hover': {
                  background: isDownloading
                    ? 'linear-gradient(135deg, #e53935 0%, #c62828 100%)'
                    : 'linear-gradient(135deg, #ef6c00 0%, #ffa726 100%)',
                },
              }}
            >
              {isDownloading
                ? t('download.cancel', 'Cancel Download or repair')
                : t('rogues.download.start', 'Download or repair Atlas Rogues')}
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Overall progress section */}
      {isDownloading && overallFiles && (
        <Paper
          elevation={3}
          sx={{ padding: '1em', margin: '1em', borderRadius: '12px' }}
        >
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {t('rogues.download.overallProgress', 'Overall Progress')}:{' '}
            {overallFiles.current} / {overallFiles.total} (
            {overallFiles.percent}
            %)
          </Typography>
          <LinearProgress
            variant="determinate"
            color="warning"
            value={overallFiles.percent}
          />
        </Paper>
      )}

      {/* Current file progress / completion section */}
      {(progressFile || completed) && (
        <Paper
          elevation={3}
          sx={{ padding: '1em', margin: '1em', borderRadius: '12px' }}
        >
          <Grid container spacing={2} alignItems="center">
            <Grid size={12}>
              {!completed && progressFile ? (
                <LinearProgressWithLabel
                  color="warning"
                  value={progress}
                  text={progressFile}
                  bytes={bytes}
                  totalbytes={totalBytes}
                  t={t}
                />
              ) : (
                <Typography variant="body2" color="text.secondary">
                  {completed}
                </Typography>
              )}
            </Grid>
          </Grid>
        </Paper>
      )}
    </Box>
  );
}
