import mongoose, { Schema, Document } from 'mongoose'

export interface INotification extends Document {
    recipient: mongoose.Types.ObjectId
    sender: mongoose.Types.ObjectId
    type: 'comment'
    post: mongoose.Types.ObjectId
    comment?: mongoose.Types.ObjectId
    read: boolean
    createdAt: Date
}

const NotificationSchema = new Schema<INotification>({
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['comment'], required: true },
    post: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
    comment: { type: Schema.Types.ObjectId, ref: 'Comment' },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
})

export default mongoose.model<INotification>('Notification', NotificationSchema)
