import mongoose, { Schema, Document } from 'mongoose'

export interface ISubreddit extends Document {
    name: string
    description: string
    createdBy: mongoose.Types.ObjectId
    rules: string[] // new
    createdAt: Date
}

const SubredditSchema = new Schema<ISubreddit>({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 1,
        maxlength: 21
    },
    description: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rules: [{ type: String }], // new
    createdAt: { type: Date, default: Date.now }
})

export default mongoose.model<ISubreddit>('Subreddit', SubredditSchema)
