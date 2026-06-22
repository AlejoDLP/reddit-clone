import { Router, Response } from 'express'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import sharp from 'sharp'
import og from 'open-graph-scraper'
import Post from '../models/Post'
import Comment from '../models/Comment'
import Vote from '../models/Vote'
import Subreddit from '../models/Subreddit'
import User from '../models/User'
import Ban from '../models/Ban'
import Subscription from '../models/Subscription'
import Moderator from '../models/Moderator'
import { authenticate, AuthRequest } from '../middleware/auth'
import { io } from '../index'

const router = Router()

const uploadDir = path.join(__dirname, '..', '..', 'uploads')
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true })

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

// Helper: check if user is moderator of the subreddit
const isModeratorOf = async (subredditId: string, userId: string) => {
    const mod = await Moderator.findOne({
        subreddit: subredditId,
        user: userId
    })
    return !!mod
}

// ─── GET /api/posts (unchanged) ───
router.get('/', async (req: AuthRequest, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1
        const limit = parseInt(req.query.limit as string) || 10
        const sort = (req.query.sort as string) || 'new'
        const subredditName = req.query.subreddit as string
        const search = req.query.search as string
        const flair = req.query.flair as string
        const username = req.query.username as string
        const dateFrom = req.query.dateFrom as string
        const dateTo = req.query.dateTo as string
        const subscribed = req.query.subscribed === 'true'

        const filter: any = {}

        if (search) {
            const escapeRegex = (text: string) =>
                text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            const safeSearch = escapeRegex(search)
            filter.$or = [
                { title: { $regex: safeSearch, $options: 'i' } },
                { content: { $regex: safeSearch, $options: 'i' } }
            ]
        }

        if (subredditName) {
            const sub = await Subreddit.findOne({ name: subredditName })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })
            filter.subreddit = sub._id
        }

        if (flair) {
            filter.flair = flair
        }

        if (username) {
            const user = await User.findOne({ username })
            if (!user) return res.status(404).json({ error: 'User not found' })
            filter.userId = user._id
        }

        if (dateFrom || dateTo) {
            filter.createdAt = {}
            if (dateFrom) filter.createdAt.$gte = new Date(dateFrom)
            if (dateTo) filter.createdAt.$lte = new Date(dateTo)
        }

        if (subscribed && req.userId) {
            const subscriptions = await Subscription.find({
                user: req.userId
            }).lean()
            const subredditIds = subscriptions.map((s) => s.subreddit)
            if (subredditIds.length > 0) {
                filter.subreddit = { $in: subredditIds }
            } else {
                return res.json([])
            }
        }

        let sortOption: any = { createdAt: -1 }
        if (sort === 'top')
            sortOption = { upvotes: -1, downvotes: 1, createdAt: -1 }

        const posts = await Post.find(filter)
            .populate('userId', 'username profilePicture')
            .populate('subreddit', 'name')
            .sort(sortOption)
            .skip((page - 1) * limit)
            .limit(limit)
            .lean()

        let enriched = posts.map((p) => ({ ...p, userVote: 0 }))
        if (req.userId) {
            const postIds = posts.map((p) => p._id)
            const votes = await Vote.find({
                postId: { $in: postIds },
                userId: req.userId
            }).lean()
            const voteMap = new Map(
                votes.map((v) => [v.postId.toString(), v.value])
            )
            enriched = posts.map((p) => ({
                ...p,
                userVote: voteMap.get(p._id.toString()) || 0
            }))
        }

        res.json(enriched)
    } catch (err) {
        console.error('Fetch posts error:', err)
        res.status(500).json({ error: 'Failed to fetch posts' })
    }
})

