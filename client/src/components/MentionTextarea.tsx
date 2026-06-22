import { useState, useRef } from 'react'
import { useAutocomplete } from '../hooks/useAutocomplete'
import { useTheme } from '../hooks/useTheme'
import EmojiPicker from './EmojiPicker'

interface Props {
    value: string
    onChange: (value: string) => void
    placeholder?: string
    rows?: number
    className?: string
}

const MentionTextarea = ({
    value,
    onChange,
    placeholder,
    rows = 3,
    className = ''
}: Props) => {
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [cursorPos, setCursorPos] = useState(0)
    const [showEmoji, setShowEmoji] = useState(false)
    const textareaRef = useRef<HTMLTextAreaElement>(null)
    const {
        suggestions,
        show,
        activeIndex,
        setActiveIndex,
        insertMention,
        hide,
        unhide
    } = useAutocomplete(value, cursorPos)

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        onChange(e.target.value)
        setCursorPos(e.target.selectionStart)
        unhide()
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (show) {
            if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((prev) => (prev + 1) % suggestions.length)
            } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex(
                    (prev) =>
                        (prev - 1 + suggestions.length) % suggestions.length
                )
            } else if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault()
                if (suggestions[activeIndex]) {
                    const newText = insertMention(
                        suggestions[activeIndex].username
                    )
                    onChange(newText)
                    hide()
                    setTimeout(() => {
                        if (textareaRef.current) {
                            const pos =
                                newText.indexOf(
                                    '@' + suggestions[activeIndex].username
                                ) +
                                suggestions[activeIndex].username.length +
                                2
                            textareaRef.current.setSelectionRange(pos, pos)
                        }
                    }, 0)
                }
            } else if (e.key === 'Escape') {
                hide()
            }
        }
    }

    const handleEmojiSelect = (emoji: string) => {
        const textBefore = value.slice(0, cursorPos)
        const textAfter = value.slice(cursorPos)
        const newValue = textBefore + emoji + textAfter
        onChange(newValue)
        setShowEmoji(false)
        setTimeout(() => {
            if (textareaRef.current) {
                const newPos = cursorPos + emoji.length
                textareaRef.current.setSelectionRange(newPos, newPos)
            }
        }, 0)
    }

    return (
        <div className="relative">
            <textarea
                ref={textareaRef}
                value={value}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                rows={rows}
                className={className}
            />
            <button
                type="button"
                onClick={() => setShowEmoji(!showEmoji)}
                className="absolute bottom-2 right-2 text-gray-400 hover:text-white transition"
                title="Add emoji"
            >
                😀
            </button>
            {showEmoji && (
                <EmojiPicker
                    onSelect={handleEmojiSelect}
                    onClose={() => setShowEmoji(false)}
                />
            )}
            {show && (
                <ul
                    className={`absolute z-10 left-0 right-0 top-full mt-1 rounded-lg border max-h-32 overflow-y-auto shadow-lg ${
                        isDark
                            ? 'bg-gray-800 border-gray-700 text-white'
                            : 'bg-white border-gray-300 text-gray-900'
                    }`}
                >
                    {suggestions.map((user, idx) => (
                        <li
                            key={user._id}
                            className={`px-3 py-1.5 cursor-pointer text-sm ${
                                idx === activeIndex
                                    ? isDark
                                        ? 'bg-gray-700'
                                        : 'bg-gray-200'
                                    : ''
                            }`}
                            onMouseDown={() => {
                                const newText = insertMention(user.username)
                                onChange(newText)
                                hide()
                            }}
                        >
                            {user.username}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

export default MentionTextarea
