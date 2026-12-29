/**
 * @fileoverview Looking For Group (LFG) panel for Atlas Rogues.
 * Persists LFG listings via the Strapi `rogues-lfgs` collection and lets players
 * form squads, bump/close posts, and optionally link a live co-op session for 1-click launch.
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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import LinkIcon from '@mui/icons-material/Link';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import RefreshIcon from '@mui/icons-material/Refresh';
import UpdateIcon from '@mui/icons-material/Update';
import { useTranslation } from 'react-i18next';
import { extractRoguesSessionId, RoguesCoopSession } from 'renderer/lib/Evos';
import {
  attachSessionToRoguesLfg,
  bumpRoguesLfg,
  createRoguesLfg,
  deleteRoguesLfg,
  fetchActiveRoguesLfgs,
  joinRoguesLfg,
  leaveRoguesLfg,
  ROGUES_LFG_MAX_PLAYERS,
  RoguesLfgEntry,
} from 'renderer/lib/roguesLfgApi';

function formatRemainingTime(expiresAt: string): string {
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(1, Math.ceil((ts - Date.now()) / 60000));
  if (diffMin < 60) return `${diffMin}m`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

interface RoguesLfgPanelProps {
  currentHandle: string;
  roguesUsername: string;
  activeSessions: RoguesCoopSession[];
  isElectron: boolean;
  isExeValid: boolean;
  isRunning: boolean;
  onLaunchSessionId: (sessionId: string) => void;
}

export default function RoguesLfgPanel({
  currentHandle,
  roguesUsername,
  activeSessions,
  isElectron,
  isExeValid,
  isRunning,
  onLaunchSessionId,
}: RoguesLfgPanelProps): React.ReactElement {
  const { t } = useTranslation();

  const [entries, setEntries] = useState<RoguesLfgEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Create dialog state
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Link-session menu state for existing host LFG posts
  const [linkMenuAnchor, setLinkMenuAnchor] = useState<HTMLElement | null>(
    null,
  );
  const [linkTargetLfgId, setLinkTargetLfgId] = useState<number | null>(null);

  const loadListings = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    const result = await fetchActiveRoguesLfgs();
    if (result.error) {
      setErrorMsg(result.error);
    } else {
      setEntries(result.items);
      setErrorMsg(null);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadListings(true);
    const intervalId = setInterval(() => {
      loadListings(false);
    }, 20000);
    return () => clearInterval(intervalId);
  }, [loadListings]);

  const userHasActivePost = entries.some(
    (item) => item.host.toLowerCase() === currentHandle.toLowerCase(),
  );
  const openCount = entries.filter((item) => item.status === 'open').length;

  const handleOpenCreateDialog = () => {
    setActionError(null);
    setTitle('');
    setSelectedSessionId('');
    setDialogOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !currentHandle) return;

    setSubmitting(true);
    setActionError(null);
    const result = await createRoguesLfg({
      host: currentHandle,
      roguesUser: roguesUsername,
      title: title.trim(),
      sessionId: selectedSessionId,
    });
    setSubmitting(false);

    if (result.error) {
      setActionError(result.error);
      return;
    }

    setDialogOpen(false);
    loadListings(false);
  };

  const handleJoin = async (entry: RoguesLfgEntry) => {
    setBusyId(entry.id);
    setActionError(null);
    const result = await joinRoguesLfg(entry, currentHandle);
    setBusyId(null);
    if (result.error) {
      setActionError(result.error);
    }
    loadListings(false);
  };

  const handleLeave = async (entry: RoguesLfgEntry) => {
    setBusyId(entry.id);
    setActionError(null);
    const result = await leaveRoguesLfg(entry, currentHandle);
    setBusyId(null);
    if (result.error) {
      setActionError(result.error);
    }
    loadListings(false);
  };

  const handleBump = async (lfgId: number) => {
    setBusyId(lfgId);
    setActionError(null);
    const result = await bumpRoguesLfg(lfgId);
    setBusyId(null);
    if (result.error) {
      setActionError(result.error);
    }
    loadListings(false);
  };

  const handleDelete = async (lfgId: number) => {
    setBusyId(lfgId);
    setActionError(null);
    const result = await deleteRoguesLfg(lfgId);
    setBusyId(null);
    if (result.error) {
      setActionError(result.error);
    }
    loadListings(false);
  };

  const handleOpenLinkMenu = (
    event: React.MouseEvent<HTMLElement>,
    lfgId: number,
  ) => {
    setLinkMenuAnchor(event.currentTarget);
    setLinkTargetLfgId(lfgId);
  };

  const handleCloseLinkMenu = () => {
    setLinkMenuAnchor(null);
    setLinkTargetLfgId(null);
  };

  const handleAttachSession = async (sessionId: string) => {
    const targetId = linkTargetLfgId;
    handleCloseLinkMenu();
    if (targetId === null) return;

    setBusyId(targetId);
    setActionError(null);
    const result = await attachSessionToRoguesLfg(targetId, sessionId);
    setBusyId(null);
    if (result.error) {
      setActionError(result.error);
    }
    loadListings(false);
  };

  return (
    <>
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
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={1.5}
          mb={2}
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <GroupAddIcon sx={{ color: '#ffb74d' }} />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {t('rogues.lfg.title', 'Looking For Group (LFG)')}
            </Typography>
            <Chip
              size="small"
              color={openCount > 0 ? 'warning' : 'default'}
              label={t('rogues.lfg.activeCount', '{{count}} open', {
                count: openCount,
              })}
              sx={{ fontWeight: 700 }}
            />
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            <Tooltip
              title={
                userHasActivePost
                  ? t(
                      'rogues.lfg.alreadyHosting',
                      'You already have an active LFG post — close it before creating another.',
                    )
                  : ''
              }
            >
              <span>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<AddIcon />}
                  disabled={userHasActivePost || !currentHandle}
                  onClick={handleOpenCreateDialog}
                  sx={{
                    px: 2,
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
                  {t('rogues.lfg.createButton', 'Post LFG')}
                </Button>
              </span>
            </Tooltip>

            <Tooltip title={t('rogues.lfg.refresh', 'Refresh LFG board')}>
              <span>
                <IconButton
                  size="small"
                  onClick={() => loadListings(false)}
                  disabled={loading || refreshing}
                  sx={{
                    color: '#ffcc80',
                    border: '1px solid rgba(255, 183, 77, 0.25)',
                    '&:hover': {
                      background: 'rgba(255, 152, 0, 0.12)',
                    },
                  }}
                >
                  {refreshing ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <RefreshIcon fontSize="small" />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        {actionError && (
          <Alert
            severity="error"
            onClose={() => setActionError(null)}
            sx={{ mb: 2, borderRadius: '10px' }}
          >
            {actionError}
          </Alert>
        )}

        {loading && (
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            justifyContent="center"
            sx={{ py: 3 }}
          >
            <CircularProgress size={20} color="warning" />
            <Typography variant="body2" color="text.secondary">
              {t('rogues.lfg.loading', 'Loading LFG listings...')}
            </Typography>
          </Stack>
        )}

        {!loading && errorMsg && (
          <Alert
            severity="warning"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => loadListings(false)}
              >
                {t('rogues.lfg.retry', 'Retry')}
              </Button>
            }
            sx={{ borderRadius: '10px' }}
          >
            {t(
              'rogues.lfg.loadError',
              'Could not load LFG listings right now.',
            )}
          </Alert>
        )}

        {!loading && !errorMsg && entries.length === 0 && (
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
                'rogues.lfg.empty',
                'No LFG groups posted yet. Click Post LFG to start forming a squad!',
              )}
            </Typography>
          </Box>
        )}

        {!loading && !errorMsg && entries.length > 0 && (
          <Stack spacing={1.5}>
            {entries.map((entry) => {
              const isHost =
                entry.host.toLowerCase() === currentHandle.toLowerCase();
              const isMember = entry.members.some(
                (m) => m.toLowerCase() === currentHandle.toLowerCase(),
              );
              const isFull = entry.members.length >= ROGUES_LFG_MAX_PLAYERS;
              const isBusy = busyId === entry.id;
              const remaining = formatRemainingTime(entry.expiresAt);
              const hasSession = Boolean(entry.sessionId);

              let launchTooltip = '';
              if (!isExeValid) {
                launchTooltip = t(
                  'rogues.errorExe',
                  'Select your Atlas Rogues executable in Settings first',
                );
              } else if (isRunning) {
                launchTooltip = t(
                  'rogues.coop.alreadyRunning',
                  'Close Atlas Rogues before joining another session',
                );
              }

              return (
                <Paper
                  key={entry.id}
                  elevation={0}
                  sx={{
                    p: 2,
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: isHost
                      ? '1px solid rgba(255, 152, 0, 0.35)'
                      : '1px solid rgba(255, 255, 255, 0.08)',
                    transition: 'border-color 0.2s ease, background 0.2s ease',
                    '&:hover': {
                      borderColor: 'rgba(255, 152, 0, 0.45)',
                      background: 'rgba(255, 152, 0, 0.04)',
                    },
                  }}
                >
                  <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', md: 'center' }}
                    spacing={1.5}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                        mb={0.75}
                      >
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: 700 }}
                        >
                          {entry.title}
                        </Typography>
                        <Chip
                          size="small"
                          color={isFull ? 'default' : 'success'}
                          label={
                            isFull
                              ? t('rogues.lfg.full', 'Full')
                              : t('rogues.lfg.open', 'Open')
                          }
                          sx={{ fontWeight: 700, height: 22 }}
                        />
                        {hasSession && (
                          <Chip
                            size="small"
                            color="info"
                            variant="outlined"
                            icon={
                              <LinkIcon sx={{ fontSize: '14px !important' }} />
                            }
                            label={t(
                              'rogues.lfg.sessionLinked',
                              'Session Linked',
                            )}
                            sx={{ height: 22, fontWeight: 600 }}
                          />
                        )}
                      </Stack>

                      <Stack
                        direction="row"
                        spacing={0.75}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                        mb={0.75}
                      >
                        {entry.members.map((member) => {
                          const memberIsHost =
                            member.toLowerCase() === entry.host.toLowerCase();
                          return (
                            <Chip
                              key={member}
                              size="small"
                              label={
                                memberIsHost
                                  ? `${member} (${t('rogues.lfg.hostBadge', 'Host')})`
                                  : member
                              }
                              sx={{
                                height: 24,
                                fontSize: '0.75rem',
                                fontWeight: memberIsHost ? 700 : 500,
                                background: memberIsHost
                                  ? 'rgba(255, 152, 0, 0.16)'
                                  : 'rgba(255, 255, 255, 0.08)',
                                border: memberIsHost
                                  ? '1px solid rgba(255, 152, 0, 0.35)'
                                  : '1px solid rgba(255, 255, 255, 0.12)',
                              }}
                            />
                          );
                        })}
                      </Stack>

                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Typography variant="caption" color="text.secondary">
                          {t(
                            'rogues.lfg.membersCount',
                            '{{current}} / {{max}} players',
                            {
                              current: entry.members.length,
                              max: ROGUES_LFG_MAX_PLAYERS,
                            },
                          )}
                        </Typography>
                        {remaining && (
                          <Typography variant="caption" color="text.secondary">
                            •{' '}
                            {t('rogues.lfg.expiresIn', 'Expires in {{time}}', {
                              time: remaining,
                            })}
                          </Typography>
                        )}
                      </Stack>
                    </Box>

                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      flexWrap="wrap"
                      useFlexGap
                    >
                      {hasSession && entry.sessionId && (
                        <Tooltip title={launchTooltip}>
                          <span>
                            <Button
                              variant="contained"
                              size="small"
                              disabled={!isElectron || !isExeValid || isRunning}
                              startIcon={<LoginIcon />}
                              onClick={() =>
                                onLaunchSessionId(entry.sessionId as string)
                              }
                              sx={{
                                px: 2,
                                py: 0.7,
                                borderRadius: '10px',
                                fontWeight: 700,
                                textTransform: 'none',
                                background:
                                  'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
                                '&:hover': {
                                  background:
                                    'linear-gradient(135deg, #ef6c00 0%, #ffa726 100%)',
                                },
                              }}
                            >
                              {t('rogues.lfg.launchSession', 'Launch & Join')}
                            </Button>
                          </span>
                        </Tooltip>
                      )}

                      {isHost && (
                        <>
                          {activeSessions.length > 0 && (
                            <Button
                              variant="outlined"
                              size="small"
                              disabled={isBusy}
                              startIcon={<LinkIcon />}
                              onClick={(ev) => handleOpenLinkMenu(ev, entry.id)}
                              sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 600,
                              }}
                            >
                              {t('rogues.lfg.attachSession', 'Link Session')}
                            </Button>
                          )}
                          <Tooltip
                            title={t('rogues.lfg.bumpButton', 'Bump (+12h)')}
                          >
                            <span>
                              <IconButton
                                size="small"
                                disabled={isBusy}
                                onClick={() => handleBump(entry.id)}
                                sx={{
                                  color: '#ffcc80',
                                  border: '1px solid rgba(255, 183, 77, 0.25)',
                                }}
                              >
                                <UpdateIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            disabled={isBusy}
                            startIcon={<DeleteOutlineIcon />}
                            onClick={() => handleDelete(entry.id)}
                            sx={{
                              borderRadius: '10px',
                              textTransform: 'none',
                              fontWeight: 600,
                            }}
                          >
                            {t('rogues.lfg.deleteButton', 'Close')}
                          </Button>
                        </>
                      )}

                      {!isHost && isMember && (
                        <Button
                          variant="outlined"
                          color="warning"
                          size="small"
                          disabled={isBusy}
                          startIcon={<LogoutIcon />}
                          onClick={() => handleLeave(entry)}
                          sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                          }}
                        >
                          {t('rogues.lfg.leaveGroup', 'Leave Group')}
                        </Button>
                      )}

                      {!isHost && !isMember && (
                        <Button
                          variant="contained"
                          size="small"
                          disabled={isBusy || isFull || !currentHandle}
                          startIcon={<PersonAddAlt1Icon />}
                          onClick={() => handleJoin(entry)}
                          sx={{
                            px: 2,
                            py: 0.7,
                            borderRadius: '10px',
                            fontWeight: 700,
                            textTransform: 'none',
                            background:
                              'linear-gradient(135deg, #1976d2 0%, #42a5f5 100%)',
                            '&:hover': {
                              background:
                                'linear-gradient(135deg, #1e88e5 0%, #64b5f6 100%)',
                            },
                          }}
                        >
                          {t('rogues.lfg.joinGroup', 'Join Group')}
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Paper>

      {/* Link Active Session Menu */}
      <Menu
        anchorEl={linkMenuAnchor}
        open={Boolean(linkMenuAnchor)}
        onClose={handleCloseLinkMenu}
      >
        <MenuItem onClick={() => handleAttachSession('')}>
          {t('rogues.lfg.sessionNone', 'None (forming group first)')}
        </MenuItem>
        {activeSessions.map((session) => {
          const sid = extractRoguesSessionId(session);
          return (
            <MenuItem
              key={session.sessionId}
              onClick={() => handleAttachSession(sid)}
            >
              {session.host} ({session.players}/{session.maxPlayers})
            </MenuItem>
          );
        })}
      </Menu>

      {/* Create LFG Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => !submitting && setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleCreateSubmit}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {t('rogues.lfg.dialogTitle', 'Post Atlas Rogues LFG')}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label={t('rogues.lfg.titleLabel', 'Group Title / Goal')}
                placeholder={t(
                  'rogues.lfg.titlePlaceholder',
                  'e.g. Co-op Campaign Run - Need Support',
                )}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                inputProps={{ maxLength: 80 }}
                required
                fullWidth
                autoFocus
              />

              <TextField
                select
                label={t(
                  'rogues.lfg.sessionLabel',
                  'Link Active Co-op Session (Optional)',
                )}
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                fullWidth
              >
                <MenuItem value="">
                  {t('rogues.lfg.sessionNone', 'None (forming group first)')}
                </MenuItem>
                {activeSessions.map((session) => {
                  const sid = extractRoguesSessionId(session);
                  return (
                    <MenuItem key={session.sessionId} value={sid}>
                      {session.host} ({session.players}/{session.maxPlayers})
                    </MenuItem>
                  );
                })}
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={() => setDialogOpen(false)}
              disabled={submitting}
              sx={{ textTransform: 'none' }}
            >
              {t('rogues.lfg.cancel', 'Cancel')}
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={submitting || !title.trim()}
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                background: 'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
                '&:hover': {
                  background:
                    'linear-gradient(135deg, #ef6c00 0%, #ffa726 100%)',
                },
              }}
            >
              {submitting
                ? t('rogues.lfg.posting', 'Posting...')
                : t('rogues.lfg.submit', 'Post LFG')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
