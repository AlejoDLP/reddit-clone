import mongoose, { Schema, Document } from 'mongoose'

export interface IModerator extends Document {
    subreddit: mongoose.Types.ObjectId
    user: mongoose.Types.ObjectId
    createdAt: Date
}

const ModeratorSchema = new Schema<IModerator>({
    subreddit: {
        type: Schema.Types.ObjectId,
        ref: 'Subreddit',
        required: true
    },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
})

ModeratorSchema.index({ subreddit: 1, user: 1 }, { unique: true })

export default mongoose.model<IModerator>('Moderator', ModeratorSchema)
