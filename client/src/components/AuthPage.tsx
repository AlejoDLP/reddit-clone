import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'

const AuthPage = () => {
    const [isRegister, setIsRegister] = useState(false)
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const { login, register } = useAuth()
    const { theme } = useTheme()
    const isDark = theme === 'dark'

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        try {
            if (isRegister) await register(username, password)
            else await login(username, password)
        } catch (err: unknown) {
            const message =
                (err as { response?: { data?: { error?: string } } })?.response
                    ?.data?.error || 'Something went wrong'
            setError(message)
        }
    }

    const bgClass = isDark ? 'bg-[#0f0f10]' : 'bg-gray-100'
    const cardClass = isDark
        ? 'bg-[#1a1a1c] border-white/5 shadow-lg'
        : 'bg-white border-gray-200 shadow'
    const inputClass = isDark
        ? 'bg-white/5 border-white/10 text-white focus:ring-orange-500/50'
        : 'bg-gray-100 border-gray-300 text-gray-900 focus:ring-orange-500'
    const titleClass = isDark ? 'text-white' : 'text-gray-900'
    const subtitleClass = isDark ? 'text-gray-500' : 'text-gray-600'
    const labelClass = isDark ? 'text-gray-400' : 'text-gray-600'

    return (
        <div
            className={`min-h-screen flex items-center justify-center p-4 ${bgClass}`}
        >
            <div className="w-full max-w-sm">
                <div className="text-center mb-6">
                    <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-rose-500 rounded-full flex items-center justify-center text-2xl mx-auto shadow-lg shadow-orange-500/20">
                        🕵️
                    </div>
                    <h1 className={`text-2xl font-bold mt-4 ${titleClass}`}>
                        Agony Reddit
                    </h1>
                    <p className={`text-sm mt-1 ${subtitleClass}`}>
                        Join the conversation anonymously
                    </p>
                </div>

                <div className={`rounded-xl p-6 border ${cardClass}`}>
                    <h2 className={`text-lg font-semibold mb-4 ${titleClass}`}>
                        {isRegister ? 'Create account' : 'Welcome back'}
                    </h2>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label
                                className={`block text-xs mb-1 ${labelClass}`}
                            >
                                Username
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className={`w-full border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 ${inputClass}`}
                                required
                            />
                        </div>
                        <div>
                            <label
                                className={`block text-xs mb-1 ${labelClass}`}
                            >
                                Password
                            </label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className={`w-full border rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 ${inputClass}`}
                                required
                            />
                        </div>
                        {error && (
                            <p className="text-red-400 text-xs">{error}</p>
                        )}
                        <button
                            type="submit"
                            className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2.5 rounded-lg font-medium text-sm transition-all"
                        >
                            {isRegister ? 'Create account' : 'Log in'}
                        </button>
                    </form>
                    <p className={`mt-4 text-xs text-center ${subtitleClass}`}>
                        {isRegister
                            ? 'Already have an account?'
                            : "Don't have an account?"}{' '}
                        <button
                            onClick={() => setIsRegister(!isRegister)}
                            className="text-orange-400 hover:text-orange-300 transition-colors"
                        >
                            {isRegister ? 'Log in' : 'Sign up'}
                        </button>
                    </p>
                </div>
            </div>
        </div>
    )
}

export default AuthPage
