import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../api'
import { useTheme } from '../hooks/useTheme'

const CreateSubreddit = () => {
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [open, setOpen] = useState(false)
    const [name, setName] = useState('')
    const [description, setDescription] = useState('')
    const queryClient = useQueryClient()

    const mutation = useMutation({
        mutationFn: (data: { name: string; description: string }) =>
            api.post('/subreddits', data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['subreddits'] })
            setName('')
            setDescription('')
            setOpen(false)
        }
    })

    const btnClass = isDark
        ? 'text-orange-400 hover:text-orange-300'
        : 'text-orange-600 hover:text-orange-700'

    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5'
        : 'bg-white border-gray-200'

    const inputClass = isDark
        ? 'bg-white/5 border-white/10 text-white'
        : 'bg-gray-100 border-gray-300 text-gray-900'

    return (
        <div>
            {!open ? (
                <button
                    onClick={() => setOpen(true)}
                    className={`text-sm transition-colors w-full text-left ${btnClass}`}
                >
                    + Create Community
                </button>
            ) : (
                <div className={`rounded-xl p-4 border mt-2 ${cardClass}`}>
                    <h3
                        className={`font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}
                    >
                        Create a community
                    </h3>
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="r/..."
                        className={`w-full border rounded p-2 text-sm mb-2 ${inputClass}`}
                        maxLength={21}
                    />
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Description (optional)"
                        className={`w-full border rounded p-2 text-sm mb-3 ${inputClass}`}
                        rows={2}
                    />
                    <div className="flex gap-2">
                        <button
                            onClick={() =>
                                mutation.mutate({ name, description })
                            }
                            disabled={!name.trim() || mutation.isPending}
                            className="bg-orange-600 text-white px-3 py-1 rounded-full text-xs font-medium hover:bg-orange-700 transition"
                        >
                            Create
                        </button>
                        <button
                            onClick={() => setOpen(false)}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                                isDark
                                    ? 'bg-white/10 text-gray-300 hover:bg-white/20'
                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}

export default CreateSubreddit
