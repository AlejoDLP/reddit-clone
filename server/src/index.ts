import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'path'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import compression from 'compression'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import morgan from 'morgan'
import authRoutes from './routes/auth'
import postRoutes from './routes/posts'
import commentRoutes from './routes/comments'
import userRoutes from './routes/user'
import subredditRoutes from './routes/subreddits'
import notificationRoutes from './routes/notifications'
import savedPostRoutes from './routes/savedPosts'
import reportRoutes from './routes/reports'
import { JWT_SECRET } from './config'

dotenv.config()

const app = express()
const httpServer = createServer(app)

export const io = new Server(httpServer, {
    cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
        methods: ['GET', 'POST'],
        credentials: true
    }
})

// Morgan HTTP request logger
app.use(morgan('dev'))

// Socket.io authentication middleware
io.use((socket, next) => {
    const token = socket.handshake.auth.token as string
    console.log(
        `[Socket.io] Connection attempt – token: ${token ? token.substring(0, 20) + '…' : 'none'}`
    )
    if (!token) {
        console.log('[Socket.io] Authentication failed: no token')
        return next(new Error('Authentication token missing'))
    }
    try {
        const decoded: any = jwt.verify(token, JWT_SECRET)
        ;(socket as any).userId = decoded.userId
        console.log(`[Socket.io] Authenticated – userId: ${decoded.userId}`)
        next()
    } catch (err: any) {
        console.log(`[Socket.io] Authentication failed – error: ${err.message}`)
        next(new Error('Invalid token'))
    }
})

io.on('connection', (socket) => {
    const userId = (socket as any).userId as string
    console.log(`User connected – socket.id: ${socket.id}, userId: ${userId}`)

    socket.join(`user:${userId}`)

    socket.on('joinPost', (postId: string) => {
        socket.join(`post:${postId}`)
    })
    socket.on('leavePost', (postId: string) => {
        socket.leave(`post:${postId}`)
    })
    socket.on('disconnect', (reason) => {
        console.log(
            `User disconnected – socket.id: ${socket.id}, reason: ${reason}`
        )
    })
})

const PORT = process.env.PORT || 5000

// Middleware
const allowedOrigins = process.env.CLIENT_URL
    ? [process.env.CLIENT_URL, 'http://localhost:5173']
    : ['http://localhost:5173']
app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true)
            } else {
                callback(new Error('Not allowed by CORS'))
            }
        },
        credentials: true
    })
)
app.use(express.json())
app.use(cookieParser())
app.use(compression())
app.use(
    helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                imgSrc: ["'self'", 'data:', 'http://localhost:5000'],
                scriptSrc: ["'self'", "'unsafe-inline'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                connectSrc: [
                    "'self'",
                    'http://localhost:5000',
                    'ws://localhost:5000'
                ]
            }
        }
    })
)

const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false
})
app.use(generalLimiter)
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }))

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')))

// Health check
app.get('/api/health', async (_req, res) => {
    const mongoState = mongoose.connection.readyState
    const status = mongoState === 1 ? 'connected' : 'disconnected'
    res.json({ status: 'ok', db: status, uptime: process.uptime() })
})

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/posts', postRoutes)
app.use('/api/posts', commentRoutes) // /api/posts/:postId/comments
app.use('/api/comments', commentRoutes) // /api/comments/:id/vote
app.use('/api/user', userRoutes)
app.use('/api/subreddits', subredditRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/saved-posts', savedPostRoutes)
app.use('/api/reports', reportRoutes)

mongoose
    .connect(
        process.env.MONGODB_URI || 'mongodb://localhost:27017/reddit-clone'
    )
    .then(() => {
        console.log('Connected to MongoDB')
        httpServer.listen(PORT, () =>
            console.log(`Server running on port ${PORT}`)
        )
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err)
        process.exit(1)
    })
