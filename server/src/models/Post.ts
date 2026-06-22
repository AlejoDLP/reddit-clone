import mongoose, { Schema, Document } from 'mongoose'

export interface IPost extends Document {
    title: string
    content: string
    userId: mongoose.Types.ObjectId
    subreddit: mongoose.Types.ObjectId
    images: string[]
    linkPreview?: {
        url: string
        title: string
        description: string
        image: string
    }
    flair?: string
    upvotes: number
    downvotes: number
    pinned: boolean // new
    pinnedAt: Date | null // new
    createdAt: Date
}

const PostSchema = new Schema<IPost>({
    title: { type: String, required: true },
    content: { type: String, default: '' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subreddit: {
        type: Schema.Types.ObjectId,
        ref: 'Subreddit',
        required: true
    },
    images: [{ type: String }],
    linkPreview: {
        url: String,
        title: String,
        description: String,
        image: String
    },
    flair: { type: String, default: '' },
    upvotes: { type: Number, default: 0 },
    downvotes: { type: Number, default: 0 },
    pinned: { type: Boolean, default: false }, // new
    pinnedAt: { type: Date, default: null }, // new
    createdAt: { type: Date, default: Date.now }
})

export default mongoose.model<IPost>('Post', PostSchema)
