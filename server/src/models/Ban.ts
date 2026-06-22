import mongoose, { Schema, Document } from 'mongoose'

export interface IBan extends Document {
    subreddit: mongoose.Types.ObjectId
    user: mongoose.Types.ObjectId
    bannedBy: mongoose.Types.ObjectId
    reason: string
    expiresAt: Date | null
    createdAt: Date
}

const BanSchema = new Schema<IBan>({
    subreddit: {
        type: Schema.Types.ObjectId,
        ref: 'Subreddit',
        required: true
    },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bannedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, default: '' },
    expiresAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
})

BanSchema.index({ subreddit: 1, user: 1 }, { unique: true })

export default mongoose.model<IBan>('Ban', BanSchema)
