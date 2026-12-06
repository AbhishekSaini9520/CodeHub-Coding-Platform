const express = require('express');
const router = express.Router();
const userMiddleware = require('../middleware/userMiddleware');
const guestMiddleware = require('../middleware/guestMiddleware');

const {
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
} = require('../controllers/discussionController');

// Problem discussions list
router.get('/problem/:problemId', guestMiddleware, getDiscussionsByProblem);

// Single discussion
router.get('/:id', guestMiddleware, getDiscussionById);

// Create discussion
router.post('/', userMiddleware, createDiscussion);

// Update discussion
router.put('/:id', userMiddleware, updateDiscussion);

// Delete discussion
router.delete('/:id', userMiddleware, deleteDiscussion);

// Replies
router.post('/:id/reply', userMiddleware, addReply);
router.post('/:id/replies', userMiddleware, addReply);
router.delete('/:id/reply/:replyId', userMiddleware, deleteReply);
router.delete('/:id/replies/:replyId', userMiddleware, deleteReply);

// Votes & Resolve
router.put('/:id/upvote', userMiddleware, toggleUpvote);
router.put('/:id/downvote', userMiddleware, toggleDownvote);
router.put('/:id/resolve', userMiddleware, toggleResolve);

module.exports = router;
