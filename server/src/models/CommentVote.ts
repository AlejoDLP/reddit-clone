import mongoose, { Schema, Document } from 'mongoose'

export interface ICommentVote extends Document {
    commentId: mongoose.Types.ObjectId
    userId: mongoose.Types.ObjectId
    value: number // 1 or -1
}

const CommentVoteSchema = new Schema<ICommentVote>({
    commentId: { type: Schema.Types.ObjectId, ref: 'Comment', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    value: { type: Number, enum: [1, -1], required: true }
})

CommentVoteSchema.index({ commentId: 1, userId: 1 }, { unique: true })

export default mongoose.model<ICommentVote>('CommentVote', CommentVoteSchema)
