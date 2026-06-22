import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000'

export const socket = io(SOCKET_URL, {
    autoConnect: false,
    auth: (cb: (data: { token: string } | Error) => void) => {
        const token = localStorage.getItem('token')
        if (!token) {
            return cb(new Error('No token'))
        }
        cb({ token })
    }
})

socket.on('connect', () => {
    console.log(`[Socket] Connected – id: ${socket.id}`)
})

socket.on('disconnect', (reason) => {
    console.log(`[Socket] Disconnected – reason: ${reason}`)
})

socket.on('connect_error', (err) => {
    console.log(`[Socket] Connection error: ${err.message}`)
})

socket.io.on('reconnect_attempt', (attempt) => {
    console.log(`[Socket] Reconnect attempt #${attempt}`)
})

socket.io.on('reconnect', () => {
    console.log('[Socket] Successfully reconnected')
})

socket.io.on('reconnect_error', (err) => {
    console.log(`[Socket] Reconnect error: ${err.message}`)
})
