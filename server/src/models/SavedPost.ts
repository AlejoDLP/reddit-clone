import mongoose, { Schema, Document } from 'mongoose'

export interface ISavedPost extends Document {
    userId: mongoose.Types.ObjectId
    postId: mongoose.Types.ObjectId
    createdAt: Date
}

const SavedPostSchema = new Schema<ISavedPost>({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    postId: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
    createdAt: { type: Date, default: Date.now }
})

SavedPostSchema.index({ userId: 1, postId: 1 }, { unique: true })

export default mongoose.model<ISavedPost>('SavedPost', SavedPostSchema)
