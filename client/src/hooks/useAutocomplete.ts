import { useState, useEffect, useRef, useCallback } from 'react'
import api from '../api'

interface User {
    _id: string
    username: string
}

export function useAutocomplete(text: string, cursorPos: number) {
    const [suggestions, setSuggestions] = useState<User[]>([])
    const [activeIndex, setActiveIndex] = useState(0)
    const [forceHide, setForceHide] = useState(false)

    const fetchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined
    )
    const clearTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined
    )

    const query = text.slice(0, cursorPos).split('@').pop() || ''

    const fetchSuggestions = useCallback(async (q: string) => {
        if (!q || q.includes(' ')) {
            setSuggestions([])
            return
        }
        try {
            const { data } = await api.get('/user/search', { params: { q } })
            setSuggestions(data)
            setActiveIndex(0)
        } catch {
            setSuggestions([])
        }
    }, [])

    useEffect(() => {
        const textBefore = text.slice(0, cursorPos)
        const lastAt = textBefore.lastIndexOf('@')
        const isValidMention =
            lastAt !== -1 && (lastAt === 0 || textBefore[lastAt - 1] === ' ')

        if (!isValidMention || query.includes(' ')) {
            if (suggestions.length > 0) {
                clearTimeout(clearTimer.current)
                clearTimer.current = setTimeout(() => {
                    setSuggestions([])
                }, 500)
            }
            clearTimeout(fetchTimer.current)
            return () => clearTimeout(clearTimer.current)
        }

        if (clearTimer.current) {
            clearTimeout(clearTimer.current)
            clearTimer.current = undefined
        }

        clearTimeout(fetchTimer.current)
        fetchTimer.current = setTimeout(() => fetchSuggestions(query), 200)

        return () => {
            clearTimeout(fetchTimer.current)
            clearTimeout(clearTimer.current)
        }
    }, [text, cursorPos, query, fetchSuggestions, suggestions.length])

    const show = suggestions.length > 0 && !forceHide

    const insertMention = (username: string) => {
        const textBefore = text.slice(0, cursorPos)
        const lastAt = textBefore.lastIndexOf('@')
        if (lastAt === -1) return text
        const before = textBefore.slice(0, lastAt)
        const after = text.slice(cursorPos)
        return before + '@' + username + ' ' + after
    }

    const hide = () => {
        setForceHide(true)
        setSuggestions([])
    }
    const unhide = () => setForceHide(false)

    return {
        suggestions,
        show,
        activeIndex,
        setActiveIndex,
        insertMention,
        hide,
        unhide
    }
}
