import mongoose, { Schema, Document } from 'mongoose'

export interface IUser extends Document {
    username: string
    password: string
    description?: string
    email?: string
    profilePicture?: string // relative path to the uploaded file
    createdAt: Date
}

const UserSchema: Schema = new Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3,
        maxlength: 20
    },
    password: {
        type: String,
        required: true
    },
    description: {
        type: String,
        default: ''
    },
    email: {
        type: String,
        default: ''
    },
    profilePicture: {
        type: String,
        default: ''
    },
    createdAt: { type: Date, default: Date.now }
})

export default mongoose.model<IUser>('User', UserSchema)
