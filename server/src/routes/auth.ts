import { Router, Request, Response, NextFunction } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import sharp from 'sharp'
import User from '../models/User'
import Subreddit from '../models/Subreddit'
import Post from '../models/Post'
import Comment from '../models/Comment'
import Vote from '../models/Vote'
import { authenticate, AuthRequest } from '../middleware/auth'
import { JWT_SECRET } from '../config'

const router = Router()

const REFRESH_SECRET =
    process.env.REFRESH_SECRET || 'refresh_fallback_change_me'

// In‑memory refresh token store (use Redis in production)
const refreshTokens = new Map<string, { userId: string; expires: Date }>()

setInterval(() => {
    const now = new Date()
    for (const [token, data] of refreshTokens.entries()) {
        if (data.expires < now) refreshTokens.delete(token)
    }
}, 3600000)

function generateTokens(userId: string) {
    const accessToken = jwt.sign({ userId }, JWT_SECRET, { expiresIn: '15m' })
    const refreshToken = uuidv4()
    refreshTokens.set(refreshToken, {
        userId,
        expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    })
    return { accessToken, refreshToken }
}

// ─── Multer setup for profile pictures ───
const uploadDir = path.join(__dirname, '..', '..', 'uploads')
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true })
}

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp/
        const extname = allowed.test(
            path.extname(file.originalname).toLowerCase()
        )
        const mimetype = allowed.test(file.mimetype)
        if (extname && mimetype) cb(null, true)
        else cb(new Error('Only image files are allowed'))
    }
})

const handleMulterError = (
    err: any,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: err.message })
    } else if (err) {
        return res.status(400).json({ error: err.message })
    }
    next()
}

// ─── Input sanitization middleware ───
const sanitize = (req: Request, res: Response, next: NextFunction) => {
    if (req.body.username) req.body.username = req.body.username.trim()
    if (req.body.email) req.body.email = req.body.email.trim().toLowerCase()
    if (req.body.description) req.body.description = req.body.description.trim()
    next()
}

// ─── Auth routes ───

// POST /register
router.post('/register', sanitize, async (req: Request, res: Response) => {
    try {
        const { username, password } = req.body
        if (!username || !password) {
            return res
                .status(400)
                .json({ error: 'Username and password required' })
        }
        if (username.length < 3 || username.length > 20) {
            return res
                .status(400)
                .json({ error: 'Username must be between 3 and 20 characters' })
        }
        if (password.length < 6) {
            return res
                .status(400)
                .json({ error: 'Password must be at least 6 characters' })
        }
        const existing = await User.findOne({ username })
        if (existing) {
            return res.status(400).json({ error: 'Username already taken' })
        }

        const salt = await bcrypt.genSalt(10)
        const hashedPassword = await bcrypt.hash(password, salt)
        const user = new User({ username, password: hashedPassword })
        await user.save()

        const { accessToken, refreshToken } = generateTokens(
            user._id.toString()
        )

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000,
            path: '/api/auth'
        })

        res.status(201).json({
            token: accessToken,
            user: {
                id: user._id,
                username: user.username,
                description: user.description,
                email: user.email,
                profilePicture: user.profilePicture
            }
        })
    } catch (err) {
        res.status(500).json({ error: 'Registration failed' })
    }
})

// POST /login
router.post('/login', sanitize, async (req: Request, res: Response) => {
    try {
        const { username, password } = req.body
        if (!username || !password) {
            return res
                .status(400)
                .json({ error: 'Username and password required' })
        }
        const user = await User.findOne({ username })
        if (!user) {
            return res.status(400).json({ error: 'Invalid credentials' })
        }
        const isMatch = await bcrypt.compare(password, user.password)
        if (!isMatch) {
            return res.status(400).json({ error: 'Invalid credentials' })
        }

        const { accessToken, refreshToken } = generateTokens(
            user._id.toString()
        )

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000,
            path: '/api/auth'
        })

        res.json({
            token: accessToken,
            user: {
                id: user._id,
                username: user.username,
                description: user.description,
                email: user.email,
                profilePicture: user.profilePicture
            }
        })
    } catch (err) {
        res.status(500).json({ error: 'Login failed' })
    }
})

