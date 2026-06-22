import MDEditor, {
    commands,
    type ExecuteState,
    type TextAreaTextApi
} from '@uiw/react-md-editor'
import { useTheme } from '../hooks/useTheme'

interface Props {
    value: string
    placeholder?: string
    className?: string
    onTextChange?: (text: string) => void
    onMarkdownChange?: (markdown: string) => void
}

const lineBreakCommand = {
    name: 'lineBreak',
    keyCommand: 'shift-enter',
    execute: (_state: ExecuteState, api: TextAreaTextApi) => {
        // Simply insert a newline – most Markdown parsers treat this as a line break
        api.replaceSelection('\n')
    }
}

const RichTextEditor = ({
    value,
    className = '',
    onTextChange,
    onMarkdownChange
}: Props) => {
    const { theme } = useTheme()
    const isDark = theme === 'dark'

    const handleChange = (newValue?: string) => {
        const markdown = newValue ?? ''
        onMarkdownChange?.(markdown)
        const plainText = markdown.replace(/[#*`>\]()!_~-]/g, '').trim()
        onTextChange?.(plainText)
    }

    return (
        <div data-color-mode={isDark ? 'dark' : 'light'} className={className}>
            <MDEditor
                value={value}
                onChange={handleChange}
                height={200}
                visibleDragbar={false}
                commands={[...commands.getCommands(), lineBreakCommand]}
            />
        </div>
    )
}

export default RichTextEditor
