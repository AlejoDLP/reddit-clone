import mongoose, { Schema, Document } from 'mongoose'

export interface IVote extends Document {
    postId: mongoose.Types.ObjectId
    userId: mongoose.Types.ObjectId // <-- changed
    value: number
}

const VoteSchema: Schema = new Schema({
    postId: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    value: { type: Number, enum: [1, -1], required: true }
})

VoteSchema.index({ postId: 1, userId: 1 }, { unique: true })

export default mongoose.model<IVote>('Vote', VoteSchema)
