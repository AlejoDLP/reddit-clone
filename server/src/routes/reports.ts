import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../middleware/auth'
import Report from '../models/Report'
import Subreddit from '../models/Subreddit'
import Moderator from '../models/Moderator'

const router = Router()

// POST /api/reports – submit a report (any authenticated user)
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const { postId, commentId, reason } = req.body
        if (!reason)
            return res.status(400).json({ error: 'Reason is required' })
        if (!postId && !commentId)
            return res
                .status(400)
                .json({ error: 'postId or commentId required' })

        const report = new Report({
            postId: postId || null,
            commentId: commentId || null,
            reportedBy: req.userId!,
            reason
        })
        await report.save()
        res.status(201).json(report)
    } catch (err) {
        console.error('Report error:', err)
        res.status(500).json({ error: 'Failed to submit report' })
    }
})

// GET /api/reports?subreddit=name – list reports for a subreddit (creator or moderator)
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const subredditName = req.query.subreddit as string
        if (!subredditName)
            return res.status(400).json({ error: 'subreddit query required' })

        const sub = await Subreddit.findOne({ name: subredditName })
        if (!sub) return res.status(404).json({ error: 'Subreddit not found' })

        const isCreator = sub.createdBy.toString() === req.userId!
        const isMod = await Moderator.findOne({
            subreddit: sub._id,
            user: req.userId!
        })
        if (!isCreator && !isMod)
            return res.status(403).json({ error: 'Not authorized' })

        const reports = await Report.find({ status: 'open' })
            .populate('postId', 'title')
            .populate('commentId', 'content')
            .populate('reportedBy', 'username')
            .sort({ createdAt: -1 })
            .lean()
        res.json(reports)
    } catch (err) {
        console.error('Fetch reports error:', err)
        res.status(500).json({ error: 'Failed to fetch reports' })
    }
})

// PUT /api/reports/:id – resolve or ignore (anyone with report access)
router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const { status } = req.body // 'resolved' or 'ignored'
        const report = await Report.findById(req.params.id)
        if (!report) return res.status(404).json({ error: 'Report not found' })
        report.status = status
        await report.save()
        res.json(report)
    } catch (err) {
        res.status(500).json({ error: 'Failed to update report' })
    }
})

export default router
