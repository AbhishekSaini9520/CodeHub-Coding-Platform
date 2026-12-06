const Discussion = require('../models/discussion');
const Problem = require('../models/problem');

// @desc    Create a new discussion post for a problem
// @route   POST /discuss
// @access  Private (userMiddleware)
const createDiscussion = async (req, res) => {
    try {
        const { problemId, title, content, category, tags } = req.body;

        if (!problemId || !title || !content) {
            return res.status(400).json({ message: 'Problem ID, title, and content are required.' });
        }

        // Verify problem exists
        const problemExists = await Problem.findById(problemId);
        if (!problemExists) {
            return res.status(404).json({ message: 'Problem not found.' });
        }

        // Normalize tags
        let processedTags = [];
        if (Array.isArray(tags)) {
            processedTags = tags.map((t) => String(t).trim()).filter(Boolean);
        } else if (typeof tags === 'string') {
            processedTags = tags
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean);
        }

        const discussion = await Discussion.create({
            problemId,
            user: req.result._id,
            title: title.trim(),
            content,
            category: category || 'Discussion',
            tags: processedTags,
        });

        const populatedDiscussion = await Discussion.findById(discussion._id).populate(
            'user',
            'firstName lastName profileImage role'
        );

        res.status(201).json(populatedDiscussion);
    } catch (error) {
        console.error('Error creating discussion:', error);
        res.status(500).json({ message: error.message || 'Server error creating discussion' });
    }
};

// @desc    Get all discussions for a problem with filters, search, and sorting
// @route   GET /discuss/problem/:problemId
// @access  Public / Guest
const getDiscussionsByProblem = async (req, res) => {
    try {
        const { problemId } = req.params;
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.max(1, parseInt(req.query.limit) || 20);
        const category = req.query.category || '';
        const keyword = req.query.keyword || req.query.search || '';
        const sortBy = req.query.sortBy || 'recent'; // 'recent', 'oldest', 'upvotes', 'replies', 'unresolved'

        const filter = { problemId };

        if (category && category !== 'All') {
            filter.category = category;
        }

        if (sortBy === 'unresolved') {
            filter.isResolved = false;
        }

        if (keyword) {
            const regex = new RegExp(keyword, 'i');
            filter.$or = [{ title: regex }, { content: regex }, { tags: regex }];
        }

        const count = await Discussion.countDocuments(filter);

        let query = Discussion.find(filter)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role');

        if (sortBy === 'oldest') {
            query = query.sort({ createdAt: 1 });
        } else if (sortBy === 'upvotes') {
            // Sort by vote count descending: we can use MongoDB aggregation or compute via slice
            // For standard find, we sort by number of upvotes descending, then createdAt descending
            // Using aggregate or sorting in memory if limit is reasonable, or aggregate pipeline
        } else if (sortBy === 'replies') {
            // Handled via aggregation or post-sort
        } else {
            // default recent
            query = query.sort({ createdAt: -1 });
        }

        let discussions;
        if (sortBy === 'upvotes' || sortBy === 'replies') {
            // Use aggregation pipeline to support sorting by array length
            const sortField = sortBy === 'upvotes' ? { netVotes: -1, createdAt: -1 } : { repliesCount: -1, createdAt: -1 };

            const pipeline = [
                { $match: filter },
                {
                    $addFields: {
                        upvotesCount: { $size: { $ifNull: ['$upvotes', []] } },
                        downvotesCount: { $size: { $ifNull: ['$downvotes', []] } },
                        repliesCount: { $size: { $ifNull: ['$replies', []] } },
                        netVotes: {
                            $subtract: [
                                { $size: { $ifNull: ['$upvotes', []] } },
                                { $size: { $ifNull: ['$downvotes', []] } },
                            ],
                        },
                    },
                },
                { $sort: sortField },
                { $skip: (page - 1) * limit },
                { $limit: limit },
            ];

            const rawDiscussions = await Discussion.aggregate(pipeline);
            // Populate user and replies.user
            discussions = await Discussion.populate(rawDiscussions, [
                { path: 'user', select: 'firstName lastName profileImage role' },
                { path: 'replies.user', select: 'firstName lastName profileImage role' },
            ]);
        } else {
            discussions = await query.skip((page - 1) * limit).limit(limit);
        }

        res.json({
            discussions,
            page,
            totalPages: Math.ceil(count / limit) || 1,
            totalDiscussions: count,
        });
    } catch (error) {
        console.error('Error fetching discussions:', error);
        res.status(500).json({ message: error.message || 'Server error fetching discussions' });
    }
};

