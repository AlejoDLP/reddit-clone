import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import api from '../api'
import { useTheme } from '../hooks/useTheme'
import toast from 'react-hot-toast'

interface Props {
    postId?: string
    commentId?: string
    onClose: () => void
}

const ReportModal = ({ postId, commentId, onClose }: Props) => {
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [reason, setReason] = useState('')

    const mutation = useMutation({
        mutationFn: () => api.post('/reports', { postId, commentId, reason }),
        onSuccess: () => {
            toast.success('Report submitted')
            onClose()
        },
        onError: () => toast.error('Failed to submit report')
    })

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div
                className={`rounded-xl p-4 sm:p-6 w-full max-w-md ${isDark ? 'bg-[#1a1a1c] text-white' : 'bg-white text-gray-900'}`}
            >
                <h3 className="text-lg font-bold mb-4">Report</h3>
                <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why are you reporting this?"
                    rows={4}
                    className={`w-full border rounded-lg p-3 text-sm resize-none mb-4 ${isDark ? 'bg-gray-800 border-gray-700 text-white' : 'bg-gray-100 border-gray-300'}`}
                />
                <div className="flex gap-2 justify-end">
                    <button
                        onClick={onClose}
                        className={`px-4 py-1.5 rounded-full text-sm font-medium ${isDark ? 'bg-white/10 text-gray-300' : 'bg-gray-200 text-gray-700'}`}
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => mutation.mutate()}
                        disabled={!reason.trim() || mutation.isPending}
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 rounded-full text-sm font-medium"
                    >
                        Submit
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ReportModal
