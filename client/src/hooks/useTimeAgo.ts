import { useState, useEffect } from 'react'

export function useTimeAgo(dateStr: string): string {
    const [timeAgo, setTimeAgo] = useState('')

    useEffect(() => {
        function update() {
            const diff = Date.now() - new Date(dateStr).getTime()
            const mins = Math.floor(diff / 60000)
            if (mins < 1) setTimeAgo('Right now')
            else if (mins < 60) setTimeAgo(`${mins} min ago`)
            else {
                const hours = Math.floor(mins / 60)
                if (hours < 24) setTimeAgo(`${hours} h ago`)
                else {
                    const days = Math.floor(hours / 24)
                    setTimeAgo(`${days} d ago`)
                }
            }
        }

        update()
        const interval = setInterval(update, 60000) // actualiza cada minuto
        return () => clearInterval(interval)
    }, [dateStr])

    return timeAgo
}
