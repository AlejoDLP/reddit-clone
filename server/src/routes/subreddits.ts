import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../middleware/auth'
import Subreddit from '../models/Subreddit'
import Post from '../models/Post'
import Comment from '../models/Comment'
import Vote from '../models/Vote'
import User from '../models/User'
import Ban from '../models/Ban'
import Subscription from '../models/Subscription'
import Moderator from '../models/Moderator'
import UserFlair from '../models/UserFlair'
import path from 'path'
import fs from 'fs'

const router = Router()
const uploadDir = path.join(__dirname, '..', '..', 'uploads')

// Helper: check if user is creator or moderator
const isModOrCreator = async (subredditId: string, userId: string) => {
    const sub = await Subreddit.findById(subredditId)
    if (!sub) return false
    if (sub.createdBy.toString() === userId) return true
    const mod = await Moderator.findOne({
        subreddit: subredditId,
        user: userId
    })
    return !!mod
}

// ─── Subscription routes (before /:name) ───
router.get(
    '/subscribed/all',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const subs = await Subscription.find({ user: req.userId! })
                .populate('subreddit')
                .lean()
            res.json(subs.map((s) => s.subreddit))
        } catch (err) {
            res.status(500).json({
                error: 'Failed to fetch subscribed subreddits'
            })
        }
    }
)

router.post(
    '/:name/subscribe',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            const existing = await Subscription.findOne({
                subreddit: sub._id,
                user: req.userId!
            })
            if (existing) {
                await Subscription.deleteOne({ _id: existing._id })
                return res.json({ subscribed: false })
            } else {
                await new Subscription({
                    subreddit: sub._id,
                    user: req.userId!
                }).save()
                return res.json({ subscribed: true })
            }
        } catch (err) {
            res.status(500).json({ error: 'Failed to toggle subscription' })
        }
    }
)

// ─── CRUD routes ───
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const { name, description, rules } = req.body
        if (!name) return res.status(400).json({ error: 'Name is required' })
        const existing = await Subreddit.findOne({ name })
        if (existing)
            return res.status(400).json({ error: 'Subreddit already exists' })
        const sub = new Subreddit({
            name,
            description,
            createdBy: req.userId,
            rules: rules || []
        })
        await sub.save()
        res.status(201).json(sub)
    } catch (err) {
        res.status(500).json({ error: 'Failed to create subreddit' })
    }
})

router.get('/', async (_req, res: Response) => {
    try {
        const subs = await Subreddit.find()
            .populate('createdBy', 'username')
            .sort({ createdAt: -1 })
            .lean()
        res.json(subs)
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch subreddits' })
    }
})

router.get('/:name', async (req, res: Response) => {
    try {
        const sub = await Subreddit.findOne({ name: req.params.name as string })
            .populate('createdBy', 'username')
            .lean()
        if (!sub) return res.status(404).json({ error: 'Subreddit not found' })
        res.json(sub)
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch subreddit' })
    }
})

router.put('/:name', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const sub = await Subreddit.findOne({ name: req.params.name as string })
        if (!sub) return res.status(404).json({ error: 'Subreddit not found' })
        if (sub.createdBy.toString() !== req.userId!)
            return res.status(403).json({ error: 'Only the creator can edit' })

        const { name, description, rules } = req.body
        if (name && name !== sub.name) {
            const existing = await Subreddit.findOne({ name })
            if (existing)
                return res
                    .status(400)
                    .json({ error: 'Subreddit name already taken' })
            sub.name = name
        }
        if (description !== undefined) sub.description = description
        if (rules !== undefined) sub.rules = rules
        await sub.save()
        res.json(sub)
    } catch (err) {
        res.status(500).json({ error: 'Failed to edit subreddit' })
    }
})

router.delete(
    '/:name',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (sub.createdBy.toString() !== req.userId!)
                return res
                    .status(403)
                    .json({ error: 'Only the creator can delete' })

            const posts = await Post.find({ subreddit: sub._id }).lean()
            const allImages: string[] = []
            for (const post of posts) {
                if (post.images) allImages.push(...post.images)
            }
            const postIds = posts.map((p) => p._id)
            await Comment.deleteMany({ postId: { $in: postIds } })
            await Vote.deleteMany({ postId: { $in: postIds } })
            await Post.deleteMany({ subreddit: sub._id })

            for (const imagePath of allImages) {
                const postCount = await Post.countDocuments({
                    images: imagePath
                })
                const userCount = await User.countDocuments({
                    profilePicture: imagePath
                })
                if (postCount === 0 && userCount === 0) {
                    const fullPath = path.join(
                        uploadDir,
                        path.basename(imagePath)
                    )
                    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath)
                }
            }

            await Subreddit.findByIdAndDelete(sub._id)
            res.json({ message: 'Subreddit deleted' })
        } catch (err) {
            res.status(500).json({ error: 'Failed to delete subreddit' })
        }
    }
)

// ─── Ban routes – allow moderators ───
router.post(
    '/:name/ban',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (!(await isModOrCreator(sub._id.toString(), req.userId!))) {
                return res.status(403).json({ error: 'Not authorized' })
            }

            const { username, reason, duration } = req.body
            const userToBan = await User.findOne({ username })
            if (!userToBan)
                return res.status(404).json({ error: 'User not found' })
            if (userToBan._id.toString() === req.userId!)
                return res.status(400).json({ error: 'Cannot ban yourself' })

            const existing = await Ban.findOne({
                subreddit: sub._id,
                user: userToBan._id
            })
            if (existing)
                return res.status(400).json({ error: 'User is already banned' })

            const expiresAt =
                duration && duration > 0
                    ? new Date(Date.now() + duration * 3600000)
                    : null
            const ban = new Ban({
                subreddit: sub._id,
                user: userToBan._id,
                bannedBy: req.userId,
                reason: reason || '',
                expiresAt
            })
            await ban.save()
            res.json({ message: 'User banned', ban })
        } catch (err) {
            console.error('Ban error:', err)
            res.status(500).json({ error: 'Failed to ban user' })
        }
    }
)

