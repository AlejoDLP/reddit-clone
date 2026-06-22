import { createContext } from 'react'

export interface User {
    id: string
    username: string
    description?: string
    email?: string
    profilePicture?: string // relative URL like "uploads/file.jpg"
}

export interface AuthContextType {
    user: User | null
    token: string | null
    login: (username: string, password: string) => Promise<void>
    register: (username: string, password: string) => Promise<void>
    logout: () => void
    refreshUser: () => Promise<void> // new
    isLoading: boolean
}

export const AuthContext = createContext<AuthContextType>({
    user: null,
    token: null,
    login: async () => {},
    register: async () => {},
    logout: () => {},
    refreshUser: async () => {},
    isLoading: true
})
