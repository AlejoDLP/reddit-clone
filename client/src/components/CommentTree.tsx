// Only the return part changes – here's the full file
import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { Link } from 'react-router-dom'
import api, { BASE_URL } from '../api'

interface Comment {
    _id: string
    content: string
    userId: { _id: string; username: string; profilePicture?: string }
    parentComment?: { _id: string; userId: string } | null
    upvotes: number
    downvotes: number
    userVote: number
    createdAt: string
    replies?: Comment[]
}

interface Props {
    comment: Comment
    depth: number
    onReply: (parentId: string, content: string) => Promise<void>
    onEdit: (commentId: string, content: string) => Promise<void>
    onDelete: (commentId: string) => Promise<void>
    isSubredditCreator?: boolean
    onReport?: (commentId: string) => void
    subredditName?: string
}

const CommentTree = ({
    comment,
    depth,
    onReply,
    onEdit,
    onDelete,
    isSubredditCreator,
    onReport,
    subredditName
}: Props) => {
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [showReply, setShowReply] = useState(false)
    const [replyContent, setReplyContent] = useState('')
    const [editing, setEditing] = useState(false)
    const [editContent, setEditContent] = useState(comment.content)
    const [collapsed, setCollapsed] = useState(false)
    const queryClient = useQueryClient()

    const isOwner = user?.id === comment.userId._id
    const canDelete = isOwner || isSubredditCreator

    const { data: userFlair } = useQuery({
        queryKey: ['userFlair', subredditName, comment.userId._id],
        queryFn: async () => {
            if (!subredditName) return null
            const { data } = await api.get(
                `/subreddits/${subredditName}/flair/${comment.userId._id}`
            )
            return data
        },
        enabled: !!subredditName
    })

    const voteMutation = useMutation({
        mutationFn: (value: number) =>
            api.post(`/comments/${comment._id}/vote`, { value }),
        onMutate: async (value) => {
            await queryClient.cancelQueries({ queryKey: ['comments'] })
            const previous = queryClient.getQueryData<Comment[]>(['comments'])
            queryClient.setQueryData<Comment[]>(['comments'], (old) => {
                if (!old) return old
                return old.map((c) => {
                    if (c._id !== comment._id) return c
                    let newUp = c.upvotes,
                        newDown = c.downvotes,
                        newVote = c.userVote
                    if (newVote === value) {
                        if (value === 1) newUp--
                        else newDown--
                        newVote = 0
                    } else if (newVote === 0) {
                        if (value === 1) newUp++
                        else newDown++
                        newVote = value
                    } else {
                        if (value === 1) {
                            newUp++
                            newDown--
                        } else {
                            newUp--
                            newDown++
                        }
                        newVote = value
                    }
                    return {
                        ...c,
                        upvotes: newUp,
                        downvotes: newDown,
                        userVote: newVote
                    }
                })
            })
            return { previous }
        },
        onError: (_err, _value, context) => {
            if (context?.previous)
                queryClient.setQueryData(['comments'], context.previous)
            toast.error('Vote failed')
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['comments'] })
    })

    const inputClass = isDark
        ? 'bg-[#1a1a1c] border-gray-700 text-white placeholder-gray-500 focus:ring-orange-500/50'
        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:ring-orange-500'

    const handleReplySubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!replyContent.trim()) return
        onReply(comment._id, replyContent).then(() => {
            setReplyContent('')
            setShowReply(false)
        })
    }

    const handleEditSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!editContent.trim()) return
        onEdit(comment._id, editContent).then(() => setEditing(false))
    }

    const contentWithMentions = comment.content.replace(
        /@(\w+)/g,
        '[@$1](/user/$1)'
    )

    return (
        <div
            className={`${depth > 0 ? 'border-l border-gray-600 pl-2 sm:pl-3' : ''}`}
        >
            <div className="flex gap-1.5 sm:gap-2 mt-1.5">
                <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full overflow-hidden flex-shrink-0 mt-0.5">
                    {comment.userId.profilePicture ? (
                        <img
                            src={`${BASE_URL}/${comment.userId.profilePicture}`}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full bg-gray-600" />
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <div
                        className={`flex items-center gap-1.5 text-xs mb-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                    >
                        <button
                            onClick={() => setCollapsed(!collapsed)}
                            className="text-xs"
                        >
                            {collapsed ? '[+]' : '[-]'}
                        </button>
                        <Link
                            to={`/user/${comment.userId.username}`}
                            className={`font-medium hover:underline ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                        >
                            {comment.userId.username}
                        </Link>
                        {userFlair && (
                            <span
                                className="text-xs px-1 py-0.5 rounded-full"
                                style={{
                                    backgroundColor: userFlair.color,
                                    color: '#fff'
                                }}
                            >
                                {userFlair.text}
                            </span>
                        )}
                        <span>
                            {new Date(comment.createdAt).toLocaleString()}
                        </span>
                        <span className="ml-auto text-xs">
                            ↑{comment.upvotes} ↓{comment.downvotes}
                        </span>
                    </div>
                    {!collapsed && (
                        <>
                            {editing ? (
                                <form
                                    onSubmit={handleEditSubmit}
                                    className="space-y-1"
                                >
                                    <textarea
                                        value={editContent}
                                        onChange={(e) =>
                                            setEditContent(e.target.value)
                                        }
                                        className={`w-full border rounded p-1.5 text-sm resize-none ${inputClass}`}
                                        rows={2}
                                    />
                                    <div className="flex gap-1">
                                        <button
                                            type="submit"
                                            className="text-blue-400 text-xs hover:underline"
                                        >
                                            Save
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setEditing(false)}
                                            className="text-gray-400 text-xs hover:underline"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <>
                                    <div
                                        className={`markdown-content text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                                    >
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm]}
                                        >
                                            {contentWithMentions}
                                        </ReactMarkdown>
                                    </div>
                                    <div className="flex gap-2 mt-1 text-xs">
                                        <button
                                            onClick={() =>
                                                voteMutation.mutate(1)
                                            }
                                            className={`${comment.userVote === 1 ? 'text-orange-500' : isDark ? 'text-gray-500' : 'text-gray-600'}`}
                                        >
                                            ⬆️
                                        </button>
                                        <button
                                            onClick={() =>
                                                voteMutation.mutate(-1)
                                            }
                                            className={`${comment.userVote === -1 ? 'text-blue-500' : isDark ? 'text-gray-500' : 'text-gray-600'}`}
                                        >
                                            ⬇️
                                        </button>
                                        <button
                                            onClick={() =>
                                                setShowReply(!showReply)
                                            }
                                            className={`${isDark ? 'text-gray-500 hover:text-gray-300' : 'text-gray-600 hover:text-gray-800'}`}
                                        >
                                            Reply
                                        </button>
                                        {isOwner && (
                                            <button
                                                onClick={() => setEditing(true)}
                                                className={`${isDark ? 'text-gray-500 hover:text-blue-400' : 'text-gray-600 hover:text-blue-600'}`}
                                            >
                                                Edit
                                            </button>
                                        )}
                                        {canDelete && (
                                            <button
                                                onClick={() =>
                                                    onDelete(comment._id)
                                                }
                                                className={`${isDark ? 'text-gray-500 hover:text-red-400' : 'text-gray-600 hover:text-red-600'}`}
                                            >
                                                Delete
                                            </button>
                                        )}
                                        {onReport && (
                                            <button
                                                onClick={() =>
                                                    onReport(comment._id)
                                                }
                                                className={`${isDark ? 'text-gray-500 hover:text-yellow-400' : 'text-gray-600 hover:text-yellow-600'}`}
                                            >
                                                Report
                                            </button>
                                        )}
                                    </div>
                                    {showReply && (
                                        <form
                                            onSubmit={handleReplySubmit}
                                            className="mt-1.5 flex gap-2"
                                        >
                                            <textarea
                                                value={replyContent}
                                                onChange={(e) =>
                                                    setReplyContent(
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Write a reply..."
                                                className={`flex-1 border rounded p-1.5 text-sm resize-none ${inputClass}`}
                                                rows={2}
                                            />
                                            <button
                                                type="submit"
                                                className="bg-orange-600 text-white px-3 py-1 rounded-full text-xs font-medium self-start mt-1"
                                            >
                                                Reply
                                            </button>
                                        </form>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </div>
            </div>
            {!collapsed && comment.replies && comment.replies.length > 0 && (
                <div className="mt-1">
                    {comment.replies.map((reply) => (
                        <CommentTree
                            key={reply._id}
                            comment={reply}
                            depth={depth + 1}
                            onReply={onReply}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            isSubredditCreator={isSubredditCreator}
                            onReport={onReport}
                            subredditName={subredditName}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

export default CommentTree
