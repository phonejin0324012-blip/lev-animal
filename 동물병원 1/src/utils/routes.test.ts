import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAdminMenuPath,
  getDocumentTitle,
  getPublicPagePath,
  getStaffMenuPath,
  INTERNAL_LOGIN_PATH,
  parseRoutePath,
} from './routes';

test('parseRoutePath resolves all public pages and normalizes trailing slashes/case', () => {
  assert.deepEqual(parseRoutePath('/'), { section: 'public', page: 'home' });
  assert.deepEqual(parseRoutePath('/protection'), { section: 'public', page: 'protection' });
  assert.deepEqual(parseRoutePath('/HOSPITAL/'), { section: 'public', page: 'hospital' });
  assert.deepEqual(parseRoutePath('/funeral?ref=1'), { section: 'public', page: 'funeral' });
  assert.deepEqual(parseRoutePath('/about'), { section: 'public', page: 'about' });
  assert.deepEqual(parseRoutePath('/unknown-page'), { section: 'public', page: 'home' });
});

test('parseRoutePath resolves internal login, admin, and staff routes', () => {
  assert.deepEqual(parseRoutePath(INTERNAL_LOGIN_PATH), { section: 'internal-login' });
  assert.deepEqual(parseRoutePath('/login'), { section: 'internal-login' });
  assert.deepEqual(parseRoutePath('/admin'), { section: 'admin', menu: 'animals' });
  assert.deepEqual(parseRoutePath('/admin/staff'), { section: 'admin', menu: 'staff' });
  assert.deepEqual(parseRoutePath('/admin/monitor'), { section: 'admin', menu: 'monitor' });
  assert.deepEqual(parseRoutePath('/superadmin'), { section: 'admin', menu: 'animals' });
  assert.deepEqual(parseRoutePath('/superadmin/monitor'), { section: 'admin', menu: 'monitor' });
  assert.deepEqual(parseRoutePath('/admin/worklogs'), { section: 'admin', menu: 'worklogs' });
  assert.deepEqual(parseRoutePath('/admin/invalid'), { section: 'admin', menu: 'animals' });
  assert.deepEqual(parseRoutePath('/staff'), { section: 'staff', menu: 'animals' });
  assert.deepEqual(parseRoutePath('/staff/patients'), { section: 'staff', menu: 'patients' });
  assert.deepEqual(parseRoutePath('/staff/funerals'), { section: 'staff', menu: 'funerals' });
  assert.deepEqual(parseRoutePath('/staff/chat'), { section: 'staff', menu: 'chat' });
  assert.deepEqual(parseRoutePath('/staff/meeting'), { section: 'staff', menu: 'meeting' });
  assert.deepEqual(parseRoutePath('/admin/meeting'), { section: 'admin', menu: 'meeting' });
  assert.deepEqual(parseRoutePath('/meeting?room=abc'), { section: 'meeting' });
});

test('path builders and document titles match each section', () => {
  assert.equal(getPublicPagePath('hospital'), '/hospital');
  assert.equal(getAdminMenuPath('staff'), '/admin/staff');
  assert.equal(getAdminMenuPath('monitor'), '/admin/monitor');
  assert.equal(getAdminMenuPath('meeting'), '/admin/meeting');
  assert.equal(getStaffMenuPath('worklogs'), '/staff/worklogs');
  assert.equal(getStaffMenuPath('meeting'), '/staff/meeting');
  assert.equal(getDocumentTitle({ section: 'public', page: 'funeral' }), '장례서비스 | 리브 동물센터');
  assert.equal(getDocumentTitle({ section: 'internal-login' }), '업무시스템 로그인 | 리브 동물센터');
  assert.equal(getDocumentTitle({ section: 'meeting' }), '실시간 회의실 | 리브 동물센터');
  assert.equal(getDocumentTitle({ section: 'admin', menu: 'animals' }), '동물 관리 | 리브 동물센터 슈퍼 관리자');
  assert.equal(getDocumentTitle({ section: 'admin', menu: 'monitor' }), '실시간 화면 모니터링 | 리브 동물센터 슈퍼 관리자');
  assert.equal(getDocumentTitle({ section: 'staff', menu: 'chat' }), '직원채팅 | 리브 동물센터 업무시스템');
});
