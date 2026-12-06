import axiosInstance from './axiosInstance';

export const getProblemDiscussions = async (problemId, params = {}) => {
    const response = await axiosInstance.get(`/discuss/problem/${problemId}`, { params });
    return response.data;
};

export const getDiscussionById = async (id) => {
    const response = await axiosInstance.get(`/discuss/${id}`);
    return response.data;
};

export const createDiscussion = async (data) => {
    const response = await axiosInstance.post('/discuss', data);
    return response.data;
};

export const updateDiscussion = async (id, data) => {
    const response = await axiosInstance.put(`/discuss/${id}`, data);
    return response.data;
};

export const deleteDiscussion = async (id) => {
    const response = await axiosInstance.delete(`/discuss/${id}`);
    return response.data;
};

export const addDiscussionReply = async (id, text) => {
    const response = await axiosInstance.post(`/discuss/${id}/reply`, { text });
    return response.data;
};

export const deleteDiscussionReply = async (id, replyId) => {
    const response = await axiosInstance.delete(`/discuss/${id}/reply/${replyId}`);
    return response.data;
};

export const toggleUpvoteDiscussion = async (id) => {
    const response = await axiosInstance.put(`/discuss/${id}/upvote`);
    return response.data;
};

export const toggleDownvoteDiscussion = async (id) => {
    const response = await axiosInstance.put(`/discuss/${id}/downvote`);
    return response.data;
};

export const toggleResolveDiscussion = async (id) => {
    const response = await axiosInstance.put(`/discuss/${id}/resolve`);
    return response.data;
};
