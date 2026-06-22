import { useState } from 'react'
import { useTheme } from '../hooks/useTheme'
import { BASE_URL } from '../api'

interface Props {
    images: string[]
    className?: string
}

const ImageCarousel = ({ images, className = '' }: Props) => {
    const { theme } = useTheme()
    const isDark = theme === 'dark'
    const [current, setCurrent] = useState(0)

    if (!images || images.length === 0) return null

    const goTo = (index: number) => {
        if (index < 0) index = images.length - 1
        if (index >= images.length) index = 0
        setCurrent(index)
    }

    const prev = () => goTo(current - 1)
    const next = () => goTo(current + 1)

    const btnBg = isDark
        ? 'bg-black/50 hover:bg-black/70'
        : 'bg-white/50 hover:bg-white/70'
    const btnText = isDark ? 'text-white' : 'text-gray-800'
    const dotActive = 'bg-orange-500'
    const dotInactive = isDark ? 'bg-gray-500' : 'bg-gray-400'

    return (
        <div className={`relative rounded-lg overflow-hidden ${className}`}>
            <img
                src={`${BASE_URL}/${images[current]}`}
                alt={`image ${current + 1}`}
                className="w-full object-cover max-h-96"
                loading="lazy"
            />
            {images.length > 1 && (
                <>
                    <button
                        onClick={prev}
                        className={`absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition ${btnBg} ${btnText}`}
                        aria-label="Previous image"
                    >
                        ‹
                    </button>
                    <button
                        onClick={next}
                        className={`absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition ${btnBg} ${btnText}`}
                        aria-label="Next image"
                    >
                        ›
                    </button>
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                        {images.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={() => goTo(idx)}
                                className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition ${idx === current ? dotActive : dotInactive}`}
                                aria-label={`Go to image ${idx + 1}`}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    )
}

export default ImageCarousel
