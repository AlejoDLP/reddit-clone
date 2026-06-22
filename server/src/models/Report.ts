import mongoose, { Schema, Document } from 'mongoose'

export interface IReport extends Document {
    postId?: mongoose.Types.ObjectId
    commentId?: mongoose.Types.ObjectId
    reportedBy: mongoose.Types.ObjectId
    reason: string
    status: 'open' | 'resolved' | 'ignored'
    createdAt: Date
}

const ReportSchema = new Schema<IReport>({
    postId: { type: Schema.Types.ObjectId, ref: 'Post', default: null },
    commentId: { type: Schema.Types.ObjectId, ref: 'Comment', default: null },
    reportedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true },
    status: {
        type: String,
        enum: ['open', 'resolved', 'ignored'],
        default: 'open'
    },
    createdAt: { type: Date, default: Date.now }
})

export default mongoose.model<IReport>('Report', ReportSchema)
