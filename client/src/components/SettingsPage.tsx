import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import api from '../api'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { useNavigate } from 'react-router-dom'

const SettingsPage = () => {
    const { logout } = useAuth()
    const { theme, toggleTheme } = useTheme()
    const isDark = theme === 'dark'
    const navigate = useNavigate()
    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [message, setMessage] = useState('')

    const changePasswordMutation = useMutation({
        mutationFn: () =>
            api.put('/auth/change-password', { currentPassword, newPassword }),
        onSuccess: () => {
            setMessage('Password updated!')
            setCurrentPassword('')
            setNewPassword('')
        },
        onError: (err: unknown) => {
            const errorMessage =
                (err as { response?: { data?: { error?: string } } })?.response
                    ?.data?.error || 'Error'
            setMessage(errorMessage)
        }
    })

    const deleteAccountMutation = useMutation({
        mutationFn: () => api.delete('/auth/account'),
        onSuccess: () => {
            logout()
            navigate('/')
        }
    })

    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5'
        : 'bg-white border-gray-200'
    const inputClass = isDark
        ? 'bg-white/5 border-white/10 text-white'
        : 'bg-gray-100 border-gray-300 text-gray-900'
    const titleClass = isDark ? 'text-white' : 'text-gray-900'
    const labelClass = isDark ? 'text-gray-400' : 'text-gray-600'
    const dangerZoneClass = isDark ? 'text-red-500' : 'text-red-600'
    const descClass = isDark ? 'text-gray-400' : 'text-gray-600'

    return (
        <div className="max-w-2xl mx-auto py-8 space-y-8">
            <h2 className={`text-2xl font-bold ${titleClass}`}>Settings</h2>

            <div className={`rounded-xl p-6 border ${cardClass}`}>
                <h3 className={`text-lg font-semibold mb-3 ${titleClass}`}>
                    Change Password
                </h3>
                <form
                    onSubmit={(e) => {
                        e.preventDefault()
                        changePasswordMutation.mutate()
                    }}
                    className="space-y-3"
                >
                    <input
                        type="password"
                        placeholder="Current password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className={`w-full border rounded p-2 text-sm ${inputClass}`}
                        required
                    />
                    <input
                        type="password"
                        placeholder="New password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className={`w-full border rounded p-2 text-sm ${inputClass}`}
                        required
                    />
                    <button
                        type="submit"
                        disabled={changePasswordMutation.isPending}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-full text-sm font-medium transition"
                    >
                        {changePasswordMutation.isPending
                            ? 'Updating...'
                            : 'Update Password'}
                    </button>
                    {message && (
                        <p className={`text-xs mt-1 ${labelClass}`}>
                            {message}
                        </p>
                    )}
                </form>
            </div>

            <div
                className={`rounded-xl p-6 border flex items-center justify-between ${cardClass}`}
            >
                <span className={titleClass}>Dark mode</span>
                <button
                    onClick={toggleTheme}
                    className={`w-12 h-6 rounded-full p-1 transition ${theme === 'dark' ? 'bg-orange-600' : 'bg-gray-400'}`}
                >
                    <div
                        className={`w-4 h-4 rounded-full bg-white shadow-md transform transition ${theme === 'dark' ? 'translate-x-6' : ''}`}
                    />
                </button>
            </div>

            <div className={`rounded-xl p-6 border ${cardClass}`}>
                <h3 className={`text-lg font-semibold mb-3 ${dangerZoneClass}`}>
                    Danger Zone
                </h3>
                <p className={`text-sm mb-3 ${descClass}`}>
                    Permanently delete your account and all data.
                </p>
                <button
                    onClick={() => {
                        if (window.confirm('Are you sure?'))
                            deleteAccountMutation.mutate()
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 rounded-full text-sm font-medium transition"
                >
                    Delete Account
                </button>
            </div>
        </div>
    )
}

export default SettingsPage
