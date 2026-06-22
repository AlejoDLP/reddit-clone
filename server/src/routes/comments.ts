import { Router, Response } from 'express'
import Comment from '../models/Comment'
import CommentVote from '../models/CommentVote'
import Post from '../models/Post'
import User from '../models/User'
import Notification from '../models/Notification'
import Ban from '../models/Ban'
import Subreddit from '../models/Subreddit'
import Moderator from '../models/Moderator'
import { authenticate, AuthRequest } from '../middleware/auth'
import { io } from '../index'

const router = Router()

// ─── GET /api/posts/:postId/comments – paginated and sorted ───
router.get('/:postId/comments', async (req: AuthRequest, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1
        const limit = parseInt(req.query.limit as string) || 20
        const sort = (req.query.sort as string) || 'new'
        let sortOption: any = { createdAt: -1 }
        if (sort === 'old') sortOption = { createdAt: 1 }
        else if (sort === 'top') sortOption = { upvotes: -1, createdAt: -1 }
        else if (sort === 'controversial')
            sortOption = { upvotes: 1, downvotes: 1, createdAt: -1 }

        const skip = (page - 1) * limit
        const comments = await Comment.find({
            postId: req.params.postId as string
        })
            .populate('userId', 'username profilePicture')
            .populate('parentComment', 'userId')
            .sort(sortOption)
            .skip(skip)
            .limit(limit + 1)
            .lean()

        const hasMore = comments.length > limit
        if (hasMore) comments.pop()

        let enriched = comments.map((c) => ({ ...c, userVote: 0 }))
        if (req.userId) {
            const commentIds = comments.map((c) => c._id)
            const votes = await CommentVote.find({
                commentId: { $in: commentIds },
                userId: req.userId
            }).lean()
            const voteMap = new Map(
                votes.map((v) => [v.commentId.toString(), v.value])
            )
            enriched = comments.map((c) => ({
                ...c,
                userVote: voteMap.get(c._id.toString()) || 0
            }))
        }

        res.json({ comments: enriched, hasMore, page })
    } catch (err) {
        console.error('Fetch comments error:', err)
        res.status(500).json({ error: 'Failed to fetch comments' })
    }
})

// ─── POST /api/posts/:postId/comments ───
router.post(
    '/:postId/comments',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const { content, parentCommentId } = req.body
            if (!content)
                return res.status(400).json({ error: 'Content is required' })

            const post = await Post.findById(req.params.postId).populate(
                'subreddit'
            )
            if (!post) return res.status(404).json({ error: 'Post not found' })

            const activeBan = await Ban.findOne({
                subreddit: (post.subreddit as any)._id || post.subreddit,
                user: req.userId!,
                $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }]
            })
            if (activeBan) {
                return res
                    .status(403)
                    .json({ error: 'You are banned from this subreddit' })
            }

            const comment = new Comment({
                postId: req.params.postId as string,
                content,
                userId: req.userId!,
                parentComment: parentCommentId || null
            })
            await comment.save()
            await comment.populate('userId', 'username profilePicture')
            await comment.populate('parentComment', 'userId')

            io.to(`post:${post._id}`).emit(
                'comment:created',
                comment.toObject()
            )

            // Notifications (unchanged)
            if (post && post.userId.toString() !== req.userId!.toString()) {
                const notif = await new Notification({
                    recipient: post.userId,
                    sender: req.userId,
                    type: 'comment',
                    post: post._id,
                    comment: comment._id
                }).save()
                io.to(`user:${post.userId}`).emit(
                    'notification',
                    notif.toObject()
                )
            }
            if (parentCommentId) {
                const parentComment = await Comment.findById(parentCommentId)
                if (
                    parentComment &&
                    parentComment.userId.toString() !== req.userId!.toString()
                ) {
                    if (
                        !post ||
                        parentComment.userId.toString() !==
                            post.userId.toString()
                    ) {
                        const notif = await new Notification({
                            recipient: parentComment.userId,
                            sender: req.userId,
                            type: 'comment',
                            post: post._id,
                            comment: comment._id
                        }).save()
                        io.to(`user:${parentComment.userId}`).emit(
                            'notification',
                            notif.toObject()
                        )
                    }
                }
            }
            // @mentions (unchanged)

            res.status(201).json(comment)
        } catch (err) {
            console.error('Create comment error:', err)
            res.status(500).json({ error: 'Failed to create comment' })
        }
    }
)

