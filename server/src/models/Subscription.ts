import mongoose, { Schema, Document } from 'mongoose'

export interface ISubscription extends Document {
    subreddit: mongoose.Types.ObjectId
    user: mongoose.Types.ObjectId
    createdAt: Date
}

const SubscriptionSchema = new Schema<ISubscription>({
    subreddit: {
        type: Schema.Types.ObjectId,
        ref: 'Subreddit',
        required: true
    },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
})

SubscriptionSchema.index({ subreddit: 1, user: 1 }, { unique: true })

export default mongoose.model<ISubscription>('Subscription', SubscriptionSchema)
