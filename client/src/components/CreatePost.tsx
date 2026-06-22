import { useState, useRef } from 'react'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import api from '../api'
import { useTheme } from '../hooks/useTheme'
import { useAuth } from '../hooks/useAuth'
import RichTextEditor from './RichTextEditor'

interface Subreddit {
    _id: string
    name: string
}
interface Props {
    initialSubreddit?: string
}

const getDraft = (userId: string | undefined) => {
    if (!userId) return {}
    try {
        const saved = localStorage.getItem(`postDraft_${userId}`)
        return saved ? JSON.parse(saved) : {}
    } catch {
        return {}
    }
}

const CreatePost = ({ initialSubreddit }: Props) => {
    const { user } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const draft = getDraft(user?.id)
    const [isOpen, setIsOpen] = useState(false)
    const [title, setTitle] = useState(draft.title || '')
    const [subreddit, setSubreddit] = useState(
        initialSubreddit || draft.subreddit || ''
    )
    const [flair, setFlair] = useState(draft.flair || '')
    const [images, setImages] = useState<File[]>([])
    const [showPreview, setShowPreview] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const queryClient = useQueryClient()

    // Controlled content state – initially from draft
    const [content, setContent] = useState(draft.content || '')
    const [editorText, setEditorText] = useState('')

    const { data: subreddits = [] } = useQuery<Subreddit[]>({
        queryKey: ['subreddits'],
        queryFn: async () => {
            const { data } = await api.get('/subreddits')
            return data
        }
    })

    const mutation = useMutation({
        mutationFn: (formData: FormData) =>
            api.post('/posts', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] })
            if (user?.id) localStorage.removeItem(`postDraft_${user.id}`)
            setTitle('')
            setContent('') // <-- clears editor
            setEditorText('')
            if (!initialSubreddit) setSubreddit('')
            setFlair('')
            setImages([])
            setIsOpen(false)
            setShowPreview(false)
        }
    })

    const saveDraft = () => {
        if (!user?.id) return
        const draft = { title, content, subreddit, flair }
        localStorage.setItem(`postDraft_${user.id}`, JSON.stringify(draft))
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!title.trim() || !subreddit) return
        const formData = new FormData()
        formData.append('title', title)
        formData.append('content', content || '')
        formData.append('subreddit', subreddit)
        if (flair.trim()) formData.append('flair', flair)
        images.forEach((file) => formData.append('images', file))
        mutation.mutate(formData)
    }

    const handleClose = () => {
        saveDraft()
        setIsOpen(false)
        setShowPreview(false)
    }

    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5 shadow-lg'
        : 'bg-white border-gray-200 shadow'
    const inputClass = isDark
        ? 'bg-[#1a1a1c] border-gray-700 text-white placeholder-gray-500'
        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
    const btnCancelClass = isDark
        ? 'bg-white/5 hover:bg-white/10 text-gray-300'
        : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
    const hasContent =
        title.trim().length > 0 &&
        (editorText.trim().length > 0 || content.trim().length > 0)

    return (
        <div className="mb-4">
            {!isOpen ? (
                <button
                    onClick={() => setIsOpen(true)}
                    className={`w-full text-left px-5 py-3 rounded-xl border text-sm transition-all ${isDark ? 'bg-[#1a1a1c] border-white/5 text-gray-400 hover:border-white/10' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'}`}
                >
                    Create a post...
                </button>
            ) : (
                <div className={`rounded-xl p-5 border ${cardClass}`}>
                    <h3
                        className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}
                    >
                        Create a post{' '}
                        {initialSubreddit && `in r/${initialSubreddit}`}
                    </h3>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <select
                            value={subreddit}
                            onChange={(e) => setSubreddit(e.target.value)}
                            required
                            disabled={!!initialSubreddit}
                            className={`w-full border rounded-lg p-3 text-sm appearance-none outline-none focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-transparent ${initialSubreddit ? 'opacity-75 cursor-not-allowed' : ''} ${inputClass}`}
                            style={
                                !initialSubreddit
                                    ? {
                                          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M6 8L1 3h10z' fill='%23${isDark ? 'fff' : '000'}'/%3E%3C/svg%3E")`,
                                          backgroundRepeat: 'no-repeat',
                                          backgroundPosition:
                                              'right 12px center',
                                          backgroundSize: '12px',
                                          paddingRight: '2rem'
                                      }
                                    : {}
                            }
                        >
                            <option value="">Select a community</option>
                            {subreddits.map((sub) => (
                                <option key={sub._id} value={sub.name}>
                                    r/{sub.name}
                                </option>
                            ))}
                        </select>
                        <input
                            type="text"
                            placeholder="Flair (optional, e.g. Discussion, Question)"
                            value={flair}
                            onChange={(e) => setFlair(e.target.value)}
                            className={`w-full border rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${inputClass}`}
                            maxLength={30}
                        />
                        <input
                            type="text"
                            placeholder="Title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className={`w-full border rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${inputClass}`}
                            maxLength={300}
                            required
                        />
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <button
                                    type="button"
                                    onClick={() => setShowPreview(!showPreview)}
                                    className={`text-xs px-3 py-1 rounded-full transition ${isDark ? 'bg-white/10 text-gray-300 hover:bg-white/20' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                                >
                                    {showPreview ? '✍️ Write' : '👁️ Preview'}
                                </button>
                                {showPreview && (
                                    <span
                                        className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                                    >
                                        Editing disabled while previewing
                                    </span>
                                )}
                            </div>
                            {showPreview ? (
                                <div
                                    className={`markdown-content border rounded-lg p-3 text-sm min-h-[120px] ${inputClass}`}
                                >
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {content}
                                    </ReactMarkdown>
                                </div>
                            ) : (
                                <RichTextEditor
                                    value={content} // controlled
                                    onTextChange={setEditorText}
                                    onMarkdownChange={setContent}
                                    placeholder="Content (optional, markdown supported, @ to mention)"
                                    className={`w-full ${inputClass}`}
                                />
                            )}
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="text-sm text-orange-500 hover:text-orange-400 transition-colors"
                            >
                                📷 Add images ({images.length})
                            </button>
                            {images.length > 0 && (
                                <span
                                    className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}
                                >
                                    {images.map((f) => f.name).join(', ')}
                                </span>
                            )}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                    if (e.target.files)
                                        setImages(Array.from(e.target.files))
                                }}
                            />
                        </div>
                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={handleClose}
                                className={`px-4 py-2 rounded-full text-sm font-medium transition ${btnCancelClass}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={
                                    !hasContent ||
                                    !subreddit ||
                                    mutation.isPending
                                }
                                className="px-5 py-2 rounded-full text-sm font-medium bg-orange-600 text-white hover:bg-orange-700 transition disabled:opacity-50"
                            >
                                Post
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    )
}

export default CreatePost
