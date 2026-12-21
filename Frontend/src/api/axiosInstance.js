import axios from "axios";

// export const BASE_URL = "https://btp-coding-platform.onrender.com";
export const BASE_URL = "http://localhost:4000"; // For local development


const axiosInstance = axios.create({
    baseURL: BASE_URL,
    withCredentials: true,            
    headers: {
        "Content-Type": "application/json",
    },
});

// NO interceptor needed for localStorage as we use cookies with httponly
// withCredentials: true handles sending cookies automatically

export default axiosInstance;