// @desc    Get a single discussion by ID
// @route   GET /discuss/:id
// @access  Public / Guest
const getDiscussionById = async (req, res) => {
    try {
        const discussion = await Discussion.findById(req.params.id)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role')
            .populate('problemId', 'title difficulty');

        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        res.json(discussion);
    } catch (error) {
        console.error('Error getting discussion by id:', error);
        res.status(500).json({ message: error.message || 'Server error getting discussion' });
    }
};

// @desc    Update a discussion post
// @route   PUT /discuss/:id
// @access  Private (userMiddleware)
const updateDiscussion = async (req, res) => {
    try {
        const { title, content, category, tags } = req.body;
        const discussion = await Discussion.findById(req.params.id);

        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        const isOwner = discussion.user.toString() === req.result._id.toString();
        const isAdmin = req.result.role === 'admin' || req.result.role === 'superadmin';

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ message: 'Unauthorized to update this discussion.' });
        }

        if (title !== undefined) discussion.title = title.trim();
        if (content !== undefined) discussion.content = content;
        if (category !== undefined) discussion.category = category;
        if (tags !== undefined) {
            if (Array.isArray(tags)) {
                discussion.tags = tags.map((t) => String(t).trim()).filter(Boolean);
            } else if (typeof tags === 'string') {
                discussion.tags = tags
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean);
            }
        }

        const updated = await discussion.save();
        const populated = await Discussion.findById(updated._id)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role');

        res.json(populated);
    } catch (error) {
        console.error('Error updating discussion:', error);
        res.status(500).json({ message: error.message || 'Server error updating discussion' });
    }
};

// @desc    Delete a discussion post
// @route   DELETE /discuss/:id
// @access  Private (userMiddleware)
const deleteDiscussion = async (req, res) => {
    try {
        const discussion = await Discussion.findById(req.params.id);

        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        const isOwner = discussion.user.toString() === req.result._id.toString();
        const isAdmin = req.result.role === 'admin' || req.result.role === 'superadmin';

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ message: 'Unauthorized to delete this discussion.' });
        }

        await discussion.deleteOne();
        res.json({ message: 'Discussion removed successfully', id: req.params.id });
    } catch (error) {
        console.error('Error deleting discussion:', error);
        res.status(500).json({ message: error.message || 'Server error deleting discussion' });
    }
};

// @desc    Add reply to a discussion
// @route   POST /discuss/:id/reply
// @access  Private (userMiddleware)
const addReply = async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({ message: 'Reply text cannot be empty.' });
        }

        const discussion = await Discussion.findById(req.params.id);
        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        const isVerified = req.result.role === 'admin' || req.result.role === 'superadmin';

        discussion.replies.push({
            user: req.result._id,
            text: text.trim(),
            isVerified,
        });

        await discussion.save();

        const updated = await Discussion.findById(req.params.id)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role');

        res.json(updated);
    } catch (error) {
        console.error('Error adding reply:', error);
        res.status(500).json({ message: error.message || 'Server error adding reply' });
    }
};

