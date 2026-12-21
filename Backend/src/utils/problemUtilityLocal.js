const axios = require('axios');

const JUDGE0_URL = 'http://localhost:2358';

const getLanguageById = (lang) => {

    const language = {
        "c++": 54,
        "java": 62,
        "javascript": 63,
        "python": 71
    };

    return language[String(lang).toLowerCase()];
}

const submitBatch = async (submissions) => {

    const options = {
        method: 'POST',
        url: `${JUDGE0_URL}/submissions/batch`,
        params: {
            base64_encoded: 'false'
        },
        headers: {
            'Content-Type': 'application/json'
        },
        data: {
            submissions
        }
    };

    try {
        const response = await axios.request(options);
        return response.data;
    } catch (error) {
        console.error("Error in submitBatch: " + error.message);
        throw error;
    }
}

const waiting = (timer) => new Promise((resolve) => setTimeout(resolve, timer));

const submitToken = async (resultToken) => {

    const options = {
        method: 'GET',
        url: `${JUDGE0_URL}/submissions/batch`,
        params: {
            tokens: resultToken.join(','),
            base64_encoded: 'false',
            fields: '*'
        }
    };

    while (true) {

        let result;
        try {
            const response = await axios.request(options);
            result = response.data;
        } catch (error) {
            console.error("Error in submitToken: " + error.message);
            throw error;
        }

        const IsResultObtained = result.submissions.every((r) => r.status_id > 2);

        if (IsResultObtained)
            return result.submissions;

        await waiting(1000);
    }
}

module.exports = { getLanguageById, submitBatch, submitToken };