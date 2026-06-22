import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api, { BASE_URL } from '../api'
import { useAuth } from '../hooks/useAuth'
import { Link } from 'react-router-dom'
import { useTimeAgo } from '../hooks/useTimeAgo'
import { useTheme } from '../hooks/useTheme'
import PostItem from './PostItem'
import type { Post } from '../types'

interface UserPost {
    _id: string
    title: string
    content: string
    upvotes: number
    downvotes: number
    createdAt: string
}

interface UserComment {
    _id: string
    content: string
    postId: { _id: string; title: string } | null
    createdAt: string
}

const UserPostItem = ({ post }: { post: UserPost }) => {
    const timeAgo = useTimeAgo(post.createdAt)
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    return (
        <div
            className={`rounded-lg p-4 transition-all border ${
                isDark
                    ? 'bg-[#1a1a1c] border-white/5 hover:border-white/10'
                    : 'bg-white border-gray-200 hover:border-gray-300'
            }`}
        >
            <Link
                to={`/posts/${post._id}`}
                className="text-orange-400 hover:text-orange-300 font-medium"
            >
                {post.title}
            </Link>
            <p
                className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}
            >
                {post.upvotes - post.downvotes} votes · {timeAgo}
            </p>
        </div>
    )
}

const UserCommentItem = ({ comment }: { comment: UserComment }) => {
    const timeAgo = useTimeAgo(comment.createdAt)
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    return (
        <div
            className={`rounded-lg p-4 transition-all border ${
                isDark
                    ? 'bg-[#1a1a1c] border-white/5 hover:border-white/10'
                    : 'bg-white border-gray-200 hover:border-gray-300'
            }`}
        >
            <p
                className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
            >
                {comment.content}
            </p>
            <div
                className={`flex items-center gap-2 text-xs mt-2 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}
            >
                <span>on</span>
                <Link
                    to={`/posts/${comment.postId?._id}`}
                    className="text-orange-400 hover:text-orange-300"
                >
                    {comment.postId?.title || 'deleted post'}
                </Link>
                <span>·</span>
                <span>{timeAgo}</span>
            </div>
        </div>
    )
}

const ProfilePage = () => {
    const { user, refreshUser } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const queryClient = useQueryClient()
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [description, setDescription] = useState(user?.description || '')
    const [email, setEmail] = useState(user?.email || '')
    const [isEditing, setIsEditing] = useState(false)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'posts' | 'comments' | 'saved'>(
        'posts'
    )

    const { data: userPosts = [], isLoading: postsLoading } = useQuery<
        UserPost[]
    >({
        queryKey: ['userPosts'],
        queryFn: async () => {
            const { data } = await api.get('/user/posts')
            return data
        },
        enabled: !!user
    })

    const { data: userComments = [], isLoading: commentsLoading } = useQuery<
        UserComment[]
    >({
        queryKey: ['userComments'],
        queryFn: async () => {
            const { data } = await api.get('/user/comments')
            return data
        },
        enabled: !!user
    })

    const { data: karma } = useQuery({
        queryKey: ['karma'],
        queryFn: async () => {
            const { data } = await api.get('/user/karma')
            return data
        },
        enabled: !!user
    })

    const { data: savedPosts = [], isLoading: savedLoading } = useQuery<Post[]>(
        {
            queryKey: ['savedPosts'],
            queryFn: async () => {
                const { data } = await api.get('/saved-posts')
                return data
            },
            enabled: !!user
        }
    )

    const updateProfileMutation = useMutation({
        mutationFn: (data: { description?: string; email?: string }) =>
            api.put('/auth/profile', data),
        onSuccess: () => {
            refreshUser()
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            setIsEditing(false)
        }
    })

    const uploadPictureMutation = useMutation({
        mutationFn: (file: File) => {
            const formData = new FormData()
            formData.append('picture', file)
            return api.post('/auth/profile/picture', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            })
        },
        onSuccess: () => {
            refreshUser()
            setPreviewUrl(null)
        }
    })

    const profilePictureUrl = user?.profilePicture
        ? `${BASE_URL}/${user.profilePicture}`
        : null

    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5 shadow-lg'
        : 'bg-white border-gray-200 shadow'
    const inputClass = isDark
        ? 'bg-[#1a1a1c] border-gray-700 text-white'
        : 'bg-white border-gray-300 text-gray-900'
    const labelClass = isDark ? 'text-gray-400' : 'text-gray-600'
    const valueClass = isDark ? 'text-white' : 'text-gray-900'
    const btnClass = isDark
        ? 'bg-white/5 hover:bg-white/10 text-gray-300'
        : 'bg-gray-200 hover:bg-gray-300 text-gray-700'

    return (
        <div className="max-w-2xl mx-auto py-8">
            <div className={`rounded-xl p-6 border mb-6 ${cardClass}`}>
                <div className="flex items-start gap-6">
                    <div
                        className={`w-28 h-28 rounded-full overflow-hidden flex-shrink-0 ring-4 ${isDark ? 'ring-white/5' : 'ring-gray-200'}`}
                    >
                        {previewUrl || profilePictureUrl ? (
                            <img
                                src={previewUrl || profilePictureUrl!}
                                alt="avatar"
                                className="w-full h-full object-cover"
                                loading="lazy"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-5xl">
                                🕵️
                            </div>
                        )}
                    </div>
                    <div className="flex-1">
                        <h2 className={`text-2xl font-bold ${valueClass}`}>
                            {user?.username}
                        </h2>
                        <p
                            className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}
                        >
                            {user?.email || 'No email set'}
                        </p>
                        <p
                            className={`text-sm mt-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                        >
                            {user?.description || 'No description yet.'}
                        </p>
                        {karma && (
                            <p
                                className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                            >
                                Karma: {karma.total} (post: {karma.postKarma},
                                comment: {karma.commentKarma})
                            </p>
                        )}
                        <div className="flex gap-2 mt-4">
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="text-sm text-orange-400 hover:text-orange-300 transition-colors"
                            >
                                Change picture
                            </button>
                            {previewUrl && (
                                <button
                                    onClick={() => {
                                        const file =
                                            fileInputRef.current?.files?.[0]
                                        if (file)
                                            uploadPictureMutation.mutate(file)
                                    }}
                                    disabled={uploadPictureMutation.isPending}
                                    className="text-sm text-green-400 hover:text-green-300 transition-colors"
                                >
                                    {uploadPictureMutation.isPending
                                        ? 'Uploading…'
                                        : 'Save picture'}
                                </button>
                            )}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    if (file) {
                                        const reader = new FileReader()
                                        reader.onloadend = () =>
                                            setPreviewUrl(
                                                reader.result as string
                                            )
                                        reader.readAsDataURL(file)
                                    }
                                }}
                            />
                        </div>
                    </div>
                    <button
                        onClick={() => setIsEditing(true)}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition ${btnClass}`}
                    >
                        Edit profile
                    </button>
                </div>
            </div>

            {isEditing && (
                <div className={`rounded-xl p-6 border mb-6 ${cardClass}`}>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault()
                            updateProfileMutation.mutate({ description, email })
                        }}
                        className="space-y-4"
                    >
                        <div>
                            <label
                                className={`block text-xs mb-1 ${labelClass}`}
                            >
                                Username
                            </label>
                            <input
                                type="text"
                                value={user?.username}
                                disabled
                                className={`w-full border rounded-lg p-2.5 text-sm opacity-50 ${inputClass}`}
                            />
                        </div>
                        <div>
                            <label
                                className={`block text-xs mb-1 ${labelClass}`}
                            >
                                Email
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className={`w-full border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${inputClass}`}
                            />
                        </div>
                        <div>
                            <label
                                className={`block text-xs mb-1 ${labelClass}`}
                            >
                                Description
                            </label>
                            <textarea
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                rows={4}
                                className={`w-full border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 resize-none ${inputClass}`}
                            />
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={updateProfileMutation.isPending}
                                className="bg-orange-600 hover:bg-orange-700 text-white px-5 py-2 rounded-full text-sm font-medium transition-all"
                            >
                                {updateProfileMutation.isPending
                                    ? 'Saving…'
                                    : 'Save'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsEditing(false)}
                                className={`px-5 py-2 rounded-full text-sm font-medium transition ${btnClass}`}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className={`rounded-xl overflow-hidden border ${cardClass}`}>
                <div
                    className={`flex border-b ${isDark ? 'border-white/5' : 'border-gray-200'}`}
                >
                    <button
                        onClick={() => setActiveTab('posts')}
                        className={`flex-1 py-3 text-sm font-medium transition-all ${activeTab === 'posts' ? 'text-orange-500 border-b-2 border-orange-500' : isDark ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-800'}`}
                    >
                        Posts
                    </button>
                    <button
                        onClick={() => setActiveTab('comments')}
                        className={`flex-1 py-3 text-sm font-medium transition-all ${activeTab === 'comments' ? 'text-orange-500 border-b-2 border-orange-500' : isDark ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-800'}`}
                    >
                        Comments
                    </button>
                    <button
                        onClick={() => setActiveTab('saved')}
                        className={`flex-1 py-3 text-sm font-medium transition-all ${activeTab === 'saved' ? 'text-orange-500 border-b-2 border-orange-500' : isDark ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-800'}`}
                    >
                        Saved
                    </button>
                </div>
                <div className="p-4 space-y-3">
                    {activeTab === 'posts' &&
                        (postsLoading ? (
                            <p
                                className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                            >
                                Loading…
                            </p>
                        ) : userPosts.length === 0 ? (
                            <p
                                className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}
                            >
                                No posts yet.
                            </p>
                        ) : (
                            userPosts.map((post) => (
                                <UserPostItem key={post._id} post={post} />
                            ))
                        ))}
                    {activeTab === 'comments' &&
                        (commentsLoading ? (
                            <p
                                className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                            >
                                Loading…
                            </p>
                        ) : userComments.length === 0 ? (
                            <p
                                className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}
                            >
                                No comments yet.
                            </p>
                        ) : (
                            userComments.map((comment) => (
                                <UserCommentItem
                                    key={comment._id}
                                    comment={comment}
                                />
                            ))
                        ))}
                    {activeTab === 'saved' &&
                        (savedLoading ? (
                            <p
                                className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                            >
                                Loading…
                            </p>
                        ) : savedPosts.length === 0 ? (
                            <p
                                className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}
                            >
                                No saved posts.
                            </p>
                        ) : (
                            savedPosts.map((post: Post) => (
                                <PostItem
                                    key={post._id}
                                    post={post}
                                    onVote={() =>
                                        queryClient.invalidateQueries({
                                            queryKey: ['savedPosts']
                                        })
                                    }
                                />
                            ))
                        ))}
                </div>
            </div>
        </div>
    )
}

export default ProfilePage
