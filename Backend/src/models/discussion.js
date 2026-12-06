const mongoose = require('mongoose');
const { Schema } = mongoose;

const replySchema = new Schema(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: 'user',
            required: true,
        },
        text: {
            type: String,
            required: true,
            trim: true,
        },
        isVerified: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

const discussionSchema = new Schema(
    {
        problemId: {
            type: Schema.Types.ObjectId,
            ref: 'problem',
            required: true,
            index: true,
        },
        user: {
            type: Schema.Types.ObjectId,
            ref: 'user',
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxLength: 300,
        },
        content: {
            type: String,
            required: true,
        },
        category: {
            type: String,
            enum: ['Solution', 'Approach', 'Question', 'Bug/Issue', 'Discussion', 'Other'],
            default: 'Discussion',
            index: true,
        },
        tags: [
            {
                type: String,
                trim: true,
            },
        ],
        replies: [replySchema],
        upvotes: [
            {
                type: Schema.Types.ObjectId,
                ref: 'user',
            },
        ],
        downvotes: [
            {
                type: Schema.Types.ObjectId,
                ref: 'user',
            },
        ],
        isResolved: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

discussionSchema.index({ problemId: 1, createdAt: -1 });

const Discussion = mongoose.model('discussion', discussionSchema);

module.exports = Discussion;
