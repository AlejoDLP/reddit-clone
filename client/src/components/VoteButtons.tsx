import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../api'
import { useTheme } from '../hooks/useTheme'

interface CachedPost {
    _id: string
    upvotes: number
    downvotes: number
    userVote: number
    [key: string]: unknown
}

interface Props {
    postId: string
    upvotes: number
    downvotes: number
    userVote: number
    onVote?: () => void // new
}

const VoteButtons = ({
    postId,
    upvotes,
    downvotes,
    userVote,
    onVote
}: Props) => {
    const queryClient = useQueryClient()
    const { theme } = useTheme()
    const isDark = theme === 'dark'

    const voteMutation = useMutation({
        mutationFn: (value: number) =>
            api.post(`/posts/${postId}/vote`, { value }),
        onMutate: async (value) => {
            await queryClient.cancelQueries({ queryKey: ['posts'] })
            const previousPosts = queryClient.getQueryData<CachedPost[]>([
                'posts'
            ])
            queryClient.setQueryData<CachedPost[]>(['posts'], (old) => {
                if (!old) return old
                return old.map((p) => {
                    if (p._id !== postId) return p
                    let newUp = p.upvotes,
                        newDown = p.downvotes,
                        newUserVote = p.userVote
                    if (newUserVote === value) {
                        if (value === 1) newUp -= 1
                        else newDown -= 1
                        newUserVote = 0
                    } else if (newUserVote === 0) {
                        if (value === 1) newUp += 1
                        else newDown += 1
                        newUserVote = value
                    } else {
                        if (value === 1) {
                            newUp += 1
                            newDown -= 1
                        } else {
                            newUp -= 1
                            newDown += 1
                        }
                        newUserVote = value
                    }
                    return {
                        ...p,
                        upvotes: newUp,
                        downvotes: newDown,
                        userVote: newUserVote
                    }
                })
            })
            return { previousPosts }
        },
        onError: (_err, _value, context) => {
            if (context?.previousPosts)
                queryClient.setQueryData(['posts'], context.previousPosts)
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            if (onVote) onVote() // call the parent's callback
        }
    })

    const score = upvotes - downvotes
    const hoverBg = isDark ? 'hover:bg-white/5' : 'hover:bg-gray-200'
    const scoreColor =
        userVote === 1
            ? 'text-orange-500'
            : userVote === -1
              ? 'text-blue-500'
              : isDark
                ? 'text-gray-300'
                : 'text-gray-700'

    return (
        <div className="flex flex-col items-center gap-0.5">
            <button
                onClick={() => voteMutation.mutate(1)}
                disabled={voteMutation.isPending}
                className={`p-0.5 rounded transition-all ${hoverBg} ${
                    userVote === 1
                        ? 'text-orange-500'
                        : isDark
                          ? 'text-gray-500 hover:text-orange-500'
                          : 'text-gray-400 hover:text-orange-500'
                }`}
            >
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                >
                    <path d="M12 4l-8 10h5v6h6v-6h5z" />
                </svg>
            </button>
            <span className={`text-xs font-bold ${scoreColor}`}>{score}</span>
            <button
                onClick={() => voteMutation.mutate(-1)}
                disabled={voteMutation.isPending}
                className={`p-0.5 rounded transition-all ${hoverBg} ${
                    userVote === -1
                        ? 'text-blue-500'
                        : isDark
                          ? 'text-gray-500 hover:text-blue-500'
                          : 'text-gray-400 hover:text-blue-500'
                }`}
            >
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                >
                    <path d="M12 20l8-10h-5V4H9v6H4z" />
                </svg>
            </button>
        </div>
    )
}

export default VoteButtons
