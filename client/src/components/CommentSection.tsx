import { useState, useMemo, useEffect } from 'react'
import {
    useInfiniteQuery,
    useMutation,
    useQueryClient
} from '@tanstack/react-query'
import api, { BASE_URL } from '../api'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import CommentTree from './CommentTree'
import RichTextEditor from './RichTextEditor'
import ReportModal from './ReportModal'
import Skeleton from './Skeleton'
import { socket } from '../socket'

interface Comment {
    _id: string
    content: string
    userId: { _id: string; username: string; profilePicture?: string }
    parentComment?: { _id: string; userId: string } | null
    upvotes: number
    downvotes: number
    userVote: number
    createdAt: string
}

interface Props {
    postId: string
    isSubredditCreator?: boolean
}

const PAGE_SIZE = 20

const fetchComments = async (
    postId: string,
    sort: string,
    pageParam: number
) => {
    const { data } = await api.get(`/posts/${postId}/comments`, {
        params: { sort, page: pageParam, limit: PAGE_SIZE }
    })
    return data
}

const CommentSection = ({ postId, isSubredditCreator }: Props) => {
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const queryClient = useQueryClient()
    const [sortComments, setSortComments] = useState('new')
    const [reportTarget, setReportTarget] = useState<{
        postId?: string
        commentId?: string
    } | null>(null)

    const [content, setContent] = useState('')
    const [editorText, setEditorText] = useState('')

    const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
        useInfiniteQuery({
            queryKey: ['comments', postId, sortComments],
            queryFn: ({ pageParam = 1 }) =>
                fetchComments(postId, sortComments, pageParam),
            getNextPageParam: (lastPage) =>
                lastPage.hasMore ? lastPage.page + 1 : undefined,
            initialPageParam: 1
        })

    const allComments = useMemo(
        () => data?.pages.flatMap((page) => page.comments) || [],
        [data]
    )

    const createMutation = useMutation({
        mutationFn: ({
            content,
            parentCommentId
        }: {
            content: string
            parentCommentId?: string
        }) =>
            api.post(`/posts/${postId}/comments`, { content, parentCommentId }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['comments', postId] })
            setContent('')
            setEditorText('')
        }
    })

    const editMutation = useMutation({
        mutationFn: ({
            commentId,
            content
        }: {
            commentId: string
            content: string
        }) => api.put(`/posts/${postId}/comments/${commentId}`, { content }),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['comments', postId] })
    })

    const deleteMutation = useMutation({
        mutationFn: (commentId: string) =>
            api.delete(`/posts/${postId}/comments/${commentId}`),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['comments', postId] })
    })

    useEffect(() => {
        socket.emit('joinPost', postId)
        const invalidate = () =>
            queryClient.invalidateQueries({ queryKey: ['comments', postId] })
        socket.on('comment:created', invalidate)
        socket.on('comment:deleted', invalidate)
        socket.on('comment:updated', invalidate)
        socket.on('comment:vote', invalidate)
        return () => {
            socket.emit('leavePost', postId)
            socket.off('comment:created', invalidate)
            socket.off('comment:deleted', invalidate)
            socket.off('comment:updated', invalidate)
            socket.off('comment:vote', invalidate)
        }
    }, [postId, queryClient])

    const commentTree = useMemo(() => {
        const map = new Map<string, Comment & { replies: Comment[] }>()
        const roots: (Comment & { replies: Comment[] })[] = []
        allComments.forEach((c) => map.set(c._id, { ...c, replies: [] }))
        allComments.forEach((c) => {
            const node = map.get(c._id)!
            if (c.parentComment?._id) {
                const parent = map.get(c.parentComment._id)
                if (parent) parent.replies.push(node)
                else roots.push(node)
            } else {
                roots.push(node)
            }
        })
        return roots
    }, [allComments])

    const handleReply = async (parentId: string, content: string) => {
        await createMutation.mutateAsync({ content, parentCommentId: parentId })
    }
    const handleEdit = async (commentId: string, content: string) => {
        await editMutation.mutateAsync({ commentId, content })
    }
    const handleDelete = async (commentId: string) => {
        if (window.confirm('Delete this comment?')) {
            await deleteMutation.mutateAsync(commentId)
        }
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!content.trim() && !editorText.trim()) return
        createMutation.mutate({ content: content || editorText })
    }

    const canSubmit =
        (editorText.trim().length > 0 || content.trim().length > 0) &&
        !createMutation.isPending

    const inputClass = isDark
        ? 'bg-[#1a1a1c] border-gray-700 text-white placeholder-gray-500 focus:ring-orange-500/50'
        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:ring-orange-500'

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <h3
                    className={`text-sm font-semibold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                >
                    Comments
                </h3>
                <select
                    value={sortComments}
                    onChange={(e) => setSortComments(e.target.value)}
                    className={`text-xs rounded px-2 py-1 border appearance-none outline-none focus:outline-none focus:ring-1 focus:ring-orange-500/50 ${isDark ? 'bg-[#1a1a1c] border-gray-700 text-white' : 'bg-white border-gray-300 text-gray-900'}`}
                    style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 10 10'%3E%3Cpath d='M5 6L1 2h8z' fill='%23${isDark ? 'fff' : '000'}'/%3E%3C/svg%3E")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 12px center',
                        backgroundSize: '10px',
                        paddingRight: '2rem'
                    }}
                >
                    <option value="new">Newest</option>
                    <option value="old">Oldest</option>
                    <option value="top">Top</option>
                    <option value="controversial">Controversial</option>
                </select>
            </div>

            <form onSubmit={handleSubmit} className="mb-6 flex gap-3">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 mt-1">
                    {user?.profilePicture ? (
                        <img
                            src={`${BASE_URL}/${user.profilePicture}`}
                            className="w-full h-full object-cover"
                            loading="lazy"
                        />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-gray-600 to-gray-700" />
                    )}
                </div>
                <div className="flex-1">
                    <RichTextEditor
                        value={content} // controlled
                        onTextChange={setEditorText}
                        onMarkdownChange={setContent}
                        placeholder="What do you think? (markdown supported, @username to mention)"
                        className={`w-full ${inputClass}`}
                    />
                    <div className="flex justify-end mt-2">
                        <button
                            type="submit"
                            disabled={!canSubmit}
                            className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-1.5 rounded-full text-xs font-medium disabled:opacity-50"
                        >
                            {createMutation.isPending ? 'Sending…' : 'Comment'}
                        </button>
                    </div>
                </div>
            </form>

            {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex gap-3 mb-4">
                        <Skeleton className="w-8 h-8 rounded-full" />
                        <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-1/4" />
                            <Skeleton className="h-4 w-3/4" />
                        </div>
                    </div>
                ))
            ) : commentTree.length === 0 ? (
                <p
                    className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}
                >
                    No comments yet.
                </p>
            ) : (
                commentTree.map((root) => (
                    <CommentTree
                        key={root._id}
                        comment={root}
                        depth={0}
                        onReply={handleReply}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        isSubredditCreator={isSubredditCreator}
                        onReport={(commentId) => setReportTarget({ commentId })}
                        subredditName={undefined}
                    />
                ))
            )}

            {hasNextPage && (
                <button
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="mt-3 text-sm text-blue-400 hover:underline"
                >
                    {isFetchingNextPage
                        ? 'Loading more…'
                        : 'Load more comments'}
                </button>
            )}
            {reportTarget && (
                <ReportModal
                    postId={reportTarget.postId}
                    commentId={reportTarget.commentId}
                    onClose={() => setReportTarget(null)}
                />
            )}
        </div>
    )
}

export default CommentSection
