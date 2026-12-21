import { BASE_URL } from "./axiosInstance";

export const runCode = async (problemId, code, language) => {
    try {
        const token = localStorage.getItem("token");

        const response = await fetch(
            `${BASE_URL}/submission/run/${problemId}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    language,
                    code,
                }),

            }
        );

        if (!response.ok) {
            const errorData = await response.json();
            throw errorData || "Failed to run code";
        }

        const data = await response.json();


        return data;

    } catch (error) {
        console.error("RUN CODE ERROR:", error);
        throw error;
    }
};

export const submitCode = async (problemId, code, language) => {
    try {


        const response = await fetch(
            `${BASE_URL}/submission/submit/${problemId}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    language,
                    code,
                }),
                credentials: "include",
            }
        );

        if (!response.ok) {
            const errorData = await response.json();
            throw errorData || "Failed to submit code";
        }

        const data = await response.json();

        return data;

    } catch (error) {
        console.error("SUBMIT CODE ERROR:", error);
        throw error;
    }
};

export const getSubmissions = async (problemId) => {
    try {
        const response = await fetch(
            `${BASE_URL}/problem/submittedProblem/${problemId}`,
            {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include",
            }
        );

        if (!response.ok) {
            const errorData = await response.json();
            throw errorData || "Failed to fetch submissions";
        }

        const data = await response.json();
        // console.log("data ", data);
        return data;
    } catch (error) {
        console.error("GET SUBMISSIONS ERROR:", error);
        throw error;
    }
};
