import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import toast from 'react-hot-toast'
import api, { BASE_URL } from '../api'
import VoteButtons from './VoteButtons'
import CommentSection from './CommentSection'
import { useAuth } from '../hooks/useAuth'
import { useTimeAgo } from '../hooks/useTimeAgo'
import { useTheme } from '../hooks/useTheme'
import ReportModal from './ReportModal'
import ImageCarousel from './ImageCarousel'
import Skeleton from './Skeleton'
import type { Post } from '../types'

const PostDetail = () => {
    const { id } = useParams<{ id: string }>()
    const navigate = useNavigate()
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const queryClient = useQueryClient()
    const [editing, setEditing] = useState(false)
    const [editTitle, setEditTitle] = useState('')
    const [editContent, setEditContent] = useState('')
    const [isSaved, setIsSaved] = useState(false)
    const [showReport, setShowReport] = useState(false)

    const { data: post, isLoading } = useQuery<
        Post & { isSubredditCreator?: boolean }
    >({
        queryKey: ['post', id],
        queryFn: async () => {
            const { data } = await api.get(`/posts/${id}`)
            return data
        },
        staleTime: 5 * 60 * 1000,
        enabled: !!id
    })

    const { data: userFlair } = useQuery({
        queryKey: ['userFlair', post?.subreddit?.name, post?.userId._id],
        queryFn: async () => {
            if (!post?.subreddit?.name) return null
            const { data } = await api.get(
                `/subreddits/${post.subreddit.name}/flair/${post.userId._id}`
            )
            return data
        },
        enabled: !!post?.subreddit?.name && !!post?.userId._id
    })

    if (post && editTitle === '') {
        setEditTitle(post.title)
        setEditContent(post.content)
    }

    const editMutation = useMutation({
        mutationFn: () =>
            api.put(`/posts/${id}`, { title: editTitle, content: editContent }),
        onSuccess: () => {
            setEditing(false)
            queryClient.invalidateQueries({ queryKey: ['post', id] })
            toast.success('Post updated')
        }
    })
    const deleteMutation = useMutation({
        mutationFn: () => api.delete(`/posts/${id}`),
        onSuccess: () => {
            navigate('/')
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            toast.success('Post deleted')
        }
    })
    const saveMutation = useMutation({
        mutationFn: () => api.post('/saved-posts', { postId: post?._id }),
        onSuccess: (res) => setIsSaved(res.data.saved)
    })

    const isOwner = post ? user?.id === post.userId._id : false
    const timeAgo = useTimeAgo(post?.createdAt || '')
    const userVote = post?.userVote || 0
    const canDelete = isOwner || (post?.isSubredditCreator ?? false)

    if (isLoading) {
        return (
            <div className="max-w-3xl mx-auto">
                <div className="bg-[#1a1a1c] border border-white/5 rounded-xl p-4 sm:p-6 mb-4 space-y-3">
                    <Skeleton className="h-4 w-1/4" />
                    <Skeleton className="h-8 w-3/4" />
                    <Skeleton className="h-64 w-full rounded-lg" />
                </div>
            </div>
        )
    }

    if (!post) {
        return (
            <div className="text-center py-12 text-gray-500">
                Post not found.
            </div>
        )
    }

    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5 shadow-lg'
        : 'bg-white border-gray-200 shadow'
    const voteColClass = isDark ? 'bg-[#121213]' : 'bg-gray-100'
    const inputClass = isDark
        ? 'bg-[#1a1a1c] border-gray-700 text-white'
        : 'bg-white border-gray-300 text-gray-900'
    const btnCancelClass = isDark
        ? 'bg-white/10 hover:bg-white/20 text-gray-300'
        : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
    const metaTextClass = isDark ? 'text-gray-500' : 'text-gray-600'
    const authorClass = isDark ? 'text-gray-300' : 'text-gray-700'
    const titleClass = isDark ? 'text-white' : 'text-gray-900'
    const commentBoxClass = isDark
        ? 'bg-[#1a1a1c] border-white/5 shadow-lg'
        : 'bg-white border-gray-200 shadow'

    return (
        <div className="max-w-3xl mx-auto">
            <div
                className={`rounded-xl overflow-hidden mb-4 border ${cardClass}`}
            >
                <div className="flex">
                    <div
                        className={`py-3 px-1 sm:px-2 flex flex-col items-center min-w-[40px] sm:min-w-[56px] ${voteColClass}`}
                    >
                        <VoteButtons
                            postId={post._id}
                            upvotes={post.upvotes}
                            downvotes={post.downvotes}
                            userVote={userVote}
                        />
                    </div>
                    <div className="flex-1 p-3 sm:p-5 min-w-0">
                        {editing ? (
                            <div className="space-y-3">
                                <input
                                    value={editTitle}
                                    onChange={(e) =>
                                        setEditTitle(e.target.value)
                                    }
                                    className={`w-full border rounded-lg p-2.5 text-lg font-semibold ${inputClass}`}
                                />
                                <textarea
                                    value={editContent}
                                    onChange={(e) =>
                                        setEditContent(e.target.value)
                                    }
                                    rows={6}
                                    className={`w-full border rounded-lg p-2.5 text-sm resize-none ${inputClass}`}
                                />
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => editMutation.mutate()}
                                        disabled={editMutation.isPending}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-full text-xs font-medium"
                                    >
                                        Save
                                    </button>
                                    <button
                                        onClick={() => setEditing(false)}
                                        className={`px-4 py-1.5 rounded-full text-xs font-medium ${btnCancelClass}`}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div
                                    className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mb-2 ${metaTextClass}`}
                                >
                                    {post.flair && (
                                        <span className="bg-orange-600 text-white px-1.5 py-0.5 rounded-full text-xs font-medium">
                                            {post.flair}
                                        </span>
                                    )}
                                    {post.pinned && (
                                        <span className="text-yellow-500 text-xs font-bold">
                                            📌 Pinned
                                        </span>
                                    )}
                                    {post.subreddit?.name ? (
                                        <Link
                                            to={`/r/${post.subreddit.name}`}
                                            className="font-bold text-orange-400 hover:underline"
                                        >
                                            r/{post.subreddit.name}
                                        </Link>
                                    ) : (
                                        <span className={metaTextClass}>
                                            [no community]
                                        </span>
                                    )}
                                    <span className="hidden sm:inline">·</span>
                                    <div className="flex items-center gap-1">
                                        {post.userId.profilePicture ? (
                                            <img
                                                src={`${BASE_URL}/${post.userId.profilePicture}`}
                                                className="w-4 h-4 sm:w-5 sm:h-5 rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gray-600" />
                                        )}
                                        <span>
                                            Posted by{' '}
                                            <Link
                                                to={`/user/${post.userId.username}`}
                                                className={`font-medium hover:underline ${authorClass}`}
                                            >
                                                {post.userId.username}
                                            </Link>
                                        </span>
                                        {userFlair && (
                                            <span
                                                className="text-xs px-1 py-0.5 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        userFlair.color,
                                                    color: '#fff'
                                                }}
                                            >
                                                {userFlair.text}
                                            </span>
                                        )}
                                    </div>
                                    <span className="hidden sm:inline">·</span>
                                    <span>{timeAgo}</span>
                                </div>
                                <h1
                                    className={`text-xl sm:text-2xl font-bold mb-2 ${titleClass}`}
                                >
                                    {post.title}
                                </h1>
                                {post.content && (
                                    <div
                                        className={`markdown-content mt-1 text-sm sm:text-base ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                                    >
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm]}
                                        >
                                            {post.content}
                                        </ReactMarkdown>
                                    </div>
                                )}
                                {post.images && post.images.length > 0 && (
                                    <div className="mt-3">
                                        <ImageCarousel images={post.images} />
                                    </div>
                                )}
                                {post.linkPreview && (
                                    <a
                                        href={post.linkPreview.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-3 block rounded-lg border border-white/10 overflow-hidden hover:border-white/20 transition"
                                    >
                                        {post.linkPreview.image && (
                                            <img
                                                src={post.linkPreview.image}
                                                alt=""
                                                className="w-full h-24 sm:h-32 object-cover"
                                                loading="lazy"
                                            />
                                        )}
                                        <div className="p-2">
                                            <p className="text-xs sm:text-sm font-medium text-gray-200">
                                                {post.linkPreview.title}
                                            </p>
                                            <p className="text-xs text-gray-400 mt-0.5">
                                                {post.linkPreview.description}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-0.5 truncate">
                                                {post.linkPreview.url}
                                            </p>
                                        </div>
                                    </a>
                                )}
                                <div
                                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 pt-3 border-t ${isDark ? 'border-white/5' : 'border-gray-200'} text-xs`}
                                >
                                    <button
                                        onClick={() => saveMutation.mutate()}
                                        className={`hover:text-orange-400 transition-colors ${isSaved ? 'text-orange-500' : 'text-gray-400'}`}
                                    >
                                        🔖 Save
                                    </button>
                                    {canDelete && (
                                        <button
                                            onClick={() => {
                                                if (
                                                    window.confirm(
                                                        'Delete this post?'
                                                    )
                                                )
                                                    deleteMutation.mutate()
                                            }}
                                            className="text-gray-400 hover:text-red-400 transition-colors"
                                        >
                                            🗑️ Delete
                                        </button>
                                    )}
                                    {isOwner && (
                                        <button
                                            onClick={() => setEditing(true)}
                                            className="text-gray-400 hover:text-blue-400 transition-colors"
                                        >
                                            ✏️ Edit
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setShowReport(true)}
                                        className="text-gray-400 hover:text-yellow-400 transition-colors"
                                    >
                                        ⚠️ Report
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div className={`rounded-xl p-3 sm:p-5 border ${commentBoxClass}`}>
                <CommentSection
                    postId={post._id}
                    isSubredditCreator={post.isSubredditCreator ?? false}
                />
            </div>

            {showReport && (
                <ReportModal
                    postId={post._id}
                    onClose={() => setShowReport(false)}
                />
            )}
        </div>
    )
}

export default PostDetail
