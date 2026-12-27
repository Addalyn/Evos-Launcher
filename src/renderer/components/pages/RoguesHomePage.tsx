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
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import GroupsIcon from '@mui/icons-material/Groups';
import HubIcon from '@mui/icons-material/Hub';
import LockIcon from '@mui/icons-material/Lock';
import LoginIcon from '@mui/icons-material/Login';
import RefreshIcon from '@mui/icons-material/Refresh';
import SettingsIcon from '@mui/icons-material/Settings';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import StopCircleIcon from '@mui/icons-material/StopCircle';
import TextSnippetIcon from '@mui/icons-material/TextSnippet';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import EvosStore from 'renderer/lib/EvosStore';
import {
  extractRoguesSessionId,
  getRoguesCoopSessions,
  RoguesCoopSession,
} from 'renderer/lib/Evos';
import { isElectronApp, withElectron } from 'renderer/utils/electronUtils';
import {
  isValidRoguesExePath,
  parseCustomLaunchArgs,
} from '../generic/navbar/useNavbar';

function formatRelativeAge(utcString: string): string {
  const timestamp = Date.parse(utcString);
  if (Number.isNaN(timestamp)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  return `${diffHours}h ago`;
}

interface CertStatus {
  supported: boolean;
  installed: boolean;
  thumbprint?: string;
  subject?: string;
  validTo?: string;
  certUrl: string;
  error?: string;
}

interface RelayStatus {
  running: boolean;
  available: boolean;
  binaryPath: string;
  pid?: number;
  serverHost?: string;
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
  const [relayStatus, setRelayStatus] = useState<RelayStatus | null>(null);
  const [relayBusy, setRelayBusy] = useState<boolean>(false);
  const [coopSessions, setCoopSessions] = useState<RoguesCoopSession[]>([]);
  const [coopUpdatedUtc, setCoopUpdatedUtc] = useState<string | null>(null);
  const [coopLoading, setCoopLoading] = useState<boolean>(true);
  const [coopRefreshing, setCoopRefreshing] = useState<boolean>(false);
  const [coopError, setCoopError] = useState<boolean>(false);
  const [copiedSessionId, setCopiedSessionId] = useState<string | null>(null);

  const isAuthenticated =
    activeUser !== null &&
    Object.keys(activeUser).length !== 0 &&
    activeUser.token !== '';

  const userName = activeUser?.user || '';
  const gameKey = `atlas-rogues:${userName}`;
  const isExeValid = isValidRoguesExePath(roguesExePath);
  const isElectron = isElectronApp();
  const hasRelayCredentials =
    roguesUsername.trim() !== '' && roguesPassword !== '';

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

  const refreshRelayStatus = useCallback(async () => {
    if (!isElectron) return;
    const result = await withElectron(
      (electron) => electron.ipcRenderer.getRoguesRelayStatus(),
      null,
    );
    if (result) {
      setRelayStatus(result as RelayStatus);
    }
  }, [isElectron]);

  const fetchCoopSessions = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setCoopLoading(true);
    } else {
      setCoopRefreshing(true);
    }
    try {
      const response = await getRoguesCoopSessions();
      const sessions = Array.isArray(response.data?.sessions)
        ? response.data.sessions
        : [];
      setCoopSessions(sessions);
      setCoopUpdatedUtc(response.data?.updatedUtc || null);
      setCoopError(false);
    } catch {
      setCoopError(true);
    } finally {
      setCoopLoading(false);
      setCoopRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    fetchCoopSessions(true);
    const intervalId = setInterval(() => {
      fetchCoopSessions(false);
    }, 15000);
    return () => clearInterval(intervalId);
  }, [isAuthenticated, fetchCoopSessions]);

  useEffect(() => {
    if (isAuthenticated && isElectron) {
      refreshCertStatus();
      refreshRelayStatus();
    }
  }, [isAuthenticated, isElectron, refreshCertStatus, refreshRelayStatus]);

  useEffect(() => {
    const handleRelayStatusUpdate = (...args: unknown[]) => {
      const status = args[0] as RelayStatus;
      if (status) {
        setRelayStatus(status);
      }
    };

    const removeListener = withElectron(
      (electron) =>
        electron.ipcRenderer.on('rogues-relay-status', handleRelayStatusUpdate),
      null,
    );

    return () => {
      removeListener?.();
    };
  }, []);

  const handleToggleRelay = async () => {
    if (!isElectron) return;
    if (relayStatus?.running) {
      setRelayBusy(true);
      try {
        const result = await withElectron(
          (electron) => electron.ipcRenderer.stopRoguesRelay(),
          null,
        );
        if (result) {
          setRelayStatus(result as RelayStatus);
        }
      } finally {
        setRelayBusy(false);
      }
      return;
    }

    if (!hasRelayCredentials) {
      navigate('/settings');
      return;
    }

    setRelayBusy(true);
    try {
      const result = await withElectron(
        (electron) =>
          electron.ipcRenderer.startRoguesRelay({
            server: roguesServerIp,
            username: roguesUsername,
            password: roguesPassword,
            runAs: roguesRunAs,
          }),
        null,
      );
      if (result) {
        setRelayStatus(result as RelayStatus);
      }
    } finally {
      setRelayBusy(false);
    }
  };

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

  const handleJoinCoopSession = (session: RoguesCoopSession) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (!isExeValid) {
      navigate('/settings');
      return;
    }

    if (isRunning) {
      return;
    }

    const sessionId = extractRoguesSessionId(session);
    if (!sessionId) {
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
          coopSessionId: sessionId,
        },
      });
    });
  };

  const handleCopyJoinLink = async (session: RoguesCoopSession) => {
    const linkToCopy =
      session.shareLink || session.joinUrl || session.protocolUri;
    if (!linkToCopy) return;
    try {
      await navigator.clipboard.writeText(linkToCopy);
      setCopiedSessionId(session.sessionId);
      setTimeout(() => {
        setCopiedSessionId((prev) =>
          prev === session.sessionId ? null : prev,
        );
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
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

      {/* Active Co-op Sessions Card */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, md: 3 },
          mb: 3,
          borderRadius: '16px',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 152, 0, 0.2)',
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={2}
          mb={2}
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <GroupsIcon sx={{ color: '#ffb74d' }} />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {t('rogues.coop.title', 'Co-op Sessions')}
            </Typography>
            <Chip
              size="small"
              color={coopSessions.length > 0 ? 'warning' : 'default'}
              label={t('rogues.coop.activeCount', '{{count}} active', {
                count: coopSessions.length,
              })}
              sx={{ fontWeight: 700 }}
            />
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            {coopUpdatedUtc && !Number.isNaN(Date.parse(coopUpdatedUtc)) && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: { xs: 'none', sm: 'block' } }}
              >
                {t('rogues.coop.updatedAt', 'Updated {{time}}', {
                  time: new Date(coopUpdatedUtc).toLocaleTimeString(),
                })}
              </Typography>
            )}
            <Tooltip title={t('rogues.coop.refresh', 'Refresh sessions')}>
              <span>
                <IconButton
                  size="small"
                  onClick={() => fetchCoopSessions(false)}
                  disabled={coopLoading || coopRefreshing}
                  sx={{
                    color: '#ffcc80',
                    border: '1px solid rgba(255, 183, 77, 0.25)',
                    '&:hover': {
                      background: 'rgba(255, 152, 0, 0.12)',
                    },
                  }}
                >
                  {coopRefreshing ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <RefreshIcon fontSize="small" />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        {coopLoading && (
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            justifyContent="center"
            sx={{ py: 3 }}
          >
            <CircularProgress size={20} color="warning" />
            <Typography variant="body2" color="text.secondary">
              {t('rogues.coop.loading', 'Loading co-op sessions...')}
            </Typography>
          </Stack>
        )}

        {!coopLoading && coopError && (
          <Alert
            severity="warning"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => fetchCoopSessions(false)}
              >
                {t('rogues.coop.retry', 'Retry')}
              </Button>
            }
            sx={{ borderRadius: '10px' }}
          >
            {t(
              'rogues.coop.loadError',
              'Could not load co-op sessions right now.',
            )}
          </Alert>
        )}

        {!coopLoading && !coopError && coopSessions.length === 0 && (
          <Box
            sx={{
              py: 3,
              px: 2,
              textAlign: 'center',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.02)',
              border: '1px dashed rgba(255, 255, 255, 0.12)',
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {t(
                'rogues.coop.empty',
                'No active co-op sessions right now. Host a game or click refresh to check again.',
              )}
            </Typography>
          </Box>
        )}

        {!coopLoading && !coopError && coopSessions.length > 0 && (
          <Stack spacing={1.5}>
            {coopSessions.map((session) => {
              const isFull = session.players >= session.maxPlayers;
              const isOpen =
                session.status.toLowerCase() === 'open' &&
                !session.locked &&
                !isFull;
              const joinDisabled =
                !isElectron || !isExeValid || isRunning || !isOpen;
              const isCopied = copiedSessionId === session.sessionId;
              const ageLabel = formatRelativeAge(session.createdUtc);

              let joinTooltip = '';
              if (!isExeValid) {
                joinTooltip = t(
                  'rogues.errorExe',
                  'Select your Atlas Rogues executable in Settings first',
                );
              } else if (isRunning) {
                joinTooltip = t(
                  'rogues.coop.alreadyRunning',
                  'Close Atlas Rogues before joining another session',
                );
              } else if (session.locked) {
                joinTooltip = t(
                  'rogues.coop.sessionLocked',
                  'This session is locked',
                );
              } else if (isFull) {
                joinTooltip = t(
                  'rogues.coop.sessionFull',
                  'This session is full',
                );
              }

              let statusLabel = session.status;
              let statusColor: 'success' | 'warning' | 'default' = 'default';
              if (session.locked) {
                statusLabel = t('rogues.coop.locked', 'Locked');
                statusColor = 'warning';
              } else if (isFull) {
                statusLabel = t('rogues.coop.full', 'Full');
                statusColor = 'default';
              } else if (session.status.toLowerCase() === 'open') {
                statusLabel = t('rogues.coop.open', 'Open');
                statusColor = 'success';
              }

              return (
                <Paper
                  key={session.sessionId}
                  elevation={0}
                  sx={{
                    p: 2,
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    transition: 'border-color 0.2s ease, background 0.2s ease',
                    '&:hover': {
                      borderColor: 'rgba(255, 152, 0, 0.35)',
                      background: 'rgba(255, 152, 0, 0.04)',
                    },
                  }}
                >
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1.5}
                  >
                    <Box>
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                        mb={0.5}
                      >
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: 700 }}
                        >
                          {session.host}
                        </Typography>
                        <Chip
                          size="small"
                          color={statusColor}
                          icon={
                            session.locked ? (
                              <LockIcon sx={{ fontSize: '14px !important' }} />
                            ) : undefined
                          }
                          label={statusLabel}
                          sx={{ fontWeight: 700, height: 22 }}
                        />
                        {session.relayed && (
                          <Chip
                            size="small"
                            color="info"
                            variant="outlined"
                            label={t('rogues.coop.relayed', 'Relayed')}
                            sx={{ fontWeight: 600, height: 22 }}
                          />
                        )}
                      </Stack>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Typography variant="body2" color="text.secondary">
                          {t(
                            'rogues.coop.players',
                            '{{players}} / {{maxPlayers}} players',
                            {
                              players: session.players,
                              maxPlayers: session.maxPlayers,
                            },
                          )}
                        </Typography>
                        {ageLabel && (
                          <Typography variant="caption" color="text.secondary">
                            • {ageLabel}
                          </Typography>
                        )}
                      </Stack>
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center">
                      <Tooltip
                        title={
                          isCopied
                            ? t('rogues.coop.copied', 'Copied!')
                            : t('rogues.coop.copyLink', 'Copy join link')
                        }
                      >
                        <IconButton
                          size="small"
                          onClick={() => handleCopyJoinLink(session)}
                          sx={{
                            color: isCopied ? '#66bb6a' : 'text.secondary',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                          }}
                        >
                          {isCopied ? (
                            <CheckIcon fontSize="small" />
                          ) : (
                            <ContentCopyIcon fontSize="small" />
                          )}
                        </IconButton>
                      </Tooltip>

                      <Tooltip title={joinTooltip}>
                        <span>
                          <Button
                            variant="contained"
                            size="small"
                            disabled={joinDisabled}
                            startIcon={<LoginIcon />}
                            onClick={() => handleJoinCoopSession(session)}
                            sx={{
                              px: 2.25,
                              py: 0.75,
                              borderRadius: '10px',
                              fontWeight: 700,
                              textTransform: 'none',
                              background:
                                'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
                              boxShadow: '0 4px 14px rgba(255, 111, 0, 0.3)',
                              '&:hover': {
                                background:
                                  'linear-gradient(135deg, #ef6c00 0%, #ffa726 100%)',
                              },
                            }}
                          >
                            {t('rogues.coop.joinButton', 'Join')}
                          </Button>
                        </span>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Paper>

      {/* Co-op Host Relay Server Card */}
      {isElectron && (
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: '16px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: relayStatus?.running
              ? '1px solid rgba(76, 175, 80, 0.45)'
              : '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Stack
                direction="row"
                spacing={1.25}
                alignItems="center"
                mb={0.75}
              >
                <HubIcon
                  sx={{
                    color: relayStatus?.running ? '#66bb6a' : '#ffb74d',
                  }}
                />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {t('rogues.relay.title', 'Co-op Relay Server')}
                </Typography>
                <Chip
                  size="small"
                  color={relayStatus?.running ? 'success' : 'default'}
                  label={
                    relayStatus?.running
                      ? t('rogues.relay.running', 'Running')
                      : t('rogues.relay.stopped', 'Stopped')
                  }
                  sx={{ fontWeight: 700 }}
                />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t(
                  'rogues.relay.description',
                  'Host Atlas Rogues co-op sessions without port forwarding. Only the player hosting the co-op game should run this — players joining do NOT need it.',
                )}
              </Typography>
            </Box>

            <Button
              variant="contained"
              size="large"
              disabled={
                relayBusy ||
                (relayStatus !== null && !relayStatus.available) ||
                (!relayStatus?.running && !hasRelayCredentials)
              }
              onClick={handleToggleRelay}
              sx={{
                px: 3,
                py: 1.25,
                borderRadius: '12px',
                fontWeight: 700,
                textTransform: 'none',
                whiteSpace: 'nowrap',
                background: relayStatus?.running
                  ? 'linear-gradient(135deg, #f44336 0%, #c62828 100%)'
                  : 'linear-gradient(135deg, #1976d2 0%, #42a5f5 100%)',
                boxShadow: relayStatus?.running
                  ? '0 4px 16px rgba(244, 67, 54, 0.35)'
                  : '0 4px 16px rgba(25, 118, 210, 0.35)',
                '&:hover': {
                  background: relayStatus?.running
                    ? 'linear-gradient(135deg, #ef5350 0%, #d32f2f 100%)'
                    : 'linear-gradient(135deg, #1e88e5 0%, #64b5f6 100%)',
                },
              }}
            >
              {relayStatus?.running
                ? t('rogues.relay.stopButton', 'Stop Relay Server')
                : t('rogues.relay.startButton', 'Start Co-op Relay')}
            </Button>
          </Stack>

          {!hasRelayCredentials && (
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
              sx={{ mt: 2, borderRadius: '10px' }}
            >
              {t(
                'rogues.relay.missingCreds',
                'Enter your Atlas Rogues Username and Password in Settings to start the Co-op Relay Server.',
              )}
            </Alert>
          )}

          {relayStatus && !relayStatus.available && (
            <Alert severity="warning" sx={{ mt: 2, borderRadius: '10px' }}>
              {t(
                'rogues.relay.missingBinary',
                'AtlasRoguesServer.exe was not found in assets/rogues-server.',
              )}
            </Alert>
          )}

          {relayStatus?.error && relayStatus.available && (
            <Alert severity="error" sx={{ mt: 2, borderRadius: '10px' }}>
              {relayStatus.error}
            </Alert>
          )}
        </Paper>
      )}
    </Box>
  );
}
