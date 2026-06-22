import { Component } from 'react'
import type { ReactNode } from 'react'

interface Props {
    children: ReactNode
}

interface State {
    hasError: boolean
    error: Error | null
}

class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props)
        this.state = { hasError: false, error: null }
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error }
    }

    componentDidCatch(error: Error, errorInfo: { componentStack: string }) {
        console.error('ErrorBoundary caught an error:', error, errorInfo)
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-[#0f0f10] flex items-center justify-center text-white p-4">
                    <div className="text-center">
                        <h1 className="text-3xl font-bold mb-4">
                            Something went wrong
                        </h1>
                        <p className="text-gray-400 mb-4">
                            An unexpected error occurred. Please try refreshing
                            the page.
                        </p>
                        <button
                            onClick={() => {
                                this.setState({ hasError: false, error: null })
                                window.location.reload()
                            }}
                            className="bg-orange-600 hover:bg-orange-700 text-white px-6 py-2 rounded-full font-medium transition"
                        >
                            Reload
                        </button>
                    </div>
                </div>
            )
        }

        return this.props.children
    }
}

export default ErrorBoundary
