import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { socket } from '../socket'

export function useSocketReconnect() {
    const queryClient = useQueryClient()

    useEffect(() => {
        const onReconnect = () => {
            queryClient.invalidateQueries()
        }
        socket.io.on('reconnect', onReconnect)
        return () => {
            socket.io.off('reconnect', onReconnect)
        }
    }, [queryClient])
}
