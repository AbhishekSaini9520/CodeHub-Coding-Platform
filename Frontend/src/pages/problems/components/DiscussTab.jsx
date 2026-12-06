import { useState, useEffect, useMemo, useRef } from 'react';
import {ThumbsUp,ThumbsDown,MessageSquare,CheckCircle2,Plus,Search,ArrowLeft,Trash2,Edit3,Code,Send,Loader2,Tag,X,User as UserIcon,Sparkles,ChevronDown,Check,Filter,} from 'lucide-react';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import { useAuth } from '../../../context/AuthContext';
import {getProblemDiscussions,getDiscussionById,createDiscussion,updateDiscussion,deleteDiscussion,addDiscussionReply,deleteDiscussionReply,toggleUpvoteDiscussion,toggleDownvoteDiscussion,toggleResolveDiscussion,} from '../../../api/discussion.api';

const CATEGORIES = ['All', 'Solution', 'Approach', 'Question', 'Bug/Issue', 'Discussion', 'Other'];

const CATEGORY_COLORS = {
    Solution: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    Approach: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
    Question: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    'Bug/Issue': 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    Discussion: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    Other: 'bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20',
};

const SOLUTION_TEMPLATE = `### Intuition
<!-- Describe your first thoughts on how to solve this problem. -->

### Approach
<!-- Describe your approach to solving the problem. -->

### Complexity
- **Time complexity:** $O(N)$
- **Space complexity:** $O(1)$

### Code
\`\`\`cpp
class Solution {
public:
    // Write your solution here
};
\`\`\`
`;

function timeAgo(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return date.toLocaleDateString();
}

