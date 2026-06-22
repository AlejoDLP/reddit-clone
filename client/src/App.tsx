import { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import PostList from './components/PostList'
import PostDetail from './components/PostDetail'
import AuthPage from './components/AuthPage'
import ProfilePage from './components/ProfilePage'
import SettingsPage from './components/SettingsPage'
import CreateSubreddit from './components/CreateSubreddit'
import SubredditList from './components/SubredditList'
import SubredditPosts from './components/SubredditPosts'
import PublicProfile from './components/PublicProfile'
import NotificationBell from './components/NotificationBell'
import { BASE_URL } from './api'
import { useTheme } from './hooks/useTheme'
import { useSocketReconnect } from './hooks/useSocketReconnect'

function App() {
    const [rawSearch, setRawSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [globalSort, setGlobalSort] = useState('new')
    const [showAdvanced, setShowAdvanced] = useState(false)
    const [filterUsername, setFilterUsername] = useState('')
    const [dateFrom, setDateFrom] = useState('')
    const [dateTo, setDateTo] = useState('')
    const { user, isLoading, logout } = useAuth()
    const { theme, toggleTheme } = useTheme()

    useSocketReconnect()

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(rawSearch), 300)
        return () => clearTimeout(timer)
    }, [rawSearch])

    if (isLoading) {
        return (
            <div
                className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'bg-[#0f0f10] text-white' : 'bg-white text-gray-900'}`}
            >
                Loading...
            </div>
        )
    }

    if (!user) return <AuthPage />

    return (
        <Router>
            <div
                className={`min-h-screen font-sans antialiased ${theme === 'dark' ? 'bg-[#0f0f10] text-gray-200' : 'bg-gray-50 text-gray-900'}`}
            >
                <header
                    className={`sticky top-0 z-50 border-b backdrop-blur-md bg-opacity-90 ${theme === 'dark' ? 'bg-[#1a1a1c] border-white/5' : 'bg-white border-gray-200'}`}
                >
                    <div className="max-w-6xl mx-auto px-2 sm:px-4 py-2 flex flex-wrap items-center gap-2">
                        <Link
                            to="/"
                            className="flex items-center gap-2 shrink-0"
                        >
                            <div className="w-8 h-8 bg-gradient-to-br from-orange-500 to-rose-500 rounded-full flex items-center justify-center text-lg">
                                🕵️
                            </div>
                            <span
                                className={`text-lg sm:text-xl font-bold hidden sm:inline ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}
                            >
                                Agony Reddit
                            </span>
                        </Link>

                        <div className="flex-1 min-w-0 flex items-center gap-1 sm:gap-2 order-3 sm:order-none w-full sm:w-auto mt-2 sm:mt-0">
                            <input
                                type="text"
                                placeholder="Search..."
                                value={rawSearch}
                                onChange={(e) => setRawSearch(e.target.value)}
                                className={`flex-1 min-w-0 border rounded-full px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition ${
                                    theme === 'dark'
                                        ? 'bg-white/5 border-white/10 text-white placeholder-gray-500'
                                        : 'bg-gray-100 border-gray-300 text-gray-900 placeholder-gray-400'
                                }`}
                            />
                            <select
                                value={globalSort}
                                onChange={(e) => setGlobalSort(e.target.value)}
                                className={`text-xs sm:text-sm rounded-full px-2 py-1.5 border appearance-none outline-none focus:outline-none focus:ring-2 focus:ring-orange-500/50 ${
                                    theme === 'dark'
                                        ? 'bg-[#1a1a1c] border-gray-700 text-white'
                                        : 'bg-white border-gray-300 text-gray-900'
                                }`}
                                style={{
                                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M6 8L1 3h10z' fill='%23${theme === 'dark' ? 'fff' : '000'}'/%3E%3C/svg%3E")`,
                                    backgroundRepeat: 'no-repeat',
                                    backgroundPosition: 'right 8px center',
                                    backgroundSize: '10px',
                                    paddingRight: '1.5rem'
                                }}
                            >
                                <option value="new">New</option>
                                <option value="top">Top</option>
                            </select>
                            <button
                                onClick={() => setShowAdvanced(!showAdvanced)}
                                className={`text-xs sm:text-sm ${theme === 'dark' ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-black'} whitespace-nowrap`}
                            >
                                {showAdvanced ? 'Less' : 'Advanced'}
                            </button>
                        </div>

                        <div className="shrink-0 flex items-center gap-1 sm:gap-3 ml-auto">
                            <button
                                onClick={toggleTheme}
                                className={`p-1.5 rounded-full hover:bg-white/5 transition ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}
                                title="Toggle theme"
                            >
                                {theme === 'dark' ? '☀️' : '🌙'}
                            </button>
                            <NotificationBell />
                            <Link
                                to="/settings"
                                className={`text-sm transition-colors hidden sm:inline ${theme === 'dark' ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-black'}`}
                            >
                                Settings
                            </Link>
                            <Link
                                to="/profile"
                                className="flex items-center gap-1"
                            >
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-700 overflow-hidden">
                                    {user.profilePicture ? (
                                        <img
                                            src={`${BASE_URL}/${user.profilePicture}`}
                                            className="w-full h-full object-cover"
                                            loading="lazy"
                                        />
                                    ) : (
                                        <span className="text-xs flex items-center justify-center h-full">
                                            👤
                                        </span>
                                    )}
                                </div>
                                <span
                                    className={`text-xs sm:text-sm hidden sm:inline ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}
                                >
                                    {user.username}
                                </span>
                            </Link>
                            <button
                                onClick={logout}
                                className={`text-xs sm:text-sm px-2 py-1 rounded-full transition-all ${theme === 'dark' ? 'text-gray-400 hover:text-white hover:bg-white/5' : 'text-gray-600 hover:text-black hover:bg-gray-100'}`}
                            >
                                Logout
                            </button>
                        </div>
                    </div>

                    {showAdvanced && (
                        <div className="max-w-6xl mx-auto px-2 sm:px-4 pb-2 flex flex-wrap gap-2 items-end text-xs">
                            <input
                                value={filterUsername}
                                onChange={(e) =>
                                    setFilterUsername(e.target.value)
                                }
                                placeholder="Username"
                                className={`rounded px-2 py-1 border focus:outline-none focus:ring-1 focus:ring-orange-500/50 ${
                                    theme === 'dark'
                                        ? 'bg-[#1a1a1c] border-gray-700 text-white placeholder-gray-500'
                                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                                }`}
                            />
                            <input
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                type="date"
                                className={`rounded px-2 py-1 border focus:outline-none focus:ring-1 focus:ring-orange-500/50 ${
                                    theme === 'dark'
                                        ? 'bg-[#1a1a1c] border-gray-700 text-white'
                                        : 'bg-white border-gray-300 text-gray-900'
                                }`}
                            />
                            <input
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                type="date"
                                className={`rounded px-2 py-1 border focus:outline-none focus:ring-1 focus:ring-orange-500/50 ${
                                    theme === 'dark'
                                        ? 'bg-[#1a1a1c] border-gray-700 text-white'
                                        : 'bg-white border-gray-300 text-gray-900'
                                }`}
                            />
                            <button
                                onClick={() => {
                                    setFilterUsername('')
                                    setDateFrom('')
                                    setDateTo('')
                                }}
                                className={`${theme === 'dark' ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-black'}`}
                            >
                                Clear
                            </button>
                        </div>
                    )}
                </header>

                <main className="max-w-6xl mx-auto px-2 sm:px-4 py-4 flex gap-4 lg:gap-6">
                    <div className="hidden lg:block w-56 flex-shrink-0 space-y-4">
                        <SubredditList />
                        <CreateSubreddit />
                    </div>
                    <div className="flex-1 min-w-0">
                        <Routes>
                            <Route
                                path="/"
                                element={
                                    <PostList
                                        sort={globalSort}
                                        searchTerm={debouncedSearch}
                                        username={filterUsername}
                                        dateFrom={dateFrom}
                                        dateTo={dateTo}
                                    />
                                }
                            />
                            <Route
                                path="/r/:subreddit"
                                element={<SubredditPosts />}
                            />
                            <Route path="/posts/:id" element={<PostDetail />} />
                            <Route path="/profile" element={<ProfilePage />} />
                            <Route
                                path="/settings"
                                element={<SettingsPage />}
                            />
                            <Route
                                path="/user/:username"
                                element={<PublicProfile />}
                            />
                        </Routes>
                    </div>
                </main>
            </div>
        </Router>
    )
}

export default App
