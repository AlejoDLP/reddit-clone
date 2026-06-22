import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import toast from 'react-hot-toast'
import api, { BASE_URL } from '../api'
import VoteButtons from './VoteButtons'
import { useTimeAgo } from '../hooks/useTimeAgo'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import ReportModal from './ReportModal'
import ImageCarousel from './ImageCarousel'
import type { Post } from '../types'
import Skeleton from './Skeleton'

interface Props {
    post: Post
    onVote?: () => void
    isSubredditCreator?: boolean
    isModerator?: boolean
    isLoading?: boolean
}

const PostItem = ({
    post,
    onVote,
    isSubredditCreator,
    isModerator,
    isLoading
}: Props) => {
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [editing, setEditing] = useState(false)
    const [editTitle, setEditTitle] = useState(post.title)
    const [editContent, setEditContent] = useState(post.content)
    const [isSaved, setIsSaved] = useState(false)
    const [showReport, setShowReport] = useState(false)
    const isOwner = user?.id === post.userId._id
    const canModerate = isSubredditCreator || isModerator
    const timeAgo = useTimeAgo(post.createdAt)
    const userVote = post.userVote || 0
    const queryClient = useQueryClient()

    const { data: userFlair } = useQuery({
        queryKey: ['userFlair', post.subreddit?.name, post.userId._id],
        queryFn: async () => {
            if (!post.subreddit?.name) return null
            const { data } = await api.get(
                `/subreddits/${post.subreddit.name}/flair/${post.userId._id}`
            )
            return data
        },
        enabled: !!post.subreddit?.name
    })

    const editMutation = useMutation({
        mutationFn: () =>
            api.put(`/posts/${post._id}`, {
                title: editTitle,
                content: editContent
            }),
        onSuccess: () => {
            setEditing(false)
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            toast.success('Post updated')
        },
        onError: () => toast.error('Failed to update post')
    })
    const deleteMutation = useMutation({
        mutationFn: () => api.delete(`/posts/${post._id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            toast.success('Post deleted')
        },
        onError: () => toast.error('Failed to delete post')
    })
    const saveMutation = useMutation({
        mutationFn: () => api.post('/saved-posts', { postId: post._id }),
        onSuccess: (res) => {
            setIsSaved(res.data.saved)
            toast.success(res.data.saved ? 'Post saved' : 'Post unsaved')
        }
    })
    const pinMutation = useMutation({
        mutationFn: () => api.put(`/posts/${post._id}/pin`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            toast.success(post.pinned ? 'Post unpinned' : 'Post pinned')
        }
    })

    const canDelete = isOwner || canModerate

    const sharePost = () => {
        const url = `${window.location.origin}/posts/${post._id}`
        navigator.clipboard
            .writeText(url)
            .then(() => toast.success('Link copied to clipboard'))
    }

    if (isLoading) {
        return (
            <div className="bg-[#1a1a1c] border border-white/5 rounded-xl p-3 mb-2 flex gap-2">
                <div className="flex flex-col items-center gap-1">
                    <Skeleton className="w-5 h-5 rounded" />
                    <Skeleton className="w-5 h-5 rounded" />
                </div>
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                </div>
            </div>
        )
    }

    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5 hover:border-white/10 shadow-sm'
        : 'bg-white border-gray-200 shadow-sm'
    const voteColClass = isDark ? 'bg-[#121213]' : 'bg-gray-100'
    const inputClass = isDark
        ? 'bg-[#1a1a1c] border-gray-700 text-white focus:ring-blue-500/50'
        : 'bg-white border-gray-300 text-gray-900 focus:ring-blue-500'
    const btnCancelClass = isDark
        ? 'bg-white/10 hover:bg-white/20 text-gray-300'
        : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
    const metaTextClass = isDark ? 'text-gray-500' : 'text-gray-600'
    const authorClass = isDark ? 'text-gray-300' : 'text-gray-700'
    const titleClass = isDark
        ? 'text-white hover:text-orange-400'
        : 'text-gray-900 hover:text-orange-600'
    const actionClass = isDark
        ? 'text-gray-500 hover:text-gray-300'
        : 'text-gray-600 hover:text-gray-800'

    return (
        <div className={`rounded-xl mb-2 overflow-hidden border ${cardClass}`}>
            <div className="flex">
                <div
                    className={`py-2 px-1 sm:px-2 flex flex-col items-center min-w-[40px] sm:min-w-[56px] ${voteColClass}`}
                >
                    <VoteButtons
                        postId={post._id}
                        upvotes={post.upvotes}
                        downvotes={post.downvotes}
                        userVote={userVote}
                        onVote={onVote}
                    />
                </div>
                <div className="flex-1 p-2 sm:p-4 min-w-0">
                    {editing ? (
                        <div className="space-y-2">
                            <input
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className={`w-full border rounded-lg p-2 text-sm ${inputClass}`}
                            />
                            <textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                rows={3}
                                className={`w-full border rounded-lg p-2 text-sm resize-none ${inputClass}`}
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={() => editMutation.mutate()}
                                    disabled={editMutation.isPending}
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-full text-xs font-medium"
                                >
                                    Save
                                </button>
                                <button
                                    onClick={() => setEditing(false)}
                                    className={`px-3 py-1 rounded-full text-xs font-medium ${btnCancelClass}`}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div
                                className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mb-1 ${metaTextClass}`}
                            >
                                {post.flair && (
                                    <span className="bg-orange-600 text-white px-1.5 py-0.5 rounded-full text-xs font-medium">
                                        {post.flair}
                                    </span>
                                )}
                                {post.pinned && (
                                    <span className="text-yellow-500 text-xs font-bold">
                                        📌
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
                                            loading="lazy"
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
                            <Link
                                to={`/posts/${post._id}`}
                                className={`text-base sm:text-lg font-semibold transition-colors ${titleClass}`}
                            >
                                {post.title}
                            </Link>
                            {post.content && (
                                <div
                                    className={`markdown-content mt-1 line-clamp-3 text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                                >
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {post.content}
                                    </ReactMarkdown>
                                </div>
                            )}
                            {post.images && post.images.length > 0 && (
                                <div className="mt-2">
                                    <ImageCarousel images={post.images} />
                                </div>
                            )}
                            {post.linkPreview && (
                                <a
                                    href={post.linkPreview.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-2 block rounded-lg border border-white/10 overflow-hidden hover:border-white/20 transition"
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
                                className={`flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs ${actionClass}`}
                            >
                                <Link
                                    to={`/posts/${post._id}`}
                                    className="hover:text-gray-300 transition-colors flex items-center gap-1"
                                >
                                    <svg
                                        className="w-3.5 h-3.5"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                                        />
                                    </svg>
                                    Comments
                                </Link>
                                <button
                                    onClick={sharePost}
                                    className="hover:text-gray-300 transition-colors"
                                >
                                    🔗 Share
                                </button>
                                <button
                                    onClick={() => saveMutation.mutate()}
                                    className={`hover:text-orange-400 transition-colors ${isSaved ? 'text-orange-500' : ''}`}
                                >
                                    {isSaved ? '🔖 Saved' : '🔖 Save'}
                                </button>
                                {canModerate && (
                                    <button
                                        onClick={() => pinMutation.mutate()}
                                        className={`hover:text-yellow-400 transition-colors ${post.pinned ? 'text-yellow-500' : ''}`}
                                    >
                                        📌 {post.pinned ? 'Unpin' : 'Pin'}
                                    </button>
                                )}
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
                                        className="hover:text-red-400 transition-colors"
                                    >
                                        🗑️ Delete
                                    </button>
                                )}
                                {isOwner && (
                                    <button
                                        onClick={() => setEditing(true)}
                                        className="hover:text-blue-400 transition-colors"
                                    >
                                        ✏️ Edit
                                    </button>
                                )}
                                <button
                                    onClick={() => setShowReport(true)}
                                    className="hover:text-yellow-400 transition-colors"
                                >
                                    ⚠️ Report
                                </button>
                            </div>
                        </>
                    )}
                </div>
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

export default PostItem
