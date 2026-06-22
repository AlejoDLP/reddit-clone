import mongoose, { Schema, Document } from 'mongoose'

export interface IUserFlair extends Document {
    subreddit: mongoose.Types.ObjectId
    user: mongoose.Types.ObjectId
    text: string
    color: string
    createdAt: Date
}

const UserFlairSchema = new Schema<IUserFlair>({
    subreddit: {
        type: Schema.Types.ObjectId,
        ref: 'Subreddit',
        required: true
    },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true },
    color: { type: String, default: '#ffffff' },
    createdAt: { type: Date, default: Date.now }
})

UserFlairSchema.index({ subreddit: 1, user: 1 }, { unique: true })

export default mongoose.model<IUserFlair>('UserFlair', UserFlairSchema)
