import * as api from './api'
import type { AuthResponse, User } from '../types'

export interface LoginPayload {
  username: string
  password: string
}

export interface RegisterPayload {
  username: string
  password: string
  email: string
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  return api.api<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
  return api.api<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function logout(): Promise<void> {
  await api.api<{ ok: boolean }>('/auth/logout', { method: 'POST' })
  localStorage.removeItem('token')
}

export async function getProfile(): Promise<User> {
  return api.api<User>('/auth/me')
}
