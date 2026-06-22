import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../api'
import { AuthContext, type User } from './AuthContext'
import { socket } from '../socket'

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null)
    const [token, setToken] = useState<string | null>(
        localStorage.getItem('token')
    )
    const [isLoading, setIsLoading] = useState(true)
    const queryClient = useQueryClient()

    useEffect(() => {
        let cancelled = false
        const checkAuth = async () => {
            const storedToken = localStorage.getItem('token')
            if (storedToken) {
                try {
                    const res = await api.get('/auth/me')
                    if (!cancelled) {
                        setUser(res.data.user)
                        setToken(storedToken)
                        socket.auth = { token: storedToken }
                        socket.connect()
                    }
                } catch {
                    localStorage.removeItem('token')
                    if (!cancelled) setToken(null)
                }
            }
            if (!cancelled) setIsLoading(false)
        }
        checkAuth()
        return () => {
            cancelled = true
        }
    }, [])

    const refreshUser = async () => {
        try {
            const res = await api.get('/auth/me')
            setUser(res.data.user)
        } catch {
            // ignore
        }
    }

    const login = async (username: string, password: string) => {
        const res = await api.post('/auth/login', { username, password })
        const { token: newToken, user: newUser } = res.data
        localStorage.setItem('token', newToken)
        setToken(newToken)
        setUser(newUser)
        queryClient.clear()
        socket.auth = { token: newToken }
        socket.connect()
    }

    const register = async (username: string, password: string) => {
        const res = await api.post('/auth/register', { username, password })
        const { token: newToken, user: newUser } = res.data
        localStorage.setItem('token', newToken)
        setToken(newToken)
        setUser(newUser)
        queryClient.clear()
        socket.auth = { token: newToken }
        socket.connect()
    }

    const logout = () => {
        localStorage.removeItem('token')
        setToken(null)
        setUser(null)
        queryClient.clear()
        socket.disconnect()
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                login,
                register,
                logout,
                refreshUser,
                isLoading
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}
