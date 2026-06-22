import { Router, Response } from 'express'
import mongoose from 'mongoose'
import { authenticate, AuthRequest } from '../middleware/auth'
import Notification from '../models/Notification'

const router = Router()

// GET /api/notifications
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.userId!)
        const notifications = await Notification.find({ recipient: userId })
            .populate('sender', 'username')
            .populate('post', 'title')
            .populate('comment', 'content')
            .sort({ createdAt: -1 })
            .lean()
        res.json(notifications)
    } catch (err) {
        console.error('Fetch notifications error:', err)
        res.status(500).json({ error: 'Failed to fetch notifications' })
    }
})

// DELETE /api/notifications/:id – delete a single notification (only if recipient)
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.userId!)
        const notificationId = new mongoose.Types.ObjectId(
            req.params.id as string
        )
        const notif = await Notification.findOneAndDelete({
            _id: notificationId,
            recipient: userId
        })
        if (!notif)
            return res.status(404).json({ error: 'Notification not found' })
        res.json({ message: 'Notification deleted' })
    } catch (err) {
        console.error('Delete notification error:', err)
        res.status(500).json({ error: 'Failed to delete notification' })
    }
})

// DELETE /api/notifications – delete all notifications for current user
router.delete('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.userId!)
        await Notification.deleteMany({ recipient: userId })
        res.json({ message: 'All notifications deleted' })
    } catch (err) {
        console.error('Delete all notifications error:', err)
        res.status(500).json({ error: 'Failed to delete notifications' })
    }
})

export default router
