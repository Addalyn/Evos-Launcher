/**
 * @fileoverview Simple user badge component for non-Atlas-Reactor games (e.g. Atlas Rogues)
 * Displays the logged-in user's handle/username without Atlas Reactor Player banners or lobby APIs,
 * while preserving multi-account switching, adding accounts, and logging out.
 *
 * @author Evos Launcher Team
 */

import React, { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Divider,
  ListItemIcon,
  ListSubheader,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import { useTranslation } from 'react-i18next';
import type { AuthUser } from 'renderer/lib/EvosStore';

interface SimpleUserBadgeProps {
  /** Currently active authenticated user */
  activeUser: AuthUser | null;
  /** All saved authenticated users */
  authenticatedUsers: AuthUser[];
  /** Whether downloads are in progress */
  isDownloading: boolean;
  /** Switch to a user by username */
  onSwitchUserByName: (username: string) => void;
  /** Navigate to add account page */
  onAddUser: () => void;
  /** Log out the active user */
  onLogout: () => void;
}

/**
 * Simple username/handle badge with account dropdown for Atlas Rogues.
 * Does not render Atlas Reactor Player cards or query Atlas Reactor player status.
 */
export default function SimpleUserBadge({
  activeUser,
  authenticatedUsers,
  isDownloading,
  onSwitchUserByName,
  onAddUser,
  onLogout,
}: SimpleUserBadgeProps): React.ReactElement | null {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  if (!activeUser) return null;

  const displayName = activeUser.handle || activeUser.user;
  const initial = displayName.charAt(0).toUpperCase();

  const handleOpen = (event: React.MouseEvent<HTMLElement>) => {
    if (!isDownloading) {
      setAnchorEl(event.currentTarget);
    }
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <Box sx={{ '-webkit-app-region': 'no-drag' }}>
      <Button
        onClick={handleOpen}
        disabled={isDownloading}
        endIcon={<KeyboardArrowDownIcon />}
        sx={{
          textTransform: 'none',
          borderRadius: '12px',
          px: 1.5,
          py: 0.75,
          height: '46px',
          color: '#ffffff',
          background: 'rgba(255, 152, 0, 0.12)',
          border: '1px solid rgba(255, 152, 0, 0.3)',
          backdropFilter: 'blur(10px)',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            background: 'rgba(255, 152, 0, 0.22)',
            borderColor: 'rgba(255, 152, 0, 0.55)',
          },
        }}
      >
        <Avatar
          sx={{
            width: 28,
            height: 28,
            mr: 1,
            fontSize: '0.85rem',
            fontWeight: 700,
            background: 'linear-gradient(135deg, #d84315 0%, #ff9800 100%)',
            color: '#ffffff',
          }}
        >
          {initial}
        </Avatar>
        <Typography
          variant="body2"
          sx={{
            fontWeight: 600,
            maxWidth: 160,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            display: { xs: 'none', sm: 'block' },
          }}
        >
          {displayName}
        </Typography>
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: {
            mt: 1,
            minWidth: 220,
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          },
        }}
      >
        <ListSubheader sx={{ lineHeight: '32px' }}>
          {t('accounts')}
        </ListSubheader>
        {authenticatedUsers.map((user) => {
          const isCurrent = user.user === activeUser.user;
          return (
            <MenuItem
              key={user.user}
              selected={isCurrent}
              onClick={() => {
                handleClose();
                onSwitchUserByName(user.user);
              }}
            >
              <ListItemIcon sx={{ minWidth: 32 }}>
                {isCurrent ? (
                  <CheckIcon fontSize="small" color="warning" />
                ) : (
                  <Avatar
                    sx={{
                      width: 22,
                      height: 22,
                      fontSize: '0.7rem',
                      bgcolor: 'rgba(255, 152, 0, 0.35)',
                    }}
                  >
                    {(user.handle || user.user).charAt(0).toUpperCase()}
                  </Avatar>
                )}
              </ListItemIcon>
              <Typography variant="body2" noWrap>
                {user.handle || user.user}
              </Typography>
            </MenuItem>
          );
        })}

        <Divider sx={{ my: 0.5 }} />
        <ListSubheader sx={{ lineHeight: '32px' }}>
          {t('actions')}
        </ListSubheader>
        <MenuItem
          onClick={() => {
            handleClose();
            onAddUser();
          }}
        >
          <ListItemIcon sx={{ minWidth: 32 }}>
            <PersonAddIcon fontSize="small" />
          </ListItemIcon>
          {t('addAccount')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleClose();
            onLogout();
          }}
        >
          <ListItemIcon sx={{ minWidth: 32 }}>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          {t('logout')}
        </MenuItem>
      </Menu>
    </Box>
  );
}
