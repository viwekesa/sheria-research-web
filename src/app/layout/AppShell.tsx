import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import GavelIcon from '@mui/icons-material/Gavel';
import HistoryIcon from '@mui/icons-material/History';
import QuestionAnswerIcon from '@mui/icons-material/QuestionAnswer';
import type { ReactElement } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useMe } from '@/auth/useMe';
import type { Role } from './RoleGuard';

interface NavItem {
  to: string;
  label: string;
  icon: ReactElement;
  roles?: Role[];
}

const NAV: NavItem[] = [
  { to: '/', label: 'Ask', icon: <QuestionAnswerIcon /> },
  { to: '/history', label: 'History', icon: <HistoryIcon /> },
  { to: '/cases', label: 'Case search', icon: <GavelIcon /> },
  { to: '/admin', label: 'Admin', icon: <AdminPanelSettingsIcon />, roles: ['admin'] },
  { to: '/audit', label: 'Audit', icon: <FactCheckIcon />, roles: ['compliance'] },
];

export function AppShell() {
  const me = useMe();
  const auth = useAuth();
  const role = me.data?.role;
  const items = NAV.filter((n) => !n.roles || (role !== undefined && n.roles.includes(role)));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Box
        component="a"
        href="#main"
        sx={{
          position: 'absolute',
          left: -9999,
          '&:focus': { left: 8, top: 8, zIndex: 2000, bgcolor: 'background.paper', p: 1 },
        }}
      >
        Skip to content
      </Box>
      <AppBar position="static" color="primary" component="header">
        <Toolbar>
          <Typography variant="h1" component="h1" sx={{ fontSize: '1.2rem', flexGrow: 1 }}>
            Sheria Research
          </Typography>
          {me.data && (
            <Chip
              label={`${me.data.name} · ${me.data.firm.name}`}
              sx={{ bgcolor: 'background.paper' }}
            />
          )}
          {auth.mode === 'oidc' && (
            <Button color="inherit" onClick={auth.signOut} sx={{ ml: 2 }}>
              Sign out
            </Button>
          )}
        </Toolbar>
      </AppBar>
      <Box sx={{ display: 'flex', flexGrow: 1 }}>
        <Box
          component="nav"
          aria-label="Main"
          sx={{
            width: 220,
            flexShrink: 0,
            borderRight: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <List>
            {items.map((item) => (
              <ListItem key={item.to} disablePadding>
                <ListItemButton component={NavLink} to={item.to} end={item.to === '/'}>
                  <ListItemIcon>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>
        <Container component="main" id="main" maxWidth="lg" sx={{ py: 3 }} tabIndex={-1}>
          <Outlet />
        </Container>
      </Box>
    </Box>
  );
}
