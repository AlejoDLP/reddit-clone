import mongoose, { Schema, Document } from 'mongoose'

export interface IComment extends Document {
    postId: mongoose.Types.ObjectId
    userId: mongoose.Types.ObjectId
    content: string
    parentComment?: mongoose.Types.ObjectId
    upvotes: number
    downvotes: number
    createdAt: Date
}

const CommentSchema = new Schema<IComment>({
    postId: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true },
    parentComment: {
        type: Schema.Types.ObjectId,
        ref: 'Comment',
        default: null
    },
    upvotes: { type: Number, default: 0 },
    downvotes: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
})

export default mongoose.model<IComment>('Comment', CommentSchema)
