import Picker from '@emoji-mart/react'
import data from '@emoji-mart/data'
import { useTheme } from '../hooks/useTheme'

interface EmojiData {
    native: string
}

interface Props {
    onSelect: (emoji: string) => void
    onClose: () => void
}

const EmojiPicker = ({ onSelect, onClose }: Props) => {
    const { theme } = useTheme()

    return (
        <div className="absolute z-50 bottom-12 left-0">
            <div className="fixed inset-0" onClick={onClose} />
            <div className="relative">
                <Picker
                    data={data}
                    onEmojiSelect={(emoji: EmojiData) => onSelect(emoji.native)}
                    theme={theme === 'dark' ? 'dark' : 'light'}
                />
            </div>
        </div>
    )
}

export default EmojiPicker