// ─── GET /api/posts/:id (unchanged) ───
router.get('/:id', async (req: AuthRequest, res: Response) => {
    try {
        const post = await Post.findById(req.params.id)
            .populate('userId', 'username profilePicture')
            .populate('subreddit', 'name createdBy')
            .lean()
        if (!post) return res.status(404).json({ error: 'Post not found' })

        let userVote = 0
        if (req.userId) {
            const vote = await Vote.findOne({
                postId: post._id,
                userId: req.userId
            }).lean()
            userVote = vote ? vote.value : 0
        }

        const isSubredditCreator =
            req.userId === (post.subreddit as any)?.createdBy?.toString()
        res.json({ ...post, userVote, isSubredditCreator })
    } catch (err) {
        console.error('Fetch single post error:', err)
        res.status(500).json({ error: 'Failed to fetch post' })
    }
})

// ─── POST /api/posts (unchanged) ───
router.post(
    '/',
    authenticate,
    upload.array('images', 5),
    async (req: AuthRequest, res: Response) => {
        try {
            const { title, content, subreddit, flair } = req.body
            if (!title || !subreddit)
                return res
                    .status(400)
                    .json({ error: 'Title and subreddit are required' })

            const sub = await Subreddit.findOne({ name: subreddit })
            if (!sub)
                return res.status(404).json({ error: 'Subreddit not found' })

            const activeBan = await Ban.findOne({
                subreddit: sub._id,
                user: req.userId!,
                $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }]
            })
            if (activeBan) {
                return res
                    .status(403)
                    .json({ error: 'You are banned from this subreddit' })
            }

            const images: string[] = []
            if (req.files && Array.isArray(req.files)) {
                for (const file of req.files) {
                    const filename =
                        Date.now() +
                        '-' +
                        Math.round(Math.random() * 1e9) +
                        '.webp'
                    const outputPath = path.join(uploadDir, filename)
                    await sharp(file.buffer)
                        .resize(800, 600, { fit: 'inside' })
                        .webp({ quality: 80 })
                        .toFile(outputPath)
                    images.push(
                        path.join('uploads', filename).replace(/\\/g, '/')
                    )
                }
            }

            let linkPreview = undefined
            const urlRegex = /(https?:\/\/[^\s]+)/g
            const urls = content.match(urlRegex)
            if (urls && urls.length > 0) {
                try {
                    const result = await og({ url: urls[0] })
                    if (!result.error) {
                        linkPreview = {
                            url: urls[0],
                            title: result.result.ogTitle || '',
                            description: result.result.ogDescription || '',
                            image: result.result.ogImage?.[0]?.url || ''
                        }
                    }
                } catch (ogErr) {}
            }

            const post = new Post({
                title,
                content,
                userId: req.userId!,
                subreddit: sub._id,
                images,
                linkPreview,
                flair: flair || ''
            })
            await post.save()
            await post.populate(['userId', 'subreddit'])

            io.emit('post:created', post.toObject())

            res.status(201).json(post)
        } catch (err) {
            console.error('Create post error:', err)
            res.status(500).json({ error: 'Failed to create post' })
        }
    }
)

// ─── POST /:id/vote (unchanged) ───
router.post(
    '/:id/vote',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const { value } = req.body
            if (!value || (value !== 1 && value !== -1))
                return res.status(400).json({ error: 'Invalid vote value' })

            const post = await Post.findById(req.params.id)
            if (!post) return res.status(404).json({ error: 'Post not found' })

            const existing = await Vote.findOne({
                postId: post._id,
                userId: req.userId!
            })

            if (existing) {
                if (existing.value === value) {
                    await Vote.deleteOne({ _id: existing._id })
                    if (value === 1) post.upvotes -= 1
                    else post.downvotes -= 1
                    await post.save()
                    io.emit('post:updated', {
                        _id: post._id,
                        upvotes: post.upvotes,
                        downvotes: post.downvotes
                    })
                    return res.json({
                        upvotes: post.upvotes,
                        downvotes: post.downvotes
                    })
                } else {
                    if (existing.value === 1) {
                        post.upvotes -= 1
                        post.downvotes += 1
                    } else {
                        post.downvotes -= 1
                        post.upvotes += 1
                    }
                    existing.value = value
                    await existing.save()
                    await post.save()
                    io.emit('post:updated', {
                        _id: post._id,
                        upvotes: post.upvotes,
                        downvotes: post.downvotes
                    })
                    return res.json({
                        upvotes: post.upvotes,
                        downvotes: post.downvotes
                    })
                }
            } else {
                const newVote = new Vote({
                    postId: post._id,
                    userId: req.userId!,
                    value
                })
                await newVote.save()
                if (value === 1) post.upvotes += 1
                else post.downvotes += 1
                await post.save()
                io.emit('post:updated', {
                    _id: post._id,
                    upvotes: post.upvotes,
                    downvotes: post.downvotes
                })
                return res.json({
                    upvotes: post.upvotes,
                    downvotes: post.downvotes
                })
            }
        } catch (err) {
            console.error('Vote error:', err)
            res.status(500).json({ error: 'Vote failed' })
        }
    }
)

