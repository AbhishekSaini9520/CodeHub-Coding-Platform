const { generateTestCases: generateCases } = require("../services/testCaseGenerator");

const generateTestCases = async (req, res) => {
    try {
        const cases = await generateCases(req.body);
        return res.status(200).json({ cases });
    } catch (error) {
        console.error("Test case generation failed:", error.message);
        return res.status(error.statusCode || 500).json({
            message: error.message || "Test case generation failed"
        });
    }
};

module.exports = { generateTestCases };