router.delete(
    '/:name/ban/:userId',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (!(await isModOrCreator(sub._id.toString(), req.userId!))) {
                return res.status(403).json({ error: 'Not authorized' })
            }

            await Ban.findOneAndDelete({
                subreddit: sub._id,
                user: req.params.userId as string
            })
            res.json({ message: 'User unbanned' })
        } catch (err) {
            res.status(500).json({ error: 'Failed to unban user' })
        }
    }
)

router.get(
    '/:name/bans',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (!(await isModOrCreator(sub._id.toString(), req.userId!))) {
                return res.status(403).json({ error: 'Not authorized' })
            }

            const bans = await Ban.find({ subreddit: sub._id })
                .populate('user', 'username')
                .populate('bannedBy', 'username')
                .sort({ createdAt: -1 })
                .lean()
            res.json(bans)
        } catch (err) {
            res.status(500).json({ error: 'Failed to fetch bans' })
        }
    }
)

// ─── Moderator routes – creator only for adding/removing ───
router.post(
    '/:name/moderators',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (sub.createdBy.toString() !== req.userId!)
                return res
                    .status(403)
                    .json({ error: 'Only the creator can add moderators' })

            const { username } = req.body
            const user = await User.findOne({ username })
            if (!user) return res.status(404).json({ error: 'User not found' })

            const existing = await Moderator.findOne({
                subreddit: sub._id,
                user: user._id
            })
            if (existing)
                return res
                    .status(400)
                    .json({ error: 'User is already a moderator' })

            await new Moderator({ subreddit: sub._id, user: user._id }).save()
            res.json({ message: 'Moderator added' })
        } catch (err) {
            res.status(500).json({ error: 'Failed to add moderator' })
        }
    }
)

router.delete(
    '/:name/moderators/:userId',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (sub.createdBy.toString() !== req.userId!)
                return res
                    .status(403)
                    .json({ error: 'Only the creator can remove moderators' })

            await Moderator.findOneAndDelete({
                subreddit: sub._id,
                user: req.params.userId as string
            }) // ← cast added
            res.json({ message: 'Moderator removed' })
        } catch (err) {
            res.status(500).json({ error: 'Failed to remove moderator' })
        }
    }
)

router.get('/:name/moderators', async (req, res: Response) => {
    try {
        const sub = await Subreddit.findOne({ name: req.params.name as string })
        if (!sub) return res.status(404).json({ error: 'Subreddit not found' })

        const moderators = await Moderator.find({ subreddit: sub._id })
            .populate('user', 'username')
            .lean()
        res.json(moderators)
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch moderators' })
    }
})

// ─── Flair routes – allow moderators ───
router.post(
    '/:name/flair',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (!(await isModOrCreator(sub._id.toString(), req.userId!))) {
                return res.status(403).json({ error: 'Not authorized' })
            }

            const { username, text, color } = req.body
            const user = await User.findOne({ username })
            if (!user) return res.status(404).json({ error: 'User not found' })

            let flair = await UserFlair.findOne({
                subreddit: sub._id,
                user: user._id
            })
            if (flair) {
                flair.text = text
                flair.color = color || '#ffffff'
                await flair.save()
            } else {
                flair = new UserFlair({
                    subreddit: sub._id,
                    user: user._id,
                    text,
                    color: color || '#ffffff'
                })
                await flair.save()
            }
            res.json(flair)
        } catch (err) {
            res.status(500).json({ error: 'Failed to set flair' })
        }
    }
)

router.get('/:name/flair/:userId', async (req, res: Response) => {
    try {
        const sub = await Subreddit.findOne({ name: req.params.name as string })
        if (!sub) return res.status(404).json({ error: 'Subreddit not found' })

        const flair = await UserFlair.findOne({
            subreddit: sub._id,
            user: req.params.userId
        }).lean()
        res.json(flair || null)
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch flair' })
    }
})

// ─── Manage flairs: list and delete (moderators allowed) ───
router.get(
    '/:name/flairs',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (!(await isModOrCreator(sub._id.toString(), req.userId!))) {
                return res.status(403).json({ error: 'Not authorized' })
            }

            const flairs = await UserFlair.find({ subreddit: sub._id })
                .populate('user', 'username')
                .lean()
            res.json(flairs)
        } catch (err) {
            res.status(500).json({ error: 'Failed to fetch flairs' })
        }
    }
)

router.delete(
    '/:name/flair/:userId',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const sub = await Subreddit.findOne({
                name: req.params.name as string
            })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            if (!(await isModOrCreator(sub._id.toString(), req.userId!))) {
                return res.status(403).json({ error: 'Not authorized' })
            }

            await UserFlair.findOneAndDelete({
                subreddit: sub._id,
                user: req.params.userId as string
            })
            res.json({ message: 'Flair removed' })
        } catch (err) {
            res.status(500).json({ error: 'Failed to remove flair' })
        }
    }
)

export default router
