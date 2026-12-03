'use server';

// Server Actions are public endpoints, so each one does its own checks.

import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import {
  checkPassword,
  createAdminSession,
  deleteAdminSession,
  isAdminEnabled,
} from '@/lib/auth/admin-session';
import { getRateLimiter, ipFromHeaders } from '@/lib/rate-limit';

export interface LoginState {
  error?: string;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isAdminEnabled()) notFound();

  // Slow down password guessing (own per-IP counters, separate from the chat's budget).
  const ip = ipFromHeaders(await headers());
  const limit = await getRateLimiter().limit('login', ip);
  if (!limit.ok) return { error: 'Too many attempts. Try again later.' };

  const password = formData.get('password');
  if (typeof password !== 'string' || !checkPassword(password)) {
    return { error: 'Wrong password.' };
  }

  await createAdminSession();
  redirect('/admin');
}

export async function logout(): Promise<void> {
  await deleteAdminSession();
  redirect('/admin/login');
}
