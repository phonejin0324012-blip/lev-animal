import React, { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InternalLogin } from './components/InternalLogin';
import { MeetingRoomPage } from './components/MeetingRoomPage';
import { PublicWebsite } from './components/PublicWebsite';
import { StaffDashboard } from './components/StaffDashboard';
import type { AdminMenu, InternalUserSession, PublicPage, StaffMenu } from './types/center';
import {
  getAdminMenuPath,
  getDocumentTitle,
  getPublicPagePath,
  getStaffMenuPath,
  INTERNAL_LOGIN_PATH,
  parseRoutePath,
  type ParsedRoute,
} from './utils/routes';

function navigateBrowser(path: string, replace = false): void {
  if (window.location.pathname === path) return;
  if (replace) {
    window.history.replaceState(null, '', path);
  } else {
    window.history.pushState(null, '', path);
  }
}

export default function App() {
  const [route, setRoute] = useState<ParsedRoute>(() => parseRoutePath(window.location.pathname));
  const [session, setSession] = useState<InternalUserSession | null>(null);
  const [pendingAdminMenu, setPendingAdminMenu] = useState<AdminMenu>('animals');
  const [pendingStaffMenu, setPendingStaffMenu] = useState<StaffMenu>('animals');

  const syncRoute = useCallback((nextRoute: ParsedRoute, path: string, replace = false) => {
    setRoute(nextRoute);
    navigateBrowser(path, replace);
    document.title = getDocumentTitle(nextRoute);
  }, []);

  useEffect(() => {
    const initial = parseRoutePath(window.location.pathname);
    if (initial.section === 'admin') {
      setPendingAdminMenu(initial.menu);
    } else if (initial.section === 'staff') {
      setPendingStaffMenu(initial.menu);
    }
    const effectiveTitleRoute: ParsedRoute =
      !session && (initial.section === 'admin' || initial.section === 'staff')
        ? { section: 'internal-login' }
        : initial;
    document.title = getDocumentTitle(effectiveTitleRoute);

    const handlePopState = () => {
      const next = parseRoutePath(window.location.pathname);
      setRoute(next);
      const titleRoute: ParsedRoute =
        !session && (next.section === 'admin' || next.section === 'staff')
          ? { section: 'internal-login' }
          : next;
      document.title = getDocumentTitle(titleRoute);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [session]);

  const handlePublicNavigate = (page: PublicPage) => {
    syncRoute({ section: 'public', page }, getPublicPagePath(page));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openInternal = () => {
    if (session?.role === 'superadmin') {
      syncRoute({ section: 'admin', menu: 'animals' }, getAdminMenuPath('animals'));
    } else if (session?.role === 'admin' || session?.role === 'staff') {
      syncRoute({ section: 'staff', menu: 'animals' }, getStaffMenuPath('animals'));
    } else {
      syncRoute({ section: 'internal-login' }, INTERNAL_LOGIN_PATH);
    }
    window.scrollTo({ top: 0 });
  };

  const backToPublic = () => {
    syncRoute({ section: 'public', page: 'home' }, getPublicPagePath('home'));
    window.scrollTo({ top: 0 });
  };

  const handleLoginSuccess = (nextSession: InternalUserSession) => {
    setSession(nextSession);
    if (nextSession.role === 'superadmin') {
      const targetMenu = route.section === 'admin' ? route.menu : pendingAdminMenu;
      syncRoute({ section: 'admin', menu: targetMenu }, getAdminMenuPath(targetMenu));
    } else {
      const targetMenu = route.section === 'staff' ? route.menu : pendingStaffMenu;
      syncRoute({ section: 'staff', menu: targetMenu }, getStaffMenuPath(targetMenu));
    }
    window.scrollTo({ top: 0 });
  };

  const handleLogout = () => {
    setSession(null);
    setPendingAdminMenu('animals');
    setPendingStaffMenu('animals');
    syncRoute({ section: 'internal-login' }, INTERNAL_LOGIN_PATH);
  };

  const handleAdminMenuChange = (menu: AdminMenu) => {
    syncRoute({ section: 'admin', menu }, getAdminMenuPath(menu));
    window.scrollTo({ top: 0 });
  };

  const handleStaffMenuChange = (menu: StaffMenu) => {
    syncRoute({ section: 'staff', menu }, getStaffMenuPath(menu));
    window.scrollTo({ top: 0 });
  };

  const handleOpenInlineMeeting = (url: string) => {
    window.history.pushState(null, '', url);
    const next = { section: 'meeting' } as const;
    setRoute(next);
    document.title = getDocumentTitle(next);
    window.scrollTo({ top: 0 });
  };

  const handleExitMeeting = () => {
    if (session?.role === 'superadmin') {
      syncRoute({ section: 'admin', menu: 'meeting' }, getAdminMenuPath('meeting'));
    } else if (session) {
      syncRoute({ section: 'staff', menu: 'meeting' }, getStaffMenuPath('meeting'));
    } else {
      syncRoute({ section: 'internal-login' }, INTERNAL_LOGIN_PATH);
    }
  };

  const isInternalRoute =
    route.section === 'internal-login' || route.section === 'admin' || route.section === 'staff';

  return (
    <ErrorBoundary>
      {route.section === 'meeting' ? (
        <MeetingRoomPage onExit={handleExitMeeting} />
      ) : !isInternalRoute ? (
        <PublicWebsite
          activePage={route.section === 'public' ? route.page : 'home'}
          onNavigate={handlePublicNavigate}
          onOpenInternal={openInternal}
        />
      ) : !session ? (
        <InternalLogin
          onLoginSuccess={handleLoginSuccess}
          onBackToPublic={backToPublic}
        />
      ) : session.role === 'superadmin' ? (
        <AdminDashboard
          session={session}
          activeMenu={route.section === 'admin' ? route.menu : 'animals'}
          onMenuChange={handleAdminMenuChange}
          onOpenInlineMeeting={handleOpenInlineMeeting}
          onLogout={handleLogout}
          onBackToPublic={backToPublic}
        />
      ) : (
        <StaffDashboard
          session={session}
          activeMenu={route.section === 'staff' ? route.menu : 'animals'}
          onMenuChange={handleStaffMenuChange}
          onOpenInlineMeeting={handleOpenInlineMeeting}
          onLogout={handleLogout}
          onBackToPublic={backToPublic}
        />
      )}
    </ErrorBoundary>
  );
}