// ─── POST /api/comments/:id/vote ───
router.post(
    '/:id/vote',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const { value } = req.body
            if (!value || (value !== 1 && value !== -1))
                return res.status(400).json({ error: 'Invalid vote value' })

            const comment = await Comment.findById(req.params.id)
            if (!comment)
                return res.status(404).json({ error: 'Comment not found' })

            const existing = await CommentVote.findOne({
                commentId: comment._id,
                userId: req.userId!
            })

            if (existing) {
                if (existing.value === value) {
                    await CommentVote.deleteOne({ _id: existing._id })
                    if (value === 1) comment.upvotes -= 1
                    else comment.downvotes -= 1
                    await comment.save()
                    io.emit('comment:vote', {
                        commentId: comment._id,
                        upvotes: comment.upvotes,
                        downvotes: comment.downvotes
                    })
                    return res.json({
                        upvotes: comment.upvotes,
                        downvotes: comment.downvotes
                    })
                } else {
                    if (existing.value === 1) {
                        comment.upvotes -= 1
                        comment.downvotes += 1
                    } else {
                        comment.downvotes -= 1
                        comment.upvotes += 1
                    }
                    existing.value = value
                    await existing.save()
                    await comment.save()
                    io.emit('comment:vote', {
                        commentId: comment._id,
                        upvotes: comment.upvotes,
                        downvotes: comment.downvotes
                    })
                    return res.json({
                        upvotes: comment.upvotes,
                        downvotes: comment.downvotes
                    })
                }
            } else {
                const newVote = new CommentVote({
                    commentId: comment._id,
                    userId: req.userId!,
                    value
                })
                await newVote.save()
                if (value === 1) comment.upvotes += 1
                else comment.downvotes += 1
                await comment.save()
                io.emit('comment:vote', {
                    commentId: comment._id,
                    upvotes: comment.upvotes,
                    downvotes: comment.downvotes
                })
                return res.json({
                    upvotes: comment.upvotes,
                    downvotes: comment.downvotes
                })
            }
        } catch (err) {
            console.error('Comment vote error:', err)
            res.status(500).json({ error: 'Vote failed' })
        }
    }
)

// ─── PUT /:postId/comments/:commentId (only author) ───
router.put(
    '/:postId/comments/:commentId',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const comment = await Comment.findById(
                req.params.commentId as string
            )
            if (!comment)
                return res.status(404).json({ error: 'Comment not found' })
            if (comment.userId.toString() !== req.userId!)
                return res.status(403).json({ error: 'Unauthorized' })

            comment.content = req.body.content || comment.content
            await comment.save()
            await comment.populate('userId', 'username profilePicture')

            io.to(`post:${comment.postId}`).emit(
                'comment:updated',
                comment.toObject()
            )

            res.json(comment)
        } catch (err) {
            console.error('Update comment error:', err)
            res.status(500).json({ error: 'Failed to update comment' })
        }
    }
)

// ─── DELETE /:postId/comments/:commentId – author, creator, or moderator ───
router.delete(
    '/:postId/comments/:commentId',
    authenticate,
    async (req: AuthRequest, res: Response) => {
        try {
            const comment = await Comment.findById(
                req.params.commentId as string
            )
            if (!comment)
                return res.status(404).json({ error: 'Comment not found' })

            const post = await Post.findById(comment.postId).populate(
                'subreddit'
            )
            if (!post) return res.status(404).json({ error: 'Post not found' })

            const isAuthor = comment.userId.toString() === req.userId!

            let isCreator = false
            let isMod = false
            const subDoc = post.subreddit as any // populated subreddit
            if (subDoc && subDoc._id) {
                isCreator = subDoc.createdBy?.toString() === req.userId!
                isMod = !!(await Moderator.findOne({
                    subreddit: subDoc._id,
                    user: req.userId!
                }))
            }

            if (!isAuthor && !isCreator && !isMod) {
                return res.status(403).json({ error: 'Unauthorized' })
            }

            await Comment.findByIdAndDelete(comment._id)

            io.to(`post:${post._id}`).emit('comment:deleted', {
                commentId: comment._id,
                postId: post._id
            })

            res.json({ message: 'Comment deleted' })
        } catch (err) {
            console.error('Delete comment error:', err)
            res.status(500).json({ error: 'Failed to delete comment' })
        }
    }
)

export default router
