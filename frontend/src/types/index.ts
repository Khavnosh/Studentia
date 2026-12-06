export interface User {
  id: string
  username: string
  email: string
  createdAt: string
}

export interface Note {
  id: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

export interface AuthResponse {
  user: User
  token: string
}

export type ImportFileType = 'docx' | 'txt' | 'md'

export interface ImportFileResult {
  title: string
  content: string
}