// ─── PUT /:id – edit (author only) unchanged ───
router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const post = await Post.findById(req.params.id)
        if (!post) return res.status(404).json({ error: 'Post not found' })
        if (post.userId.toString() !== req.userId!)
            return res.status(403).json({ error: 'Unauthorized' })

        const { title, content, flair } = req.body
        if (title) post.title = title
        if (content) post.content = content
        if (flair !== undefined) post.flair = flair
        await post.save()
        await post.populate(['userId', 'subreddit'])

        io.emit('post:updated', post.toObject())

        res.json(post)
    } catch (err) {
        console.error('Update post error:', err)
        res.status(500).json({ error: 'Failed to update post' })
    }
})

// ─── DELETE /:id – allow author, creator, or moderator ───
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const post = await Post.findById(req.params.id).populate('subreddit')
        if (!post) return res.status(404).json({ error: 'Post not found' })

        const sub = await Subreddit.findById(post.subreddit)
        const isAuthor = post.userId.toString() === req.userId!
        const isCreator = sub?.createdBy.toString() === req.userId!
        const isMod = sub
            ? await isModeratorOf(sub._id.toString(), req.userId!)
            : false

        if (!isAuthor && !isCreator && !isMod) {
            return res.status(403).json({ error: 'Unauthorized' })
        }

        if (post.images && post.images.length > 0) {
            for (const imagePath of post.images) {
                const otherPosts = await Post.countDocuments({
                    _id: { $ne: post._id },
                    images: imagePath
                })
                const userWithSamePicture = await User.countDocuments({
                    profilePicture: imagePath
                })
                if (otherPosts === 0 && userWithSamePicture === 0) {
                    const fullPath = path.join(
                        uploadDir,
                        path.basename(imagePath)
                    )
                    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath)
                }
            }
        }

        await Post.findByIdAndDelete(post._id)
        await Comment.deleteMany({ postId: post._id })
        await Vote.deleteMany({ postId: post._id })

        io.emit('post:deleted', { postId: req.params.id })

        res.json({ message: 'Post deleted' })
    } catch (err) {
        console.error('Delete post error:', err)
        res.status(500).json({ error: 'Failed to delete post' })
    }
})

// ─── PUT /:id/pin – allow creator or moderator ───
router.put(
    '/:id/pin',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const post = await Post.findById(req.params.id).populate(
                'subreddit'
            )
            if (!post) return res.status(404).json({ error: 'Post not found' })

            const sub = await Subreddit.findById(
                (post.subreddit as any)._id || post.subreddit
            )
            const isCreator = sub?.createdBy.toString() === req.userId!
            const isMod = sub
                ? await isModeratorOf(sub._id.toString(), req.userId!)
                : false

            if (!isCreator && !isMod) {
                return res
                    .status(403)
                    .json({ error: 'Only moderators can pin posts' })
            }

            post.pinned = !post.pinned
            post.pinnedAt = post.pinned ? new Date() : null
            await post.save()

            io.emit('post:updated', post.toObject())

            res.json(post)
        } catch (err) {
            console.error('Pin toggle error:', err)
            res.status(500).json({ error: 'Failed to toggle pin' })
        }
    }
)

export default router
