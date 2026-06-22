import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'

interface Subreddit {
    _id: string
    name: string
    description: string
    createdBy: { _id: string; username: string }
    createdAt: string
}

const SubredditList = () => {
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const queryClient = useQueryClient()
    const navigate = useNavigate()

    const { data: subs = [] } = useQuery<Subreddit[]>({
        queryKey: ['subreddits'],
        queryFn: async () => {
            const { data } = await api.get('/subreddits')
            return data
        }
    })

    const deleteMutation = useMutation({
        mutationFn: (name: string) => api.delete(`/subreddits/${name}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['subreddits'] })
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            navigate('/') // go to home after deleting
        }
    })

    const handleDelete = (name: string) => {
        if (
            window.confirm(
                `Delete r/${name} and all its posts? This cannot be undone.`
            )
        ) {
            deleteMutation.mutate(name)
        }
    }

    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5'
        : 'bg-white border-gray-200'

    return (
        <div className={`rounded-xl p-4 border ${cardClass}`}>
            <h3
                className={`text-sm font-semibold mb-3 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
            >
                Communities
            </h3>
            <div className="space-y-1">
                {subs.length === 0 && (
                    <p
                        className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}
                    >
                        No communities yet
                    </p>
                )}
                {subs.map((sub) => (
                    <div
                        key={sub._id}
                        className="flex items-center justify-between group"
                    >
                        <Link
                            to={`/r/${sub.name}`}
                            className={`text-sm py-1 transition-colors flex-1 ${isDark ? 'text-gray-400 hover:text-orange-400' : 'text-gray-600 hover:text-orange-600'}`}
                        >
                            r/{sub.name}
                        </Link>
                        {user?.id === sub.createdBy._id && (
                            <button
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    handleDelete(sub.name)
                                }}
                                disabled={deleteMutation.isPending}
                                className="opacity-0 group-hover:opacity-100 text-xs text-red-400 hover:text-red-300 transition-opacity ml-2"
                                title="Delete community"
                            >
                                🗑️
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    )
}

export default SubredditList
