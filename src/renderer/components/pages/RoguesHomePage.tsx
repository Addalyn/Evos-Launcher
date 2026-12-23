/**
 * @fileoverview Overview / Home page for the Atlas Rogues workspace
 * Displays quick launch status, current configuration summary, and a placeholder
 * section for future Atlas Rogues server status and news feeds.
 *
 * @author Evos Launcher Team
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import SettingsIcon from '@mui/icons-material/Settings';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import StopCircleIcon from '@mui/icons-material/StopCircle';
import TextSnippetIcon from '@mui/icons-material/TextSnippet';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import EvosStore from 'renderer/lib/EvosStore';
import { isElectronApp, withElectron } from 'renderer/utils/electronUtils';
import {
  isValidRoguesExePath,
  parseCustomLaunchArgs,
} from '../generic/navbar/useNavbar';

interface CertStatus {
  supported: boolean;
  installed: boolean;
  thumbprint?: string;
  subject?: string;
  validTo?: string;
  certUrl: string;
  error?: string;
}

/**
 * Atlas Rogues Overview page component.
 */
export default function RoguesHomePage(): React.ReactElement | null {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    activeUser,
    roguesExePath,
    roguesServerIp,
    roguesUsername,
    roguesPassword,
    roguesLaunchArgs,
    roguesRunAs,
  } = EvosStore();

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [certStatus, setCertStatus] = useState<CertStatus | null>(null);
  const [certBusy, setCertBusy] = useState<boolean>(false);

  const isAuthenticated =
    activeUser !== null &&
    Object.keys(activeUser).length !== 0 &&
    activeUser.token !== '';

  const userName = activeUser?.user || '';
  const gameKey = `atlas-rogues:${userName}`;
  const isExeValid = isValidRoguesExePath(roguesExePath);
  const isElectron = isElectronApp();

  const refreshCertStatus = useCallback(async () => {
    if (!isElectron) return;
    const result = await withElectron(
      (electron) => electron.ipcRenderer.checkRoguesCert(),
      null,
    );
    if (result) {
      setCertStatus(result as CertStatus);
    }
  }, [isElectron]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (isAuthenticated && isElectron) {
      refreshCertStatus();
    }
  }, [isAuthenticated, isElectron, refreshCertStatus]);

  const handleInstallCert = async () => {
    setCertBusy(true);
    try {
      const result = await withElectron(
        (electron) => electron.ipcRenderer.installRoguesCert(),
        null,
      );
      if (result) {
        setCertStatus(result as CertStatus);
      }
    } finally {
      setCertBusy(false);
    }
  };

  useEffect(() => {
    const handleActiveGameChange = (...args: unknown[]) => {
      const [key, isActive] = args as [string, boolean];
      if (key === gameKey) {
        setIsRunning(Boolean(isActive));
      }
    };

    const removeListener = withElectron(
      (electron) =>
        electron.ipcRenderer.on('setActiveGame', handleActiveGameChange),
      null,
    );

    return () => {
      removeListener?.();
    };
  }, [gameKey]);

  const handlePlayOrKill = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (!isExeValid) {
      navigate('/settings');
      return;
    }

    if (isRunning) {
      withElectron((electron) => {
        electron.ipcRenderer.sendMessage('close-game', gameKey);
      });
      return;
    }

    setIsRunning(true);
    const customArgs = parseCustomLaunchArgs(roguesLaunchArgs);
    withElectron((electron) => {
      electron.ipcRenderer.sendMessage('launch-game', {
        launchOptions: {
          gameId: 'atlas-rogues',
          exePath: roguesExePath,
          ip: roguesServerIp,
          name: userName,
          runAs: roguesRunAs,
          roguesUsername,
          roguesPassword,
          customArgs,
        },
      });
    });
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, mx: 'auto' }}>
      {/* Hero Banner */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, md: 4 },
          mb: 3,
          borderRadius: '18px',
          position: 'relative',
          overflow: 'hidden',
          background:
            'linear-gradient(135deg, rgba(191, 54, 12, 0.35) 0%, rgba(255, 111, 0, 0.22) 50%, rgba(18, 18, 24, 0.92) 100%)',
          border: '1px solid rgba(255, 152, 0, 0.28)',
          boxShadow: '0 12px 36px rgba(0, 0, 0, 0.35)',
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={3}
        >
          <Box>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 800,
                letterSpacing: '0.8px',
                mb: 1,
                background:
                  'linear-gradient(135deg, #ffffff 0%, #ffcc80 65%, #ff8a65 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              {t('games.atlasRogues', 'Atlas Rogues')}
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            {isElectron && (
              <Button
                variant="contained"
                size="large"
                startIcon={
                  isRunning ? <StopCircleIcon /> : <SportsEsportsIcon />
                }
                onClick={handlePlayOrKill}
                sx={{
                  px: 3,
                  py: 1.4,
                  borderRadius: '12px',
                  fontWeight: 700,
                  textTransform: 'none',
                  background: isRunning
                    ? 'linear-gradient(135deg, #f44336 0%, #c62828 100%)'
                    : 'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
                  boxShadow: isRunning
                    ? '0 6px 20px rgba(244, 67, 54, 0.4)'
                    : '0 6px 20px rgba(255, 111, 0, 0.4)',
                  '&:hover': {
                    transform: 'translateY(-2px)',
                    background: isRunning
                      ? 'linear-gradient(135deg, #ef5350 0%, #d32f2f 100%)'
                      : 'linear-gradient(135deg, #ef6c00 0%, #ffa726 100%)',
                  },
                }}
              >
                {(() => {
                  if (isRunning) {
                    return t('rogues.kill', 'Kill Atlas Rogues');
                  }
                  if (isExeValid) {
                    return t('rogues.play', 'Play Atlas Rogues');
                  }
                  return t('rogues.configureNow', 'Configure Game');
                })()}
              </Button>
            )}

            <Button
              variant="outlined"
              size="large"
              startIcon={<SettingsIcon />}
              onClick={() => navigate('/settings')}
              sx={{
                px: 2.5,
                py: 1.4,
                borderRadius: '12px',
                fontWeight: 600,
                textTransform: 'none',
                borderColor: 'rgba(255, 183, 77, 0.45)',
                color: '#ffe0b2',
                '&:hover': {
                  borderColor: '#ff9800',
                  background: 'rgba(255, 152, 0, 0.1)',
                },
              }}
            >
              {t('menuOptions.settings', 'Settings')}
            </Button>

            {isElectron && (
              <Button
                variant="outlined"
                size="large"
                startIcon={<TextSnippetIcon />}
                onClick={() => navigate('/rogues/logs')}
                sx={{
                  px: 2.5,
                  py: 1.4,
                  borderRadius: '12px',
                  fontWeight: 600,
                  textTransform: 'none',
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                  color: 'rgba(255, 255, 255, 0.9)',
                  '&:hover': {
                    borderColor: 'rgba(255, 255, 255, 0.45)',
                    background: 'rgba(255, 255, 255, 0.06)',
                  },
                }}
              >
                {t('menuOptions.roguesLogs', 'Logs & Saves')}
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      {isElectron && certStatus?.supported && !certStatus.installed && (
        <Alert
          severity="warning"
          action={
            <Button
              color="inherit"
              size="small"
              variant="outlined"
              disabled={certBusy}
              startIcon={
                certBusy ? <CircularProgress size={14} color="inherit" /> : null
              }
              onClick={handleInstallCert}
              sx={{ textTransform: 'none', fontWeight: 700 }}
            >
              {certBusy
                ? t('rogues.cert.installing', 'Installing...')
                : t('rogues.cert.installButton', 'Install Certificate')}
            </Button>
          }
          sx={{ mb: 3, borderRadius: '12px' }}
        >
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {t(
              'rogues.cert.requiredBanner',
              'Atlas Rogues requires trusting the server TLS certificate (atlasrogues.cer) once on your PC.',
            )}
          </Typography>
          {certStatus.error && (
            <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
              {certStatus.error}
            </Typography>
          )}
        </Alert>
      )}

      {isElectron && certStatus && !certStatus.supported && (
        <Alert
          severity="info"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() =>
                withElectron((electron) =>
                  electron.ipcRenderer.sendMessage(
                    'openUrl',
                    certStatus.certUrl,
                  ),
                )
              }
              sx={{ textTransform: 'none' }}
            >
              {t('rogues.cert.downloadManual', 'Download .cer')}
            </Button>
          }
          sx={{ mb: 3, borderRadius: '12px' }}
        >
          {t(
            'rogues.cert.linuxNote',
            'Atlas Rogues requires trusting atlasrogues.cer in your system/Wine certificate store.',
          )}
        </Alert>
      )}

      {isElectron && !isExeValid && (
        <Alert
          severity="info"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => navigate('/settings')}
            >
              {t('rogues.openSettings', 'Open Settings')}
            </Button>
          }
          sx={{ mb: 3, borderRadius: '12px' }}
        >
          {t(
            'rogues.setupHint',
            'Select your Atlas Rogues executable in Settings to enable launching from the top bar.',
          )}
        </Alert>
      )}
    </Box>
  );
}
