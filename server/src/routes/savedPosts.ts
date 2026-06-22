import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../middleware/auth'
import SavedPost from '../models/SavedPost'

const router = Router()

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const saved = await SavedPost.find({ userId: req.userId! })
            .populate({
                path: 'postId',
                populate: ['userId', 'subreddit']
            })
            .sort({ createdAt: -1 })
            .lean()
        res.json(saved.map((s) => s.postId))
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch saved posts' })
    }
})

router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const { postId } = req.body
        if (!postId) return res.status(400).json({ error: 'postId required' })
        const existing = await SavedPost.findOne({
            userId: req.userId!,
            postId
        })
        if (existing) {
            await existing.deleteOne()
            return res.json({ saved: false })
        }
        await new SavedPost({ userId: req.userId!, postId }).save()
        res.json({ saved: true })
    } catch (err) {
        res.status(500).json({ error: 'Failed to toggle save' })
    }
})

export default router
