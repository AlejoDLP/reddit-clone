import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api, { BASE_URL } from '../api'
import { useTheme } from '../hooks/useTheme'
import PostItem from './PostItem'
import type { Post } from '../types'

const PublicProfile = () => {
    const { username } = useParams<{ username: string }>()
    const { theme } = useTheme()
    const isDark = theme === 'dark'

    const { data, isLoading } = useQuery({
        queryKey: ['user', username],
        queryFn: async () => {
            const { data } = await api.get(`/user/profile/${username}`)
            return data
        }
    })

    if (isLoading) {
        return (
            <div className="text-center py-12 text-gray-400">
                Loading user...
            </div>
        )
    }

    if (!data?.user) {
        return (
            <div className="text-center py-12 text-gray-400">
                User not found
            </div>
        )
    }

    const { user: profile, posts } = data

    return (
        <div className="max-w-3xl mx-auto py-8">
            <div
                className={`rounded-xl p-6 border mb-6 ${isDark ? 'bg-[#1a1a1c] border-white/5' : 'bg-white border-gray-200'}`}
            >
                <div className="flex items-start gap-4">
                    <div className="w-20 h-20 rounded-full overflow-hidden bg-gray-600 flex-shrink-0">
                        {profile.profilePicture ? (
                            <img
                                src={`${BASE_URL}/${profile.profilePicture}`}
                                alt="avatar"
                                className="w-full h-full object-cover"
                                loading="lazy"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-3xl">
                                🕵️
                            </div>
                        )}
                    </div>
                    <div>
                        <h2
                            className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}
                        >
                            {profile.username}
                        </h2>
                        <p
                            className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                        >
                            Karma: {profile.karma}
                        </p>
                        <p
                            className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                        >
                            Posts: {profile.postCount}
                        </p>
                        {profile.description && (
                            <p
                                className={`text-sm mt-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                            >
                                {profile.description}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            <h3
                className={`text-xl font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}
            >
                Recent posts
            </h3>
            {posts && posts.length > 0 ? (
                <div className="space-y-2">
                    {posts.map((post: Post) => (
                        <PostItem key={post._id} post={post} />
                    ))}
                </div>
            ) : (
                <p
                    className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}
                >
                    No posts yet.
                </p>
            )}
        </div>
    )
}

export default PublicProfile
