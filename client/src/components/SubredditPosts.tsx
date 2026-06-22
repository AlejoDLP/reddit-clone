import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import api from '../api'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import PostList from './PostList'
import CreatePost from './CreatePost'

interface BanInfo {
    _id: string
    user: { _id: string; username: string }
    bannedBy: { _id: string; username: string }
    reason: string
    expiresAt: string | null
    createdAt: string
}

interface ModeratorInfo {
    _id: string
    user: { _id: string; username: string }
}

interface FlairInfo {
    _id: string
    subreddit: string
    user: { _id: string; username: string }
    text: string
    color: string
    createdAt: string
}

interface ReportInfo {
    _id: string
    postId?: { _id: string; title: string } | null
    commentId?: { _id: string; content: string } | null
    reportedBy: { _id: string; username: string }
    reason: string
    status: 'open' | 'resolved' | 'ignored'
    createdAt: string
}

interface SubredditInfo {
    _id: string
    name: string
    description: string
    createdBy: { _id: string; username: string }
    rules: string[]
    createdAt: string
}

const SubredditPosts = () => {
    const { subreddit } = useParams<{ subreddit: string }>()
    const navigate = useNavigate()
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [sort, setSort] = useState('new')
    const [selectedFlair, setSelectedFlair] = useState('')
    const [isEditing, setIsEditing] = useState(false)
    const [editName, setEditName] = useState(subreddit || '')
    const [editDescription, setEditDescription] = useState('')
    const [editRules, setEditRules] = useState<string[]>([])
    const [showModPanel, setShowModPanel] = useState(false)
    const [banUsername, setBanUsername] = useState('')
    const [banReason, setBanReason] = useState('')
    const [banDuration, setBanDuration] = useState('0')
    const [modUsername, setModUsername] = useState('')
    const [flairUsername, setFlairUsername] = useState('')
    const [flairText, setFlairText] = useState('')
    const [flairColor, setFlairColor] = useState('#ffffff')
    const [editFlairText, setEditFlairText] = useState('')
    const [editFlairColor, setEditFlairColor] = useState('#ffffff')
    const [editingFlairUserId, setEditingFlairUserId] = useState<string | null>(
        null
    )
    const queryClient = useQueryClient()

    const { data: sub, isLoading: subLoading } = useQuery<SubredditInfo>({
        queryKey: ['subreddit', subreddit],
        queryFn: async () => {
            const { data } = await api.get(`/subreddits/${subreddit}`)
            return data
        },
        enabled: !!subreddit
    })

    const { data: isSubscribed } = useQuery<boolean>({
        queryKey: ['isSubscribed', subreddit],
        queryFn: async () => {
            const { data: subs } = await api.get<SubredditInfo[]>(
                '/subreddits/subscribed/all'
            )
            return subs.some((s) => s.name === subreddit)
        },
        enabled: !!user
    })

    const subscribeMutation = useMutation({
        mutationFn: () => api.post(`/subreddits/${subreddit}/subscribe`),
        onSuccess: (res) => {
            queryClient.invalidateQueries({
                queryKey: ['isSubscribed', subreddit]
            })
            toast.success(res.data.subscribed ? 'Subscribed' : 'Unsubscribed')
        }
    })

    const editMutation = useMutation({
        mutationFn: ({
            name,
            description,
            rules
        }: {
            name: string
            description: string
            rules: string[]
        }) => api.put(`/subreddits/${subreddit}`, { name, description, rules }),
        onSuccess: (res) => {
            queryClient.invalidateQueries({
                queryKey: ['subreddit', subreddit]
            })
            queryClient.invalidateQueries({ queryKey: ['subreddits'] })
            setIsEditing(false)
            if (res.data.name !== subreddit)
                navigate(`/r/${res.data.name}`, { replace: true })
        }
    })

    const banMutation = useMutation({
        mutationFn: () =>
            api.post(`/subreddits/${subreddit}/ban`, {
                username: banUsername,
                reason: banReason,
                duration: parseInt(banDuration)
            }),
        onSuccess: () => {
            setBanUsername('')
            setBanReason('')
            setBanDuration('0')
            queryClient.invalidateQueries({ queryKey: ['bans', subreddit] })
        }
    })

    const unbanMutation = useMutation({
        mutationFn: (userId: string) =>
            api.delete(`/subreddits/${subreddit}/ban/${userId}`),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['bans', subreddit] })
    })

    const addModMutation = useMutation({
        mutationFn: () =>
            api.post(`/subreddits/${subreddit}/moderators`, {
                username: modUsername
            }),
        onSuccess: () => {
            setModUsername('')
            queryClient.invalidateQueries({
                queryKey: ['moderators', subreddit]
            })
            toast.success('Moderator added')
        }
    })

    const removeModMutation = useMutation({
        mutationFn: (userId: string) =>
            api.delete(`/subreddits/${subreddit}/moderators/${userId}`),
        onSuccess: () =>
            queryClient.invalidateQueries({
                queryKey: ['moderators', subreddit]
            })
    })

    const setFlairMutation = useMutation({
        mutationFn: (data: { username: string; text: string; color: string }) =>
            api.post(`/subreddits/${subreddit}/flair`, data),
        onSuccess: () => {
            setFlairUsername('')
            setFlairText('')
            setFlairColor('#ffffff')
            setEditingFlairUserId(null)
            queryClient.invalidateQueries({ queryKey: ['flairs', subreddit] })
            toast.success('Flair set')
        }
    })

    const resolveReportMutation = useMutation({
        mutationFn: (reportId: string) =>
            api.put(`/reports/${reportId}`, { status: 'resolved' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['reports', subreddit] })
            toast.success('Report resolved')
        }
    })

    const ignoreReportMutation = useMutation({
        mutationFn: (reportId: string) =>
            api.put(`/reports/${reportId}`, { status: 'ignored' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['reports', subreddit] })
            toast.success('Report ignored')
        }
    })

    const { data: bans = [] } = useQuery<BanInfo[]>({
        queryKey: ['bans', subreddit],
        queryFn: async () => {
            const { data } = await api.get(`/subreddits/${subreddit}/bans`)
            return data
        },
        enabled: showModPanel && !!sub && user?.id === sub.createdBy?._id
    })

    const { data: moderators = [] } = useQuery<ModeratorInfo[]>({
        queryKey: ['moderators', subreddit],
        queryFn: async () => {
            const { data } = await api.get(
                `/subreddits/${subreddit}/moderators`
            )
            return data
        },
        enabled: showModPanel && !!sub && user?.id === sub.createdBy?._id
    })

    const { data: reports = [] } = useQuery<ReportInfo[]>({
        queryKey: ['reports', subreddit],
        queryFn: async () => {
            const { data } = await api.get(`/reports`, {
                params: { subreddit }
            })
            return data
        },
        enabled:
            showModPanel &&
            !!sub &&
            (user?.id === sub.createdBy?._id ||
                moderators.some((m) => m.user._id === user?.id))
    })

    const { data: flairs = [] } = useQuery<FlairInfo[]>({
        queryKey: ['flairs', subreddit],
        queryFn: async () => {
            const { data } = await api.get(`/subreddits/${subreddit}/flairs`)
            return data
        },
        enabled:
            showModPanel &&
            !!sub &&
            (user?.id === sub.createdBy?._id ||
                moderators.some((m) => m.user._id === user?.id))
    })

    const removeFlairMutation = useMutation({
        mutationFn: (userId: string) =>
            api.delete(`/subreddits/${subreddit}/flair/${userId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['flairs', subreddit] })
            toast.success('Flair removed')
        }
    })

    const isCreator = user?.id === sub?.createdBy?._id
    const isSubredditCreator = isCreator

    const inputClass = isDark
        ? 'bg-[#1a1a1c] border-gray-700 text-white placeholder-gray-500 focus:ring-orange-500/50'
        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:ring-orange-500'
    const btnCancelClass = isDark
        ? 'bg-white/5 hover:bg-white/10 text-gray-300'
        : 'bg-gray-100 hover:bg-gray-200 text-gray-700'

    if (subLoading)
        return (
            <div className="text-center py-8 text-gray-400">
                Loading community...
            </div>
        )
    if (!sub)
        return (
            <div className="text-center py-8 text-gray-400">
                Community not found
            </div>
        )

    const rules = sub.rules || []

    return (
        <div>
            <div className="flex items-start gap-4 mb-4">
                <div className="flex-1">
                    <div className="flex items-center gap-3">
                        <h2
                            className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}
                        >
                            r/{sub.name}
                        </h2>
                        {isCreator && !isEditing && (
                            <>
                                <button
                                    onClick={() => {
                                        setEditName(sub.name)
                                        setEditDescription(
                                            sub.description || ''
                                        )
                                        setEditRules(rules)
                                        setIsEditing(true)
                                    }}
                                    className="text-sm text-gray-400 hover:text-orange-400 transition-colors"
                                >
                                    ✏️
                                </button>
                                <button
                                    onClick={() =>
                                        setShowModPanel(!showModPanel)
                                    }
                                    className="text-sm text-gray-400 hover:text-yellow-400 transition-colors"
                                >
                                    🛡️ Moderate
                                </button>
                            </>
                        )}
                        {!isCreator && (
                            <button
                                onClick={() => subscribeMutation.mutate()}
                                disabled={subscribeMutation.isPending}
                                className={`text-sm px-3 py-1 rounded-full font-medium transition ${
                                    isSubscribed
                                        ? 'bg-orange-600 text-white hover:bg-orange-700'
                                        : isDark
                                          ? 'bg-white/10 text-gray-400 hover:bg-white/20'
                                          : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                                }`}
                            >
                                {isSubscribed ? 'Subscribed' : 'Subscribe'}
                            </button>
                        )}
                    </div>
                    {isEditing ? (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault()
                                editMutation.mutate({
                                    name: editName,
                                    description: editDescription,
                                    rules: editRules
                                })
                            }}
                            className="mt-2 space-y-2"
                        >
                            <input
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                placeholder="Community name"
                                className={`w-full max-w-xs border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 ${inputClass}`}
                                required
                            />
                            <textarea
                                value={editDescription}
                                onChange={(e) =>
                                    setEditDescription(e.target.value)
                                }
                                placeholder="Description (optional)"
                                rows={2}
                                className={`w-full border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 resize-none ${inputClass}`}
                            />
                            <div>
                                <label className="block text-xs mb-1">
                                    Rules (one per line)
                                </label>
                                <textarea
                                    value={editRules.join('\n')}
                                    onChange={(e) =>
                                        setEditRules(e.target.value.split('\n'))
                                    }
                                    rows={4}
                                    className={`w-full border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 resize-none ${inputClass}`}
                                />
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={editMutation.isPending}
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-full text-xs font-medium"
                                >
                                    Save
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className={`px-4 py-1.5 rounded-full text-xs font-medium ${btnCancelClass}`}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    ) : (
                        <>
                            {sub.description && (
                                <p
                                    className={`mt-1 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                                >
                                    {sub.description}
                                </p>
                            )}
                            {rules.length > 0 && (
                                <div className="mt-3">
                                    <h4
                                        className={`text-sm font-semibold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                                    >
                                        Rules
                                    </h4>
                                    <ol className="list-decimal list-inside text-sm space-y-1 mt-1">
                                        {rules.map((rule, idx) => (
                                            <li
                                                key={idx}
                                                className={
                                                    isDark
                                                        ? 'text-gray-400'
                                                        : 'text-gray-600'
                                                }
                                            >
                                                {rule}
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            )}
                        </>
                    )}
                </div>
                <div className="flex gap-2 items-start">
                    <select
                        value={selectedFlair}
                        onChange={(e) => setSelectedFlair(e.target.value)}
                        className={`text-sm rounded-full px-4 py-2 border appearance-none outline-none focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${isDark ? 'bg-[#1a1a1c] border-gray-700 text-white' : 'bg-white border-gray-300 text-gray-900'}`}
                        style={{
                            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M6 8L1 3h10z' fill='%23${isDark ? 'fff' : '000'}'/%3E%3C/svg%3E")`,
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'right 12px center',
                            backgroundSize: '12px',
                            paddingRight: '2rem'
                        }}
                    >
                        <option value="">All flairs</option>
                        <option value="Discussion">Discussion</option>
                        <option value="Question">Question</option>
                        <option value="News">News</option>
                    </select>
                    {['new', 'top'].map((s) => (
                        <button
                            key={s}
                            onClick={() => setSort(s)}
                            className={`text-sm px-4 py-2 rounded-full transition ${sort === s ? 'bg-orange-600 text-white' : isDark ? 'bg-white/10 text-gray-400' : 'bg-gray-200 text-gray-600'}`}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </div>

            {showModPanel && isCreator && (
                <div
                    className={`rounded-xl p-4 border mb-4 ${isDark ? 'bg-[#1a1a1c] border-white/5' : 'bg-white border-gray-200'}`}
                >
                    <h3
                        className={`text-lg font-semibold mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}
                    >
                        Moderation
                    </h3>

                    {/* Ban a user */}
                    <div className="mb-4">
                        <h4
                            className={`text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                        >
                            Ban a user
                        </h4>
                        <div className="flex gap-2 flex-wrap">
                            <input
                                value={banUsername}
                                onChange={(e) => setBanUsername(e.target.value)}
                                placeholder="Username"
                                className={`${inputClass} rounded-lg p-2 text-sm`}
                            />
                            <input
                                value={banReason}
                                onChange={(e) => setBanReason(e.target.value)}
                                placeholder="Reason (optional)"
                                className={`${inputClass} rounded-lg p-2 text-sm`}
                            />
                            <input
                                value={banDuration}
                                onChange={(e) => setBanDuration(e.target.value)}
                                placeholder="Hours (0=perm)"
                                type="number"
                                className={`${inputClass} rounded-lg p-2 text-sm w-24`}
                            />
                            <button
                                onClick={() => banMutation.mutate()}
                                disabled={banMutation.isPending || !banUsername}
                                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-full text-xs font-medium"
                            >
                                Ban
                            </button>
                        </div>
                    </div>

                    {/* Banned users list */}
                    {bans.length > 0 && (
                        <div className="mb-4">
                            <h4
                                className={`text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                            >
                                Banned users
                            </h4>
                            <ul className="space-y-1">
                                {bans.map((ban) => (
                                    <li
                                        key={ban._id}
                                        className="flex items-center justify-between text-sm"
                                    >
                                        <span
                                            className={
                                                isDark
                                                    ? 'text-gray-300'
                                                    : 'text-gray-700'
                                            }
                                        >
                                            {ban.user.username} –{' '}
                                            {ban.reason || 'No reason'}{' '}
                                            {ban.expiresAt
                                                ? `(expires ${new Date(ban.expiresAt).toLocaleDateString()})`
                                                : '(permanent)'}
                                        </span>
                                        <button
                                            onClick={() =>
                                                unbanMutation.mutate(
                                                    ban.user._id
                                                )
                                            }
                                            className="text-xs text-green-400 hover:text-green-300"
                                        >
                                            Unban
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Moderators */}
                    <div className="mb-4">
                        <h4
                            className={`text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                        >
                            Moderators
                        </h4>
                        <div className="flex gap-2 mb-2">
                            <input
                                value={modUsername}
                                onChange={(e) => setModUsername(e.target.value)}
                                placeholder="Username"
                                className={`${inputClass} rounded-lg p-2 text-sm`}
                            />
                            <button
                                onClick={() => addModMutation.mutate()}
                                disabled={
                                    addModMutation.isPending || !modUsername
                                }
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-full text-xs font-medium"
                            >
                                Add
                            </button>
                        </div>
                        {moderators.length > 0 && (
                            <ul className="space-y-1">
                                {moderators.map((mod) => (
                                    <li
                                        key={mod._id}
                                        className="flex items-center justify-between text-sm"
                                    >
                                        <span
                                            className={
                                                isDark
                                                    ? 'text-gray-300'
                                                    : 'text-gray-700'
                                            }
                                        >
                                            {mod.user.username}
                                        </span>
                                        <button
                                            onClick={() =>
                                                removeModMutation.mutate(
                                                    mod.user._id
                                                )
                                            }
                                            className="text-xs text-red-400 hover:text-red-300"
                                        >
                                            Remove
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {/* Set User Flair */}
                    <div className="mb-4">
                        <h4
                            className={`text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                        >
                            Set User Flair
                        </h4>
                        <div className="flex gap-2 flex-wrap">
                            <input
                                value={flairUsername}
                                onChange={(e) =>
                                    setFlairUsername(e.target.value)
                                }
                                placeholder="Username"
                                className={`${inputClass} rounded-lg p-2 text-sm`}
                            />
                            <input
                                value={flairText}
                                onChange={(e) => setFlairText(e.target.value)}
                                placeholder="Flair text"
                                className={`${inputClass} rounded-lg p-2 text-sm`}
                            />
                            <input
                                value={flairColor}
                                onChange={(e) => setFlairColor(e.target.value)}
                                type="color"
                                className="w-10 h-10 rounded"
                            />
                            <button
                                onClick={() =>
                                    setFlairMutation.mutate({
                                        username: flairUsername,
                                        text: flairText,
                                        color: flairColor
                                    })
                                }
                                disabled={
                                    setFlairMutation.isPending ||
                                    !flairUsername ||
                                    !flairText
                                }
                                className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-full text-xs font-medium"
                            >
                                Set
                            </button>
                        </div>
                    </div>

                    {/* Manage Flairs */}
                    <div className="mb-4">
                        <h4
                            className={`text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                        >
                            Manage Flairs
                        </h4>
                        {flairs.length === 0 ? (
                            <p
                                className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}
                            >
                                No flairs assigned.
                            </p>
                        ) : (
                            <ul className="space-y-1 mb-3">
                                {flairs.map((flair) => (
                                    <li
                                        key={flair._id}
                                        className="flex items-center justify-between text-sm"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span
                                                className={
                                                    isDark
                                                        ? 'text-gray-300'
                                                        : 'text-gray-700'
                                                }
                                            >
                                                {flair.user.username}
                                            </span>
                                            {editingFlairUserId ===
                                            flair.user._id ? (
                                                <div className="flex items-center gap-1">
                                                    <input
                                                        value={editFlairText}
                                                        onChange={(e) =>
                                                            setEditFlairText(
                                                                e.target.value
                                                            )
                                                        }
                                                        placeholder="text"
                                                        className={`${inputClass} rounded-lg p-1 text-xs w-20`}
                                                    />
                                                    <input
                                                        type="color"
                                                        value={editFlairColor}
                                                        onChange={(e) =>
                                                            setEditFlairColor(
                                                                e.target.value
                                                            )
                                                        }
                                                        className="w-6 h-6 rounded"
                                                    />
                                                    <button
                                                        onClick={() => {
                                                            setFlairMutation.mutate(
                                                                {
                                                                    username:
                                                                        flair
                                                                            .user
                                                                            .username,
                                                                    text: editFlairText,
                                                                    color: editFlairColor
                                                                }
                                                            )
                                                        }}
                                                        className="text-xs text-blue-400"
                                                    >
                                                        Save
                                                    </button>
                                                    <button
                                                        onClick={() =>
                                                            setEditingFlairUserId(
                                                                null
                                                            )
                                                        }
                                                        className="text-xs text-gray-400"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <span
                                                    className="text-xs px-1.5 py-0.5 rounded-full"
                                                    style={{
                                                        backgroundColor:
                                                            flair.color,
                                                        color: '#fff'
                                                    }}
                                                >
                                                    {flair.text}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex gap-2">
                                            {editingFlairUserId !==
                                                flair.user._id && (
                                                <button
                                                    onClick={() => {
                                                        setEditingFlairUserId(
                                                            flair.user._id
                                                        )
                                                        setEditFlairText(
                                                            flair.text
                                                        )
                                                        setEditFlairColor(
                                                            flair.color
                                                        )
                                                    }}
                                                    className="text-xs text-blue-400 hover:text-blue-300"
                                                >
                                                    Edit
                                                </button>
                                            )}
                                            <button
                                                onClick={() =>
                                                    removeFlairMutation.mutate(
                                                        flair.user._id
                                                    )
                                                }
                                                className="text-xs text-red-400 hover:text-red-300"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {/* Reports */}
                    <div>
                        <h4
                            className={`text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                        >
                            Reports
                        </h4>
                        {reports.length === 0 ? (
                            <p
                                className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}
                            >
                                No open reports.
                            </p>
                        ) : (
                            <ul className="space-y-2">
                                {reports.map((report) => (
                                    <li
                                        key={report._id}
                                        className="border border-white/10 rounded p-2 text-xs"
                                    >
                                        <div className="flex justify-between">
                                            <span
                                                className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                                            >
                                                {report.postId
                                                    ? `Post: ${report.postId.title}`
                                                    : `Comment: ${report.commentId?.content?.slice(0, 50)}...`}
                                            </span>
                                            <span
                                                className={`${isDark ? 'text-gray-500' : 'text-gray-400'}`}
                                            >
                                                by {report.reportedBy.username}{' '}
                                                –{' '}
                                                {new Date(
                                                    report.createdAt
                                                ).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <p
                                            className={`mt-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                                        >
                                            {report.reason}
                                        </p>
                                        <div className="flex gap-2 mt-2">
                                            <button
                                                onClick={() =>
                                                    resolveReportMutation.mutate(
                                                        report._id
                                                    )
                                                }
                                                className="text-green-400 hover:text-green-300"
                                            >
                                                Resolve
                                            </button>
                                            <button
                                                onClick={() =>
                                                    ignoreReportMutation.mutate(
                                                        report._id
                                                    )
                                                }
                                                className="text-yellow-400 hover:text-yellow-300"
                                            >
                                                Ignore
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            )}

            <CreatePost initialSubreddit={sub.name} />
            <PostList
                subreddit={subreddit}
                sort={sort}
                flair={selectedFlair}
                isSubredditCreator={isSubredditCreator}
            />
        </div>
    )
}

export default SubredditPosts
