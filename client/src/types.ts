export interface Post {
    _id: string
    title: string
    content: string
    userId: { _id: string; username: string; profilePicture?: string }
    subreddit: { _id: string; name: string }
    images: string[]
    linkPreview?: {
        url: string
        title: string
        description: string
        image: string
    }
    flair?: string
    pinned?: boolean
    upvotes: number
    downvotes: number
    userVote?: number
    createdAt: string
}

export interface Comment {
    _id: string
    content: string
    userId: { _id: string; username: string; profilePicture?: string }
    parentComment?: { _id: string; userId: string } | null
    upvotes: number
    downvotes: number
    userVote: number
    createdAt: string
}
