export interface User {
  id: string
  username: string
  email: string
  passwordHash: string
  createdAt: string
}

export interface PublicUser {
  id: string
  username: string
  email: string
  createdAt: string
}

export interface Note {
  id: string
  userId: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _, ...rest } = user
  return rest
}
