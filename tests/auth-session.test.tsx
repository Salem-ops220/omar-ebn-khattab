import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AuthClient from '@/components/auth/AuthClient';
import NavbarClient from '@/components/layout/NavbarClient';
import AdminDashboardClient from '@/components/tools/AdminDashboardClient';
import {
  getCurrentUserProfile,
  fetchAllProfilesFromSupabase,
  saveSupabaseCredentialsToBrowser,
  signOutUser,
} from '@/lib/supabase';

const SESSION_KEY = 'omar_school_supabase_session_v1';
const user = {
  id: 'same-account',
  email: 'admin@example.test',
  user_metadata: { full_name: 'School Admin', role: 'admin' },
};
const adminRow = { id: user.id, email: user.email, full_name: 'School Admin', role: 'admin' };
const originalFetch = globalThis.fetch;

function response(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function jwt(expiresInSeconds: number): string {
  return `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + expiresInSeconds }))}.signature`;
}

function saveSession(accessToken = 'old-access', refreshToken = 'old-refresh') {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ accessToken, refreshToken, user }));
}

function rotatedSession() {
  return { access_token: jwt(3600), refresh_token: 'rotated-refresh', user };
}

beforeEach(() => {
  window.localStorage.clear();
  saveSupabaseCredentialsToBrowser('https://mock-project.supabase.co', 'mock-publishable-key');
  window.history.replaceState({}, '', '/login');
});

afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('Account role recovery across browser sessions', () => {
  it('recovers an admin after an expired-token 401 instead of inventing a student role', async () => {
    saveSession();
    const rotated = rotatedSession();
    const fetchSpy = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('grant_type=refresh_token')) return response(rotated);
      const token = (init?.headers as Record<string, string>).Authorization;
      return token === 'Bearer old-access' ? response({ message: 'JWT expired' }, 401) : response([adminRow]);
    });
    globalThis.fetch = fetchSpy as typeof fetch;

    expect(await getCurrentUserProfile()).toMatchObject({ role: 'admin', accessToken: rotated.access_token });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(fetchSpy.mock.calls[1]).toEqual([
      'https://mock-project.supabase.co/auth/v1/token?grant_type=refresh_token',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ refresh_token: 'old-refresh' }) }),
    ]);
    expect(JSON.parse(window.localStorage.getItem(SESSION_KEY)!)).toMatchObject({
      accessToken: rotated.access_token, refreshToken: 'rotated-refresh',
    });
  });

  it('refreshes a known expired JWT before looking up the database role', async () => {
    saveSession(jwt(-3600));
    const fetchSpy = vi.fn(async (input: string) =>
      input.includes('grant_type=refresh_token') ? response(rotatedSession()) : response([adminRow]));
    globalThis.fetch = fetchSpy as typeof fetch;
    expect((await getCurrentUserProfile())?.role).toBe('admin');
    expect(fetchSpy.mock.calls[0][0]).toContain('grant_type=refresh_token');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('shares a token refresh between concurrent navigation and account lookups', async () => {
    saveSession(jwt(-1));
    let release!: (value: Response) => void;
    const refreshResult = new Promise<Response>((resolve) => { release = resolve; });
    const fetchSpy = vi.fn(async (input: string) =>
      input.includes('grant_type=refresh_token') ? refreshResult : response([adminRow]));
    globalThis.fetch = fetchSpy as typeof fetch;

    const profiles = [getCurrentUserProfile(), getCurrentUserProfile(), getCurrentUserProfile()];
    release(response(rotatedSession()));
    expect((await Promise.all(profiles)).map((profile) => profile?.role)).toEqual(['admin', 'admin', 'admin']);
    expect(fetchSpy.mock.calls.filter(([url]) => url.includes('grant_type=refresh_token'))).toHaveLength(1);
  });

  it.each([403, 500])('reports a profile API %s error without changing permissions or discarding the session', async (status) => {
    saveSession();
    globalThis.fetch = vi.fn(async () => response({ message: 'role lookup failed' }, status)) as typeof fetch;
    await expect(getCurrentUserProfile()).rejects.toThrow('تعذّر تحميل صلاحيات حسابك');
    expect(window.localStorage.getItem(SESSION_KEY)).not.toBeNull();
  });

  it('reports a network failure without falling back to a student role', async () => {
    saveSession();
    globalThis.fetch = vi.fn(async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
    await expect(getCurrentUserProfile()).rejects.toThrow('تعذّر تحميل صلاحيات حسابك');
    expect(window.localStorage.getItem(SESSION_KEY)).not.toBeNull();
  });

  it.each([
    { rows: [] },
    { rows: [{ ...adminRow, role: 'unknown' }] },
    { rows: [{ ...adminRow, id: 'other-user' }] },
  ])(
    'rejects a missing or invalid database profile ($rows)', async ({ rows }) => {
      saveSession();
      globalThis.fetch = vi.fn(async () => response(rows)) as typeof fetch;
      await expect(getCurrentUserProfile()).rejects.toThrow('تعذّر تحميل صلاحيات حسابك');
    },
  );

  it('uses the database student role even when user-editable metadata claims admin', async () => {
    saveSession();
    globalThis.fetch = vi.fn(async () => response([{ ...adminRow, role: 'student' }])) as typeof fetch;
    expect((await getCurrentUserProfile())?.role).toBe('student');
  });

  it('keeps the same database role in a fresh browser session and an expired browser session', async () => {
    globalThis.fetch = vi.fn(async (input: string) =>
      input.includes('grant_type=refresh_token') ? response(rotatedSession()) : response([adminRow])) as typeof fetch;
    saveSession(jwt(3600), 'browser-one-refresh');
    const firstBrowser = await getCurrentUserProfile();
    window.localStorage.clear();
    saveSupabaseCredentialsToBrowser('https://mock-project.supabase.co', 'mock-publishable-key');
    saveSession(jwt(-3600), 'browser-two-refresh');
    const secondBrowser = await getCurrentUserProfile();
    expect(firstBrowser?.id).toBe(secondBrowser?.id);
    expect(firstBrowser?.role).toBe('admin');
    expect(secondBrowser?.role).toBe('admin');
  });

  it('requires login when the refresh token is rejected, without falling back to demo privileges', async () => {
    saveSession(jwt(-1));
    window.localStorage.setItem('omar_school_demo_auth_v1', JSON.stringify({ ...adminRow, mode: 'local_demo' }));
    globalThis.fetch = vi.fn(async () => response({ error: 'invalid_grant' }, 400)) as typeof fetch;
    expect(await getCurrentUserProfile()).toBeNull();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(await getCurrentUserProfile()).toBeNull();
  });

  it.each([429, 503])('preserves the session after a temporary refresh %s error and allows a retry', async (status) => {
    saveSession(jwt(-1));
    const saved = window.localStorage.getItem(SESSION_KEY);
    globalThis.fetch = vi.fn(async () => response({}, status)) as typeof fetch;
    await expect(getCurrentUserProfile()).rejects.toThrow('تعذّر تجديد جلسة الدخول');
    expect(window.localStorage.getItem(SESSION_KEY)).toBe(saved);
    globalThis.fetch = vi.fn(async (input: string) =>
      input.includes('grant_type=refresh_token') ? response(rotatedSession()) : response([adminRow])) as typeof fetch;
    expect((await getCurrentUserProfile())?.role).toBe('admin');
  });

  it('does not resurrect a signed-out account when a delayed refresh finishes', async () => {
    saveSession(jwt(-1));
    let release!: (value: Response) => void;
    const pending = new Promise<Response>((resolve) => { release = resolve; });
    globalThis.fetch = vi.fn(async (input: string) =>
      input.includes('grant_type=refresh_token') ? pending : response({})) as typeof fetch;
    const profile = getCurrentUserProfile();
    await signOutUser();
    release(response(rotatedSession()));
    expect(await profile).toBeNull();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('refreshes expired sessions before other authenticated cloud operations', async () => {
    saveSession(jwt(-1));
    const rotated = rotatedSession();
    const fetchSpy = vi.fn(async (input: string) =>
      input.includes('grant_type=refresh_token') ? response(rotated) : response([adminRow]));
    globalThis.fetch = fetchSpy as typeof fetch;
    expect(await fetchAllProfilesFromSupabase()).toEqual([adminRow]);
    expect(fetchSpy.mock.calls[0][0]).toContain('grant_type=refresh_token');
    expect(fetchSpy).toHaveBeenLastCalledWith(expect.stringContaining('/rest/v1/profiles?'),
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${rotated.access_token}` }) }));
  });
});

describe('Role lookup feedback', () => {
  it('shows a retryable account error and never displays a false student badge', async () => {
    saveSession();
    let failing = true;
    globalThis.fetch = vi.fn(async () => failing ? response({}, 500) : response([adminRow])) as typeof fetch;
    render(<><NavbarClient currentPath="/login" searchableItems={[]} /><AuthClient /></>);
    expect((await screen.findByTestId('auth-profile-error')).textContent).toContain('تعذّر تحميل صلاحيات حسابك');
    expect(screen.queryByText('طالب')).toBeNull();
    failing = false;
    fireEvent.click(screen.getByText('إعادة المحاولة'));
    await waitFor(() => expect(screen.queryByTestId('auth-profile-error')).toBeNull());
    expect(screen.getByText('School Admin')).toBeTruthy();
    // Returning to the browser refreshes the navigation role from the server too.
    fireEvent(window, new Event('focus'));
    expect(await screen.findByText('مدير المدرسة')).toBeTruthy();
  });

  it('shows an admin role-loading error with retry instead of a misleading student restriction', async () => {
    saveSession();
    let failing = true;
    globalThis.fetch = vi.fn(async (input: string) => {
      if (input.includes('/profiles?id=')) return failing ? response({}, 500) : response([adminRow]);
      return response([]);
    }) as typeof fetch;
    render(<AdminDashboardClient />);
    await screen.findByTestId('admin-profile-error');
    expect(screen.queryByText('لوحة الإدارة مخصّصة لمدير المدرسة والمعلمين فقط')).toBeNull();
    failing = false;
    fireEvent.click(screen.getByText('إعادة المحاولة'));
    await screen.findByTestId('admin-dashboard');
    expect(screen.queryByTestId('admin-profile-error')).toBeNull();
  });

  it('keeps real students blocked and hides the local demo admin switch for cloud accounts', async () => {
    saveSession();
    globalThis.fetch = vi.fn(async () => response([{ ...adminRow, role: 'student' }])) as typeof fetch;
    render(<AdminDashboardClient />);
    await screen.findByText('لوحة الإدارة مخصّصة لمدير المدرسة والمعلمين فقط');
    expect(screen.queryByText('التبديل إلى حساب مدير المدرسة (Admin)')).toBeNull();
  });
});
