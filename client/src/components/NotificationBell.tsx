import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../api'
import { useAuth } from '../hooks/useAuth'
import { Link } from 'react-router-dom'
import { useTheme } from '../hooks/useTheme'
import { socket } from '../socket'

interface Notification {
    _id: string
    type: 'comment'
    sender: { _id: string; username: string }
    post: { _id: string; title: string }
    comment?: { _id: string; content: string }
    createdAt: string
}

const NotificationBell = () => {
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [open, setOpen] = useState(false)
    const queryClient = useQueryClient()

    const { data: notifications = [] } = useQuery<Notification[]>({
        queryKey: ['notifications'],
        queryFn: async () => {
            const { data } = await api.get('/notifications')
            return data
        },
        refetchInterval: 30_000, // fallback polling every 30s
        enabled: !!user
    })

    const deleteOneMutation = useMutation({
        mutationFn: (id: string) => api.delete(`/notifications/${id}`),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
    })

    const clearAllMutation = useMutation({
        mutationFn: () => api.delete('/notifications'),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
    })

    // Socket listener for real‑time notifications
    useEffect(() => {
        const handleNotification = () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
        }
        socket.on('notification', handleNotification)
        return () => {
            socket.off('notification', handleNotification)
        }
    }, [queryClient])

    return (
        <div className="relative">
            <button
                onClick={() => setOpen(!open)}
                className={`relative p-2 rounded-full hover:bg-white/5 transition ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
            >
                🔔
                {notifications.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center">
                        {notifications.length}
                    </span>
                )}
            </button>

            {open && (
                <div
                    className={`absolute right-0 mt-2 w-80 rounded-xl shadow-lg border overflow-hidden z-50 ${
                        isDark
                            ? 'bg-[#1a1a1c] border-white/5'
                            : 'bg-white border-gray-200'
                    }`}
                >
                    <div className="flex items-center justify-between p-3 border-b border-white/5">
                        <h3
                            className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}
                        >
                            Notifications
                        </h3>
                        {notifications.length > 0 && (
                            <button
                                onClick={() => clearAllMutation.mutate()}
                                className="text-xs text-red-400 hover:text-red-300 transition-colors"
                            >
                                Clear all
                            </button>
                        )}
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                        {notifications.length === 0 ? (
                            <p
                                className={`p-4 text-sm ${isDark ? 'text-gray-500' : 'text-gray-500'}`}
                            >
                                No notifications
                            </p>
                        ) : (
                            notifications.map((notif) => (
                                <Link
                                    key={notif._id}
                                    to={`/posts/${notif.post._id}`}
                                    onClick={() => {
                                        deleteOneMutation.mutate(notif._id)
                                        setOpen(false)
                                    }}
                                    className={`block p-3 border-b border-white/5 hover:bg-white/5 transition`}
                                >
                                    <p
                                        className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                                    >
                                        <span className="font-medium">
                                            {notif.sender.username}
                                        </span>{' '}
                                        commented on your post{' '}
                                        <span className="font-medium">
                                            {notif.post.title}
                                        </span>
                                    </p>
                                    {notif.comment && (
                                        <p
                                            className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}
                                        >
                                            {notif.comment.content.slice(0, 60)}
                                            ...
                                        </p>
                                    )}
                                    <p
                                        className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}
                                    >
                                        {new Date(
                                            notif.createdAt
                                        ).toLocaleString()}
                                    </p>
                                </Link>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

export default NotificationBell