// POST /refresh-token
router.post('/refresh-token', async (req: Request, res: Response) => {
    const refreshToken = req.cookies.refreshToken
    if (!refreshToken)
        return res.status(401).json({ error: 'No refresh token' })

    const stored = refreshTokens.get(refreshToken)
    if (!stored || stored.expires < new Date()) {
        refreshTokens.delete(refreshToken)
        return res
            .status(401)
            .json({ error: 'Invalid or expired refresh token' })
    }

    refreshTokens.delete(refreshToken)
    const newTokens = generateTokens(stored.userId)

    res.cookie('refreshToken', newTokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/api/auth'
    })

    res.json({ token: newTokens.accessToken })
})

// GET /me
router.get('/me', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' })
    }
    const token = authHeader.split(' ')[1]
    if (!token) {
        return res.status(401).json({ error: 'Malformed token' })
    }
    try {
        const decoded: any = jwt.verify(token, JWT_SECRET)
        const user = await User.findById(decoded.userId).select('-password')
        if (!user) return res.status(404).json({ error: 'User not found' })
        res.json({
            user: {
                id: user._id,
                username: user.username,
                description: user.description,
                email: user.email,
                profilePicture: user.profilePicture
            }
        })
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' })
    }
})

// PUT /profile
router.put(
    '/profile',
    authenticate,
    sanitize,
    async (req: AuthRequest, res: Response) => {
        try {
            const { description, email } = req.body
            const user = await User.findById(req.userId!)
            if (!user) return res.status(404).json({ error: 'User not found' })

            if (description !== undefined) user.description = description
            if (email !== undefined) user.email = email
            await user.save()

            res.json({
                user: {
                    id: user._id,
                    username: user.username,
                    description: user.description,
                    email: user.email,
                    profilePicture: user.profilePicture
                }
            })
        } catch (err) {
            res.status(500).json({ error: 'Profile update failed' })
        }
    }
)

// POST /profile/picture
router.post(
    '/profile/picture',
    authenticate,
    (req, res, next) => {
        upload.single('picture')(req, res, (err: any) => {
            if (err) return handleMulterError(err, req, res, next)
            next()
        })
    },
    async (req: AuthRequest, res: Response) => {
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'No image file provided' })
            }

            const user = await User.findById(req.userId!)
            if (!user) return res.status(404).json({ error: 'User not found' })

            if (user.profilePicture) {
                const oldPath = path.join(
                    uploadDir,
                    path.basename(user.profilePicture)
                )
                if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath)
            }

            const filename =
                Date.now() + '-' + Math.round(Math.random() * 1e9) + '.webp'
            const outputPath = path.join(uploadDir, filename)

            await sharp(req.file.buffer)
                .resize(300, 300, { fit: 'cover' })
                .webp({ quality: 80 })
                .toFile(outputPath)

            user.profilePicture = path
                .join('uploads', filename)
                .replace(/\\/g, '/')
            await user.save()

            res.json({
                user: {
                    id: user._id,
                    username: user.username,
                    description: user.description,
                    email: user.email,
                    profilePicture: user.profilePicture
                }
            })
        } catch (err) {
            console.error('Picture upload error:', err)
            res.status(500).json({ error: 'Picture upload failed' })
        }
    }
)

// PUT /change-password
router.put(
    '/change-password',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const { currentPassword, newPassword } = req.body
            if (!currentPassword || !newPassword) {
                return res
                    .status(400)
                    .json({ error: 'Both current and new password required' })
            }
            const user = await User.findById(req.userId!)
            if (!user) return res.status(404).json({ error: 'User not found' })

            const isMatch = await bcrypt.compare(currentPassword, user.password)
            if (!isMatch)
                return res
                    .status(400)
                    .json({ error: 'Current password is incorrect' })

            const salt = await bcrypt.genSalt(10)
            user.password = await bcrypt.hash(newPassword, salt)
            await user.save()

            res.json({ message: 'Password updated successfully' })
        } catch (err) {
            res.status(500).json({ error: 'Failed to update password' })
        }
    }
)

// DELETE /account – with audit log
router.delete(
    '/account',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const userId = req.userId!
            const user = await User.findById(userId)
            if (!user) return res.status(404).json({ error: 'User not found' })

            console.log(`[AUDIT] Account deleted: ${user.username} (${userId})`)

            await Post.deleteMany({ userId })
            await Comment.deleteMany({ userId })
            await Vote.deleteMany({ userId })
            await Subreddit.deleteMany({ createdBy: userId })
            await User.findByIdAndDelete(userId)
            res.json({ message: 'Account deleted' })
        } catch (err) {
            res.status(500).json({ error: 'Failed to delete account' })
        }
    }
)

export default router