// @desc    Delete a reply from a discussion
// @route   DELETE /discuss/:id/reply/:replyId
// @access  Private (userMiddleware)
const deleteReply = async (req, res) => {
    try {
        const { id, replyId } = req.params;
        const discussion = await Discussion.findById(id);

        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        const reply = discussion.replies.id(replyId);
        if (!reply) {
            return res.status(404).json({ message: 'Reply not found.' });
        }

        const isReplyOwner = reply.user.toString() === req.result._id.toString();
        const isAdmin = req.result.role === 'admin' || req.result.role === 'superadmin';

        if (!isReplyOwner && !isAdmin) {
            return res.status(403).json({ message: 'Unauthorized to delete this reply.' });
        }

        discussion.replies.pull(replyId);
        await discussion.save();

        const updated = await Discussion.findById(id)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role');

        res.json(updated);
    } catch (error) {
        console.error('Error deleting reply:', error);
        res.status(500).json({ message: error.message || 'Server error deleting reply' });
    }
};

// @desc    Toggle upvote on discussion post
// @route   PUT /discuss/:id/upvote
// @access  Private (userMiddleware)
const toggleUpvote = async (req, res) => {
    try {
        const discussion = await Discussion.findById(req.params.id);
        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        const userIdStr = req.result._id.toString();
        const hasUpvoted = discussion.upvotes.some((u) => u.toString() === userIdStr);

        if (hasUpvoted) {
            // Remove upvote
            discussion.upvotes = discussion.upvotes.filter((u) => u.toString() !== userIdStr);
        } else {
            // Add upvote and remove downvote if exists
            discussion.upvotes.push(req.result._id);
            discussion.downvotes = discussion.downvotes.filter((u) => u.toString() !== userIdStr);
        }

        await discussion.save();

        const updated = await Discussion.findById(req.params.id)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role');

        res.json(updated);
    } catch (error) {
        console.error('Error toggling upvote:', error);
        res.status(500).json({ message: error.message || 'Server error toggling upvote' });
    }
};

// @desc    Toggle downvote on discussion post
// @route   PUT /discuss/:id/downvote
// @access  Private (userMiddleware)
const toggleDownvote = async (req, res) => {
    try {
        const discussion = await Discussion.findById(req.params.id);
        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        const userIdStr = req.result._id.toString();
        const hasDownvoted = discussion.downvotes.some((u) => u.toString() === userIdStr);

        if (hasDownvoted) {
            // Remove downvote
            discussion.downvotes = discussion.downvotes.filter((u) => u.toString() !== userIdStr);
        } else {
            // Add downvote and remove upvote if exists
            discussion.downvotes.push(req.result._id);
            discussion.upvotes = discussion.upvotes.filter((u) => u.toString() !== userIdStr);
        }

        await discussion.save();

        const updated = await Discussion.findById(req.params.id)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role');

        res.json(updated);
    } catch (error) {
        console.error('Error toggling downvote:', error);
        res.status(500).json({ message: error.message || 'Server error toggling downvote' });
    }
};

// @desc    Toggle resolved status on discussion post
// @route   PUT /discuss/:id/resolve
// @access  Private (userMiddleware)
const toggleResolve = async (req, res) => {
    try {
        const discussion = await Discussion.findById(req.params.id);
        if (!discussion) {
            return res.status(404).json({ message: 'Discussion post not found.' });
        }

        const isOwner = discussion.user.toString() === req.result._id.toString();
        const isAdmin = req.result.role === 'admin' || req.result.role === 'superadmin';

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ message: 'Unauthorized to resolve this discussion.' });
        }

        discussion.isResolved = !discussion.isResolved;
        await discussion.save();

        const updated = await Discussion.findById(req.params.id)
            .populate('user', 'firstName lastName profileImage role')
            .populate('replies.user', 'firstName lastName profileImage role');

        res.json(updated);
    } catch (error) {
        console.error('Error toggling resolve:', error);
        res.status(500).json({ message: error.message || 'Server error toggling resolve' });
    }
};

module.exports = {
    createDiscussion,
    getDiscussionsByProblem,
    getDiscussionById,
    updateDiscussion,
    deleteDiscussion,
    addReply,
    deleteReply,
    toggleUpvote,
    toggleDownvote,
    toggleResolve,
};
