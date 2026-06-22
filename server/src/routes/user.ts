import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../middleware/auth'
import Post from '../models/Post'
import Comment from '../models/Comment'
import User from '../models/User'

const router = Router()

// GET /api/user/posts
router.get('/karma', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.userId!
        const posts = await Post.find({ userId }).lean()
        const comments = await Comment.find({ userId }).lean()
        const postKarma = posts.reduce(
            (sum, p) => sum + (p.upvotes - p.downvotes),
            0
        )
        const commentKarma = comments.reduce(
            (sum, c) =>
                sum + ((c as any).upvotes || 0) - ((c as any).downvotes || 0),
            0
        )
        res.json({ total: postKarma + commentKarma, postKarma, commentKarma })
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch karma' })
    }
})

router.get('/search', async (req, res) => {
    try {
        const q = req.query.q as string
        if (!q || q.length < 1) return res.json([])
        const users = await User.find({
            username: { $regex: '^' + q, $options: 'i' }
        })
            .select('username')
            .limit(10)
            .lean()
        res.json(users)
    } catch (err) {
        res.status(500).json({ error: 'Failed to search users' })
    }
})

// GET /api/user/profile/:username – public profile
router.get('/profile/:username', async (req, res: Response) => {
    try {
        const user = await User.findOne({ username: req.params.username })
            .select('-password')
            .lean()
        if (!user) return res.status(404).json({ error: 'User not found' })

        const posts = await Post.find({ userId: user._id })
            .populate('userId', 'username profilePicture')
            .populate('subreddit', 'name')
            .sort({ createdAt: -1 })
            .lean()

        const karma = posts.reduce(
            (sum, p) => sum + (p.upvotes - p.downvotes),
            0
        )

        res.json({
            user: {
                id: user._id,
                username: user.username,
                description: user.description,
                profilePicture: user.profilePicture,
                karma,
                postCount: posts.length
            },
            posts
        })
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch user profile' })
    }
})

router.get('/posts', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const posts = await Post.find({ userId: req.userId! })
            .populate('userId', 'username')
            .sort({ createdAt: -1 })
            .lean()
        res.json(posts)
    } catch (err) {
        console.error('User posts error:', err)
        res.status(500).json({ error: 'Failed to fetch user posts' })
    }
})

// GET /api/user/comments
router.get(
    '/comments',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const comments = await Comment.find({ userId: req.userId! })
                .populate('userId', 'username')
                .populate('postId', 'title _id')
                .sort({ createdAt: -1 })
                .lean()
            res.json(comments)
        } catch (err) {
            console.error('User comments error:', err)
            res.status(500).json({ error: 'Failed to fetch user comments' })
        }
    }
)

export default router
