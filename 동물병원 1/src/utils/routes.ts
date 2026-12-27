import type { AdminMenu, PublicPage, StaffMenu } from '../types/center';

export type ParsedRoute =
  | { section: 'public'; page: PublicPage }
  | { section: 'internal-login'; intendedRole?: 'admin' | 'staff'; intendedMenu?: AdminMenu | StaffMenu }
  | { section: 'admin'; menu: AdminMenu }
  | { section: 'staff'; menu: StaffMenu }
  | { section: 'meeting' };

export const PUBLIC_PAGE_PATHS: Record<PublicPage, string> = {
  home: '/',
  protection: '/protection',
  hospital: '/hospital',
  funeral: '/funeral',
  about: '/about',
};

export const ADMIN_MENU_PATHS: Record<AdminMenu, string> = {
  animals: '/admin/animals',
  staff: '/admin/staff',
  monitor: '/admin/monitor',
  patients: '/admin/patients',
  worklogs: '/admin/worklogs',
  funerals: '/admin/funerals',
  chat: '/admin/chat',
  meeting: '/admin/meeting',
};

export const STAFF_MENU_PATHS: Record<StaffMenu, string> = {
  animals: '/staff/animals',
  patients: '/staff/patients',
  worklogs: '/staff/worklogs',
  funerals: '/staff/funerals',
  chat: '/staff/chat',
  meeting: '/staff/meeting',
};

export const INTERNAL_LOGIN_PATH = '/internal';

const PUBLIC_TITLES: Record<PublicPage, string> = {
  home: '리브 동물센터 | 동물보호 · 리브 동물병원 · 장례서비스',
  protection: '동물보호 | 리브 동물센터',
  hospital: '리브 동물병원 | 리브 동물센터',
  funeral: '장례서비스 | 리브 동물센터',
  about: '센터안내 | 리브 동물센터',
};

const ADMIN_TITLES: Record<AdminMenu, string> = {
  animals: '동물 관리 | 리브 동물센터 슈퍼 관리자',
  staff: '직원 및 어드민 관리 | 리브 동물센터 슈퍼 관리자',
  monitor: '실시간 화면 모니터링 | 리브 동물센터 슈퍼 관리자',
  patients: '환자현황 | 리브 동물센터 슈퍼 관리자',
  worklogs: '근무일지 | 리브 동물센터 슈퍼 관리자',
  funerals: '장례관리 | 리브 동물센터 슈퍼 관리자',
  chat: '직원채팅 | 리브 동물센터 슈퍼 관리자',
  meeting: '화상 회의 | 리브 동물센터 슈퍼 관리자',
};

const STAFF_TITLES: Record<StaffMenu, string> = {
  animals: '동물현황 | 리브 동물센터 업무시스템',
  patients: '환자현황 | 리브 동물센터 업무시스템',
  worklogs: '근무일지 | 리브 동물센터 업무시스템',
  funerals: '장례관리 | 리브 동물센터 업무시스템',
  chat: '직원채팅 | 리브 동물센터 업무시스템',
  meeting: '회의 | 리브 동물센터 업무시스템',
};

function normalizePath(rawPath: string): string {
  const withoutQuery = rawPath.split('?')[0]?.split('#')[0] ?? '/';
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/').trim();
  if (!collapsed || collapsed === '/') return '/';
  return collapsed.endsWith('/') ? collapsed.slice(0, -1).toLowerCase() : collapsed.toLowerCase();
}

export function parseRoutePath(rawPath: string): ParsedRoute {
  const path = normalizePath(rawPath);

  if (path === '/') return { section: 'public', page: 'home' };
  if (path === '/protection') return { section: 'public', page: 'protection' };
  if (path === '/hospital') return { section: 'public', page: 'hospital' };
  if (path === '/funeral') return { section: 'public', page: 'funeral' };
  if (path === '/about') return { section: 'public', page: 'about' };

  if (path === '/meeting') {
    return { section: 'meeting' };
  }

  if (path === '/internal' || path === '/login') {
    return { section: 'internal-login' };
  }

  if (path === '/admin' || path === '/superadmin') {
    return { section: 'admin', menu: 'animals' };
  }
  if (path.startsWith('/admin/')) {
    const slug = path.slice('/admin/'.length);
    if (slug in ADMIN_MENU_PATHS) {
      return { section: 'admin', menu: slug as AdminMenu };
    }
    return { section: 'admin', menu: 'animals' };
  }
  if (path.startsWith('/superadmin/')) {
    const slug = path.slice('/superadmin/'.length);
    if (slug in ADMIN_MENU_PATHS) {
      return { section: 'admin', menu: slug as AdminMenu };
    }
    return { section: 'admin', menu: 'animals' };
  }

  if (path === '/staff') {
    return { section: 'staff', menu: 'animals' };
  }
  if (path.startsWith('/staff/')) {
    const slug = path.slice('/staff/'.length);
    if (slug in STAFF_MENU_PATHS) {
      return { section: 'staff', menu: slug as StaffMenu };
    }
    return { section: 'staff', menu: 'animals' };
  }

  return { section: 'public', page: 'home' };
}

export function getPublicPagePath(page: PublicPage): string {
  return PUBLIC_PAGE_PATHS[page];
}

export function getAdminMenuPath(menu: AdminMenu): string {
  return ADMIN_MENU_PATHS[menu];
}

export function getStaffMenuPath(menu: StaffMenu): string {
  return STAFF_MENU_PATHS[menu];
}

export function getDocumentTitle(route: ParsedRoute): string {
  if (route.section === 'public') return PUBLIC_TITLES[route.page];
  if (route.section === 'meeting') return '실시간 회의실 | 리브 동물센터';
  if (route.section === 'internal-login') return '업무시스템 로그인 | 리브 동물센터';
  if (route.section === 'admin') return ADMIN_TITLES[route.menu];
  return STAFF_TITLES[route.menu];
}