const DiscussTab = ({ problemId, problem }) => {
    const { user } = useAuth();
    const activeProblemId = problemId || problem?._id;

    // View state: 'list' | 'detail' | 'create' | 'edit'
    const [view, setView] = useState('list');
    const [selectedPostId, setSelectedPostId] = useState(null);
    const [selectedPost, setSelectedPost] = useState(null);

    // List states
    const [discussions, setDiscussions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchKeyword, setSearchKeyword] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [categoryOpen, setCategoryOpen] = useState(false);
    const [sortBy, setSortBy] = useState('recent'); // 'recent', 'upvotes', 'replies', 'unresolved', 'oldest'

    const categoryDropdownRef = useRef(null);

    // Form states (Create / Edit)
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [category, setCategory] = useState('Discussion');
    const [tagsInput, setTagsInput] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [editingPostId, setEditingPostId] = useState(null);

    // Reply state
    const [replyText, setReplyText] = useState('');
    const [replySubmitting, setReplySubmitting] = useState(false);

    // Close category dropdown when clicked outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target)) {
                setCategoryOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Fetch discussions list
    const fetchDiscussions = async () => {
        if (!activeProblemId) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const params = {
                category: selectedCategory,
                search: searchKeyword,
                sortBy: sortBy,
            };
            const data = await getProblemDiscussions(activeProblemId, params);
            setDiscussions(Array.isArray(data?.discussions) ? data.discussions : []);
        } catch (error) {
            console.error('Error fetching discussions:', error);
            setDiscussions([]);
        } finally {
            setLoading(false);
        }
    };

    // Load discussions when activeProblemId, category, or sortBy changes
    useEffect(() => {
        if (activeProblemId && view === 'list') {
            fetchDiscussions();
        } else if (!activeProblemId) {
            setLoading(false);
        }
    }, [activeProblemId, selectedCategory, sortBy, view]);

    // Handle search submission
    const handleSearch = (e) => {
        e.preventDefault();
        fetchDiscussions();
    };

    // Load single post for detail view
    const loadPostDetail = async (id) => {
        try {
            setLoading(true);
            const data = await getDiscussionById(id);
            setSelectedPost(data);
            setSelectedPostId(id);
            setView('detail');
        } catch (error) {
            console.error('Error loading post detail:', error);
            toast.error(error.response?.data?.message || 'Could not load discussion');
        } finally {
            setLoading(false);
        }
    };

    // Start create
    const handleOpenCreate = () => {
        if (!user) {
            toast.error('Please login to create a discussion post');
            return;
        }
        setTitle('');
        setContent('');
        setCategory('Discussion');
        setTagsInput('');
        setEditingPostId(null);
        setView('create');
    };

    // Start edit
    const handleOpenEdit = (post) => {
        setTitle(post.title);
        setContent(post.content);
        setCategory(post.category);
        setTagsInput((post.tags || []).join(', '));
        setEditingPostId(post._id);
        setView('edit');
    };

    // Insert solution template
    const handleInsertTemplate = () => {
        setContent(SOLUTION_TEMPLATE);
        setCategory('Solution');
        if (!tagsInput) {
            setTagsInput('C++, Solution, Complexity');
        }
        toast.success('Solution template applied!');
    };

    // Submit Create or Edit
    const handleSubmitPost = async (e) => {
        e.preventDefault();
        if (!title.trim() || !content.trim()) {
            toast.error('Title and content are required');
            return;
        }

        try {
            setSubmitting(true);
            const payload = {
                problemId,
                title: title.trim(),
                content,
                category,
                tags: tagsInput,
            };

            if (editingPostId) {
                const updated = await updateDiscussion(editingPostId, payload);
                toast.success('Discussion updated successfully!');
                setSelectedPost(updated);
                setView('detail');
            } else {
                const created = await createDiscussion(payload);
                toast.success('Discussion posted successfully!');
                setSelectedPost(created);
                setSelectedPostId(created._id);
                setView('detail');
            }
        } catch (error) {
            console.error('Error submitting discussion:', error);
            toast.error(error.response?.data?.message || 'Failed to submit discussion');
        } finally {
            setSubmitting(false);
        }
    };

    // Delete post
    const handleDeletePost = async (id) => {
        if (!window.confirm('Are you sure you want to delete this discussion post?')) return;
        try {
            await deleteDiscussion(id);
            toast.success('Discussion deleted');
            if (view === 'detail') {
                setView('list');
            }
            fetchDiscussions();
        } catch (error) {
            console.error('Error deleting discussion:', error);
            toast.error(error.response?.data?.message || 'Failed to delete discussion');
        }
    };

    // Upvote handler
    const handleUpvote = async (id, e) => {
        if (e) e.stopPropagation();
        if (!user) {
            toast.error('Please login to upvote');
            return;
        }

        try {
            const updated = await toggleUpvoteDiscussion(id);
            if (selectedPost && selectedPost._id === id) {
                setSelectedPost(updated);
            }
            // Update list state in place
            setDiscussions((prev) => prev.map((item) => (item._id === id ? updated : item)));
        } catch (error) {
            console.error('Error upvoting:', error);
            toast.error(error.response?.data?.message || 'Vote failed');
        }
    };

    // Downvote handler
    const handleDownvote = async (id, e) => {
        if (e) e.stopPropagation();
        if (!user) {
            toast.error('Please login to downvote');
            return;
        }

        try {
            const updated = await toggleDownvoteDiscussion(id);
            if (selectedPost && selectedPost._id === id) {
                setSelectedPost(updated);
            }
            // Update list state in place
            setDiscussions((prev) => prev.map((item) => (item._id === id ? updated : item)));
        } catch (error) {
            console.error('Error downvoting:', error);
            toast.error(error.response?.data?.message || 'Vote failed');
        }
    };

    // Toggle resolve
    const handleToggleResolve = async (id) => {
        if (!user) return;
        try {
            const updated = await toggleResolveDiscussion(id);
            setSelectedPost(updated);
            setDiscussions((prev) => prev.map((item) => (item._id === id ? updated : item)));
            toast.success(updated.isResolved ? 'Marked as resolved' : 'Marked as unresolved');
        } catch (error) {
            console.error('Error resolving:', error);
            toast.error(error.response?.data?.message || 'Action failed');
        }
    };

    // Submit reply
    const handleAddReply = async (e) => {
        e.preventDefault();
        if (!user) {
            toast.error('Please login to reply');
            return;
        }
        if (!replyText.trim()) return;

        try {
            setReplySubmitting(true);
            const updated = await addDiscussionReply(selectedPostId, replyText.trim());
            setSelectedPost(updated);
            setReplyText('');
            toast.success('Reply posted!');
        } catch (error) {
            console.error('Error adding reply:', error);
            toast.error(error.response?.data?.message || 'Failed to post reply');
        } finally {
            setReplySubmitting(false);
        }
    };

    // Delete reply
    const handleDeleteReply = async (replyId) => {
        if (!window.confirm('Delete this reply?')) return;
        try {
            const updated = await deleteDiscussionReply(selectedPostId, replyId);
            setSelectedPost(updated);
            toast.success('Reply deleted');
        } catch (error) {
            console.error('Error deleting reply:', error);
            toast.error(error.response?.data?.message || 'Failed to delete reply');
        }
    };

    // Helpers to check if current user has upvoted/downvoted
    const hasUpvoted = (post) => {
        if (!user || !post?.upvotes) return false;
        return post.upvotes.some((u) => (typeof u === 'string' ? u : u._id) === user._id);
    };

    const hasDownvoted = (post) => {
        if (!user || !post?.downvotes) return false;
        return post.downvotes.some((u) => (typeof u === 'string' ? u : u._id) === user._id);
    };

    const isPostOwnerOrAdmin = (post) => {
        if (!user || !post?.user) return false;
        const ownerId = typeof post.user === 'string' ? post.user : post.user._id;
        return ownerId === user._id || user.role === 'admin' || user.role === 'superadmin';
    };

    // ==========================================
    // RENDER: CREATE / EDIT VIEW
    // ==========================================
    if (view === 'create' || view === 'edit') {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-[#2f2f2f]">
                    <button
                        type="button"
                        onClick={() => setView(editingPostId ? 'detail' : 'list')}
                        className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-black dark:text-gray-400 dark:hover:text-white transition-colors"
                    >
                        <ArrowLeft size={16} />
                        Back
                    </button>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                        {view === 'create' ? 'Create Discussion' : 'Edit Discussion'}
                    </h2>
                    {view === 'create' && (
                        <button
                            type="button"
                            onClick={handleInsertTemplate}
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 hover:bg-yellow-500/20 transition-all border border-yellow-500/30"
                        >
                            <Sparkles size={14} />
                            Solution Template
                        </button>
                    )}
                </div>

                <form onSubmit={handleSubmitPost} className="space-y-4">
                    {/* Category Selection */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1.5">
                            Category
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setCategory(cat)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                                        category === cat
                                            ? 'bg-yellow-500 text-black border-yellow-500 shadow-sm'
                                            : 'bg-gray-100 dark:bg-[#262626] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-[#333] hover:border-gray-400'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Title Input */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1.5">
                            Title
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Optimal O(N) Two-Pointer Approach with Clean C++ Code"
                            className="w-full px-4 py-2.5 rounded-lg text-sm bg-white dark:bg-[#262626] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
                            required
                        />
                    </div>

                    {/* Tags Input */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1.5">
                            Tags (comma separated)
                        </label>
                        <input
                            type="text"
                            value={tagsInput}
                            onChange={(e) => setTagsInput(e.target.value)}
                            placeholder="e.g. C++, Two Pointers, O(N), Intuition"
                            className="w-full px-4 py-2 rounded-lg text-sm bg-white dark:bg-[#262626] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
                        />
                    </div>

                    {/* Content Textarea */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                Content (Markdown & Code Supported)
                            </label>
                            <span className="text-[11px] text-gray-500 dark:text-gray-400">
                                Use ```language for code blocks
                            </span>
                        </div>
                        <textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            rows={12}
                            placeholder="Share your thoughts, solution code, or questions here..."
                            className="w-full font-mono text-sm px-4 py-3 rounded-lg bg-white dark:bg-[#262626] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
                            required
                        />
                    </div>

                    {/* Buttons */}
                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => setView(editingPostId ? 'detail' : 'list')}
                            className="px-4 py-2 text-sm font-medium rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#262626] transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black transition-all disabled:opacity-50 shadow-sm"
                        >
                            {submitting && <Loader2 size={16} className="animate-spin" />}
                            {view === 'create' ? 'Post Discussion' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        );
    }

    // ==========================================
    // RENDER: DETAIL VIEW
    // ==========================================
    if (view === 'detail' && selectedPost) {
        const upvoted = hasUpvoted(selectedPost);
        const downvoted = hasDownvoted(selectedPost);
        const netVotes = (selectedPost.upvotes?.length || 0) - (selectedPost.downvotes?.length || 0);
        const canManage = isPostOwnerOrAdmin(selectedPost);

        return (
            <div className="space-y-6">
                {/* Top Nav */}
                <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-[#2f2f2f]">
                    <button
                        type="button"
                        onClick={() => {
                            setView('list');
                            fetchDiscussions();
                        }}
                        className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-black dark:text-gray-400 dark:hover:text-white transition-colors"
                    >
                        <ArrowLeft size={16} />
                        Back to Discussions
                    </button>

                    {canManage && (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => handleToggleResolve(selectedPost._id)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                                    selectedPost.isResolved
                                        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                                        : 'bg-gray-100 dark:bg-[#262626] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-[#333] hover:text-emerald-500'
                                }`}
                            >
                                <CheckCircle2 size={14} />
                                {selectedPost.isResolved ? 'Resolved' : 'Mark Resolved'}
                            </button>
                            <button
                                type="button"
                                onClick={() => handleOpenEdit(selectedPost)}
                                className="p-1.5 text-gray-500 hover:text-yellow-500 transition-colors"
                                title="Edit Post"
                            >
                                <Edit3 size={16} />
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDeletePost(selectedPost._id)}
                                className="p-1.5 text-gray-500 hover:text-rose-500 transition-colors"
                                title="Delete Post"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    )}
                </div>

                {/* Main Post Card */}
                <div className="bg-white dark:bg-[#202020] rounded-xl border border-gray-200 dark:border-[#2f2f2f] p-5 shadow-sm space-y-4">
                    {/* Header info */}
                    <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                        CATEGORY_COLORS[selectedPost.category] || CATEGORY_COLORS.Other
                                    }`}
                                >
                                    {selectedPost.category}
                                </span>
                                {selectedPost.isResolved && (
                                    <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                        <CheckCircle2 size={12} /> Resolved
                                    </span>
                                )}
                            </div>
                            <h1 className="text-xl font-bold text-gray-900 dark:text-white pt-1">
                                {selectedPost.title}
                            </h1>
                        </div>
                    </div>

                    {/* Author & Date */}
                    <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 pb-3 border-b border-gray-100 dark:border-[#2a2a2a]">
                        <img
                            src={
                                selectedPost.user?.profileImage ||
                                'https://res.cloudinary.com/diq2vbfgs/image/upload/v1772708785/defaultProfile_eo9p4m.png'
                            }
                            alt={selectedPost.user?.firstName || 'User'}
                            className="w-7 h-7 rounded-full object-cover ring-1 ring-gray-300 dark:ring-[#3a3a3a]"
                        />
                        <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-800 dark:text-gray-200">
                                {selectedPost.user?.firstName} {selectedPost.user?.lastName}
                            </span>
                            {selectedPost.user?.role && selectedPost.user.role !== 'user' && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] uppercase font-bold bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border border-yellow-500/30">
                                    {selectedPost.user.role}
                                </span>
                            )}
                            <span>•</span>
                            <span>{timeAgo(selectedPost.createdAt)}</span>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="prose prose-sm dark:prose-invert max-w-none text-gray-800 dark:text-gray-200 leading-relaxed font-sans pt-1">
                        <ReactMarkdown
                            components={{
                                pre: ({ children }) => (
                                    <pre className="bg-[#121212] text-emerald-400 p-4 rounded-lg overflow-x-auto text-xs my-3 border border-[#2c2c2c]">
                                        {children}
                                    </pre>
                                ),
                                code: ({ inline, children }) =>
                                    inline ? (
                                        <code className="bg-gray-100 dark:bg-[#2d2d2d] text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded text-xs font-mono">
                                            {children}
                                        </code>
                                    ) : (
                                        <code>{children}</code>
                                    ),
                            }}
                        >
                            {selectedPost.content}
                        </ReactMarkdown>
                    </div>

                    {/* Tags */}
                    {selectedPost.tags && selectedPost.tags.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-2">
                            <Tag size={12} className="text-gray-400 mr-1" />
                            {selectedPost.tags.map((tag, idx) => (
                                <span
                                    key={idx}
                                    className="px-2 py-0.5 rounded text-xs bg-gray-100 dark:bg-[#282828] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#333]"
                                >
                                    {tag}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Voting Action Bar */}
                    <div className="flex items-center gap-3 pt-4 border-t border-gray-100 dark:border-[#2a2a2a]">
                        <div className="flex items-center bg-gray-100 dark:bg-[#282828] rounded-lg p-0.5 border border-gray-200 dark:border-[#333]">
                            <button
                                type="button"
                                onClick={(e) => handleUpvote(selectedPost._id, e)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                                    upvoted
                                        ? 'bg-emerald-500 text-white shadow-sm'
                                        : 'text-gray-600 dark:text-gray-300 hover:text-emerald-500'
                                }`}
                                title="Upvote"
                            >
                                <ThumbsUp size={14} className={upvoted ? 'fill-white' : ''} />
                                <span>{selectedPost.upvotes?.length || 0}</span>
                            </button>

                            <div className="w-[1px] h-4 bg-gray-300 dark:bg-[#3a3a3a]" />

                            <button
                                type="button"
                                onClick={(e) => handleDownvote(selectedPost._id, e)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                                    downvoted
                                        ? 'bg-rose-500 text-white shadow-sm'
                                        : 'text-gray-600 dark:text-gray-300 hover:text-rose-500'
                                }`}
                                title="Downvote"
                            >
                                <ThumbsDown size={14} className={downvoted ? 'fill-white' : ''} />
                                <span>{selectedPost.downvotes?.length || 0}</span>
                            </button>
                        </div>

                        <span className="text-xs text-gray-500 dark:text-gray-400">
                            Net score:{' '}
                            <strong className={netVotes > 0 ? 'text-emerald-500' : netVotes < 0 ? 'text-rose-500' : ''}>
                                {netVotes > 0 ? `+${netVotes}` : netVotes}
                            </strong>
                        </span>
                    </div>
                </div>

                {/* Replies Section */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <MessageSquare size={16} className="text-yellow-500" />
                            Replies ({selectedPost.replies?.length || 0})
                        </h3>
                    </div>

                    {/* Reply List */}
                    <div className="space-y-3">
                        {selectedPost.replies && selectedPost.replies.length > 0 ? (
                            selectedPost.replies.map((reply) => {
                                const canDeleteReply =
                                    user &&
                                    (reply.user?._id === user._id ||
                                        user.role === 'admin' ||
                                        user.role === 'superadmin');

                                return (
                                    <div
                                        key={reply._id}
                                        className="bg-white dark:bg-[#202020] rounded-lg border border-gray-200 dark:border-[#2c2c2c] p-4 text-xs space-y-2 shadow-xs transition-colors hover:border-gray-300 dark:hover:border-[#383838]"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <img
                                                    src={
                                                        reply.user?.profileImage ||
                                                        'https://res.cloudinary.com/diq2vbfgs/image/upload/v1772708785/defaultProfile_eo9p4m.png'
                                                    }
                                                    alt={reply.user?.firstName || 'User'}
                                                    className="w-5 h-5 rounded-full object-cover"
                                                />
                                                <span className="font-semibold text-gray-800 dark:text-gray-200">
                                                    {reply.user?.firstName} {reply.user?.lastName}
                                                </span>
                                                {reply.isVerified && (
                                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                                                        Admin
                                                    </span>
                                                )}
                                                <span className="text-gray-400">•</span>
                                                <span className="text-gray-400">{timeAgo(reply.createdAt)}</span>
                                            </div>

                                            {canDeleteReply && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteReply(reply._id)}
                                                    className="text-gray-400 hover:text-rose-500 transition-colors p-1"
                                                    title="Delete Reply"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            )}
                                        </div>

                                        <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap pl-7 leading-relaxed text-sm">
                                            {reply.text}
                                        </p>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="text-center py-8 bg-gray-50 dark:bg-[#202020] rounded-lg border border-dashed border-gray-300 dark:border-[#2f2f2f] text-gray-500 text-xs">
                                No replies yet. Be the first to share your thoughts!
                            </div>
                        )}
                    </div>

                    {/* Add Reply Form */}
                    {user ? (
                        <form
                            onSubmit={handleAddReply}
                            className="bg-white dark:bg-[#202020] rounded-xl border border-gray-200 dark:border-[#2f2f2f] p-4 space-y-3 shadow-xs"
                        >
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                                Add a Reply
                            </label>
                            <textarea
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                rows={3}
                                placeholder="Type your reply here..."
                                className="w-full text-xs px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-[#262626] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
                                required
                            />
                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={replySubmitting}
                                    className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black transition-all disabled:opacity-50 shadow-sm"
                                >
                                    {replySubmitting ? (
                                        <Loader2 size={14} className="animate-spin" />
                                    ) : (
                                        <Send size={13} />
                                    )}
                                    Submit Reply
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="text-center p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-xs text-yellow-700 dark:text-yellow-400">
                            Please log in to participate in the discussion and post replies.
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // ==========================================
    // RENDER: LIST VIEW
    // ==========================================
    return (
        <div className="space-y-4">
            {/* Header with Search and New Post button */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <form onSubmit={handleSearch} className="relative flex-1">
                    <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    />
                    <input
                        type="text"
                        value={searchKeyword}
                        onChange={(e) => setSearchKeyword(e.target.value)}
                        placeholder="Search discussions by title, tag, or content..."
                        className="w-full pl-9 pr-16 py-2 rounded-lg text-xs bg-white dark:bg-[#202020] border border-gray-200 dark:border-[#2f2f2f] text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
                    />
                    {searchKeyword && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchKeyword('');
                                setDiscussions([]);
                                setTimeout(fetchDiscussions, 0);
                            }}
                            className="absolute right-12 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs"
                        >
                            <X size={13} />
                        </button>
                    )}
                    <button
                        type="submit"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 text-[11px] font-semibold rounded bg-yellow-500 hover:bg-yellow-400 text-black transition-colors"
                    >
                        Search
                    </button>
                </form>

                <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black transition-all shadow-sm shrink-0"
                >
                    <Plus size={15} />
                    New Post
                </button>
            </div>

            {/* Filter Bar: Categories Dropdown & Sorting (No horizontal scrollbar) */}
            <div className="flex items-center justify-between gap-3 pt-1">
                {/* Category Dropdown Button */}
                <div className="relative" ref={categoryDropdownRef}>
                    <button
                        type="button"
                        onClick={() => setCategoryOpen(!categoryOpen)}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all shadow-xs ${
                            selectedCategory !== 'All'
                                ? 'bg-yellow-500/10 border-yellow-500/40 text-yellow-600 dark:text-yellow-400'
                                : 'bg-white dark:bg-[#202020] border-gray-200 dark:border-[#2f2f2f] text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-600'
                        }`}
                    >
                        <Filter size={13} className="text-gray-400" />
                        <span>Category:</span>
                        <span className="font-semibold">{selectedCategory}</span>
                        <ChevronDown
                            size={14}
                            className={`text-gray-400 transition-transform duration-200 ${
                                categoryOpen ? 'rotate-180' : ''
                            }`}
                        />
                    </button>

                    {/* Dropdown Menu */}
                    {categoryOpen && (
                        <div className="absolute left-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-[#222222] border border-gray-200 dark:border-[#333] shadow-xl py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100">
                            {CATEGORIES.map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => {
                                        setSelectedCategory(cat);
                                        setCategoryOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition-colors ${
                                        selectedCategory === cat
                                            ? 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 font-semibold'
                                            : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2c2c2c]'
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        {cat !== 'All' && (
                                            <span
                                                className={`w-2 h-2 rounded-full ${
                                                    cat === 'Solution'
                                                        ? 'bg-emerald-500'
                                                        : cat === 'Approach'
                                                        ? 'bg-indigo-500'
                                                        : cat === 'Question'
                                                        ? 'bg-amber-500'
                                                        : cat === 'Bug/Issue'
                                                        ? 'bg-rose-500'
                                                        : cat === 'Discussion'
                                                        ? 'bg-purple-500'
                                                        : 'bg-gray-400'
                                                }`}
                                            />
                                        )}
                                        <span>{cat}</span>
                                    </div>
                                    {selectedCategory === cat && (
                                        <Check size={14} className="text-yellow-500" />
                                    )}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Sort selector */}
                <div className="flex items-center gap-1.5 text-xs text-gray-500 shrink-0">
                    <span>Sort by:</span>
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#202020] border border-gray-200 dark:border-[#2f2f2f] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-yellow-500 cursor-pointer"
                    >
                        <option value="recent">Newest</option>
                        <option value="upvotes">Most Upvoted</option>
                        <option value="replies">Most Discussed</option>
                        <option value="unresolved">Unresolved</option>
                        <option value="oldest">Oldest</option>
                    </select>
                </div>
            </div>

            {/* Active category pill indicator if filtered */}
            {selectedCategory !== 'All' && (
                <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-gray-400">Filtering by:</span>
                    <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            CATEGORY_COLORS[selectedCategory] || CATEGORY_COLORS.Other
                        }`}
                    >
                        {selectedCategory}
                        <button
                            type="button"
                            onClick={() => setSelectedCategory('All')}
                            className="hover:opacity-75 p-0.5"
                            title="Clear category filter"
                        >
                            <X size={11} />
                        </button>
                    </span>
                </div>
            )}

            {/* Discussion List */}
            {loading ? (
                <div className="flex flex-col items-center justify-center py-16 space-y-3">
                    <Loader2 size={28} className="animate-spin text-yellow-500" />
                    <p className="text-xs text-gray-500">Loading discussions...</p>
                </div>
            ) : discussions.length === 0 ? (
                <div className="text-center py-16 px-4 bg-white dark:bg-[#202020] rounded-xl border border-gray-200 dark:border-[#2f2f2f] space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-full bg-yellow-500/10 flex items-center justify-center text-yellow-500">
                        <MessageSquare size={24} />
                    </div>
                    <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">
                        {selectedCategory !== 'All' || searchKeyword
                            ? 'No matching discussions found'
                            : 'No discussions yet'}
                    </h3>
                    <p className="text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">
                        {selectedCategory !== 'All' || searchKeyword
                            ? 'Try selecting another category or clearing your search filter.'
                            : 'Be the first to start a conversation, share your optimal solution, or ask a question about this problem!'}
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                        {(selectedCategory !== 'All' || searchKeyword) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedCategory('All');
                                    setSearchKeyword('');
                                }}
                                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 dark:bg-[#2c2c2c] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#383838] transition-colors"
                            >
                                Clear Filters
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleOpenCreate}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black transition-all shadow-sm"
                        >
                            <Plus size={14} /> Start Discussion
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    {discussions.map((post) => {
                        const upvoted = hasUpvoted(post);
                        const downvoted = hasDownvoted(post);
                        const netVotes = (post.upvotes?.length || 0) - (post.downvotes?.length || 0);

                        return (
                            <div
                                key={post._id}
                                onClick={() => loadPostDetail(post._id)}
                                className="group relative bg-white dark:bg-[#202020] rounded-xl border border-gray-200 dark:border-[#2f2f2f] p-4 transition-all hover:border-yellow-500/50 hover:shadow-sm cursor-pointer"
                            >
                                <div className="flex items-start gap-3.5">
                                    {/* Left: Vote buttons stack */}
                                    <div
                                        className="flex flex-col items-center bg-gray-50 dark:bg-[#1a1a1a] rounded-lg p-1 border border-gray-200 dark:border-[#2f2f2f] shrink-0"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <button
                                            type="button"
                                            onClick={(e) => handleUpvote(post._id, e)}
                                            className={`p-1.5 rounded transition-colors ${
                                                upvoted
                                                    ? 'text-emerald-500 bg-emerald-500/10'
                                                    : 'text-gray-400 hover:text-emerald-500'
                                            }`}
                                            title="Upvote"
                                        >
                                            <ThumbsUp size={13} className={upvoted ? 'fill-emerald-500' : ''} />
                                        </button>
                                        <span
                                            className={`text-[11px] font-bold py-0.5 ${
                                                netVotes > 0
                                                    ? 'text-emerald-500'
                                                    : netVotes < 0
                                                    ? 'text-rose-500'
                                                    : 'text-gray-500'
                                            }`}
                                        >
                                            {netVotes}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => handleDownvote(post._id, e)}
                                            className={`p-1.5 rounded transition-colors ${
                                                downvoted
                                                    ? 'text-rose-500 bg-rose-500/10'
                                                    : 'text-gray-400 hover:text-rose-500'
                                            }`}
                                            title="Downvote"
                                        >
                                            <ThumbsDown size={13} className={downvoted ? 'fill-rose-500' : ''} />
                                        </button>
                                    </div>

                                    {/* Right: Content preview */}
                                    <div className="flex-1 min-w-0 space-y-1.5">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span
                                                className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                                    CATEGORY_COLORS[post.category] || CATEGORY_COLORS.Other
                                                }`}
                                            >
                                                {post.category}
                                            </span>
                                            {post.isResolved && (
                                                <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                                    <CheckCircle2 size={11} /> Resolved
                                                </span>
                                            )}
                                        </div>

                                        <h3 className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-yellow-600 dark:group-hover:text-yellow-400 transition-colors line-clamp-1">
                                            {post.title}
                                        </h3>

                                        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 leading-relaxed">
                                            {post.content.replace(/```[\s\S]*?```/g, '[Code Block]')}
                                        </p>

                                        {/* Footer meta */}
                                        <div className="flex items-center justify-between pt-1 text-[11px] text-gray-500 dark:text-gray-400">
                                            <div className="flex items-center gap-2">
                                                <img
                                                    src={
                                                        post.user?.profileImage ||
                                                        'https://res.cloudinary.com/diq2vbfgs/image/upload/v1772708785/defaultProfile_eo9p4m.png'
                                                    }
                                                    alt={post.user?.firstName || 'User'}
                                                    className="w-4 h-4 rounded-full object-cover"
                                                />
                                                <span className="font-medium text-gray-700 dark:text-gray-300">
                                                    {post.user?.firstName} {post.user?.lastName}
                                                </span>
                                                <span>•</span>
                                                <span>{timeAgo(post.createdAt)}</span>
                                            </div>

                                            <div className="flex items-center gap-3">
                                                <span className="flex items-center gap-1">
                                                    <MessageSquare size={13} />
                                                    {post.replies?.length || 0}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default DiscussTab;
