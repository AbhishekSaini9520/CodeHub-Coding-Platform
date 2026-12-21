const { getLanguageById, submitBatch, submitToken } = require("../utils/problemUtility")
const Problem = require("../models/problem")
const User = require("../models/user")
const Submission = require("../models/submission")
const mongoose = require("mongoose");
const { isDeepStrictEqual } = require("node:util");


const createProblem = async (req, res) => {
    try {
        const {
            title,
            description,
            difficulty,
            tags,
            explainTestCase,
            visibleTestCases,
            hiddenTestCases,
            startCode,
            referenceSolution
        } = req.body;

        // =========================
        // 1️⃣ Basic Validation
        // =========================
        if (!title || !description || !difficulty || !tags) {
            return res.status(400).json({ message: "Missing required fields" });
        }
        if (!Array.isArray(visibleTestCases) || visibleTestCases.length === 0) {
            return res.status(400).json({ message: "Visible test cases required" });
        }

        if (!Array.isArray(hiddenTestCases) || hiddenTestCases.length === 0) {
            return res.status(400).json({ message: "Hidden test cases required" });
        }

        if (!Array.isArray(referenceSolution) || referenceSolution.length === 0) {
            return res.status(400).json({ message: "Reference solution required" });
        }

        if (!Array.isArray(explainTestCase) || explainTestCase.length === 0) {
            return res.status(400).json({ message: "Explain Test Case Required" })
        }

        // =========================
        // 2️⃣ Run Judge Validation
        // =========================
        const hiddenCasesToValidate = hiddenTestCases.filter(
            (testcase) => !testcase.generatedByGenerator
        );
        const allTestCases = [...visibleTestCases, ...hiddenCasesToValidate];
        for (const solution of referenceSolution) {
            const { language, completeSolution } = solution;

            if (!language || !completeSolution) {
                return res.status(400).json({
                    message: "Invalid reference solution format"
                });
            }

            const languageId = getLanguageById(language);

            if (!languageId) {
                return res.status(400).json({
                    message: `Unsupported language: ${language}`
                });
            }

            const submissions = allTestCases.map((testcase) => ({
                source_code: completeSolution,
                language_id: languageId,
                stdin: testcase.input,
                expected_output: testcase.output
            }));
            // Call Judge0 batch
            const submitResult = await submitBatch(submissions);

            // 🚨 CRITICAL SAFETY CHECK
            if (!submitResult || !Array.isArray(submitResult)) {
                return res.status(502).json({
                    message: "Judge API failed or rate limited",
                    error: submitResult
                });
            }
            const resultToken = submitResult.map((value) => value.token);

            const testResult = await submitToken(resultToken);

            if (!testResult || !Array.isArray(testResult)) {
                return res.status(502).json({
                    message: "Failed to fetch Judge results"
                });
            }
            for (const [testIndex, test] of testResult.entries()) {
                if (test.status_id !== 3) {
                    const isVisibleTestCase = testIndex < visibleTestCases.length;
                    const caseType = isVisibleTestCase ? "visible" : "hidden";
                    const caseNumber = isVisibleTestCase
                        ? testIndex + 1
                        : testIndex - visibleTestCases.length + 1;
                    console.error("Reference solution failed a test case", {
                        language,
                        caseType,
                        caseNumber,
                        status: test.status?.description || "Unknown",
                        statusId: test.status_id,
                        input: typeof allTestCases[testIndex]?.input === "string"
                            ? allTestCases[testIndex].input.slice(0, 1000)
                            : undefined,
                        expectedOutput: typeof allTestCases[testIndex]?.output === "string"
                            ? allTestCases[testIndex].output.slice(0, 1000)
                            : undefined,
                        actualOutput: typeof test.stdout === "string" ? test.stdout.slice(0, 1000) : undefined,
                        stderr: typeof test.stderr === "string" ? test.stderr.slice(0, 2000) : undefined,
                        compileOutput: typeof test.compile_output === "string"
                            ? test.compile_output.slice(0, 2000)
                            : undefined
                    });
                    return res.status(400).json({
                        message: `Reference solution (${language}) failed ${caseType} test case ${caseNumber}`,
                        language,
                        caseType,
                        caseNumber,
                        failedTest: test,
                        failedTestIndex: testIndex + 1
                    });
                }
            }
        }
        // =========================
        // 3️⃣ Save to Database
        // =========================

        const newProblem = await Problem.create({
            title,
            description,
            difficulty,
            tags,
            explainTestCase,
            visibleTestCases,
            hiddenTestCases: hiddenTestCases.map(({ generatedByGenerator, ...testcase }) => testcase),
            startCode,
            referenceSolution,
            problemCreator: req.result._id
        });

        return res.status(201).json({
            message: "Problem created successfully",
            problemId: newProblem._id
        });

    } catch (error) {
        console.error("🔥 CREATE PROBLEM ERROR:", error);

        return res.status(500).json({
            message: "Internal Server Error",
            error: error.message
        });
    }
};

const updateProblem = async (req, res) => {
    const { id } = req.params;
    try {
        const {
            title,
            description,
            difficulty,
            tags,
            explainTestCase,
            visibleTestCases,
            hiddenTestCases,
            startCode,
            referenceSolution,
            problemCreator
        } = req.body;

        const parsedTags = Array.isArray(tags) ? tags.join(",") : tags;
        if (!id) {
            return res.status(400).send("Missing ID Field");
        }

        const problem = await Problem.findById(id);
        if (!problem) {
            return res.status(404).send("Problem not found");
        }

        const removeSubdocumentIds = (items) =>
            items.map(({ _id, ...item }) => item);
        const cleanVisible = Array.isArray(visibleTestCases)
            ? removeSubdocumentIds(visibleTestCases)
            : problem.visibleTestCases;
        const cleanHidden = Array.isArray(hiddenTestCases)
            ? removeSubdocumentIds(hiddenTestCases)
            : problem.hiddenTestCases;
        const cleanStartCode = Array.isArray(startCode)
            ? removeSubdocumentIds(startCode)
            : problem.startCode;
        const cleanReference = Array.isArray(referenceSolution)
            ? removeSubdocumentIds(referenceSolution)
            : problem.referenceSolution;
        const cleanExample = Array.isArray(explainTestCase)
            ? removeSubdocumentIds(explainTestCase)
            : problem.explainTestCase;

        const testcaseShape = (testcases) =>
            testcases.map(({ input, output }) => ({ input, output }));
        const hiddenCasesChanged = !isDeepStrictEqual(
            testcaseShape(problem.hiddenTestCases),
            testcaseShape(cleanHidden)
        );
        const currentCppSolution = problem.referenceSolution.find(
            (solution) => solution.language?.toLowerCase() === "c++"
        );
        const updatedCppSolution = cleanReference.find(
            (solution) => solution.language?.toLowerCase() === "c++"
        );
        const cppSolutionChanged =
            currentCppSolution?.completeSolution !== updatedCppSolution?.completeSolution;

        if ((hiddenCasesChanged || cppSolutionChanged) && cleanHidden.length > 0) {
            if (!updatedCppSolution?.completeSolution) {
                return res.status(400).json({ message: "C++ reference solution is required" });
            }

            const languageId = getLanguageById("c++");
            const submissions = cleanHidden.map((testcase) => ({
                source_code: updatedCppSolution.completeSolution,
                language_id: languageId,
                stdin: testcase.input,
                expected_output: testcase.output
            }));
            const submitResult = await submitBatch(submissions);
            if (!Array.isArray(submitResult)) {
                return res.status(502).json({ message: "Judge0 submission failed" });
            }

            const testResults = await submitToken(submitResult.map((value) => value.token));
            if (!Array.isArray(testResults)) {
                return res.status(502).json({ message: "Failed to fetch Judge0 results" });
            }

            const failedTestIndex = testResults.findIndex((test) => test.status_id !== 3);
            if (failedTestIndex !== -1) {
                const failedTest = testResults[failedTestIndex];
                console.error("C++ reference solution failed a test case while updating a problem", {
                    language: updatedCppSolution.language,
                    caseType: "hidden",
                    caseNumber: failedTestIndex + 1,
                    status: failedTest.status?.description || "Unknown",
                    statusId: failedTest.status_id,
                    input: typeof cleanHidden[failedTestIndex]?.input === "string"
                        ? cleanHidden[failedTestIndex].input.slice(0, 1000)
                        : undefined,
                    expectedOutput: typeof cleanHidden[failedTestIndex]?.output === "string"
                        ? cleanHidden[failedTestIndex].output.slice(0, 1000)
                        : undefined,
                    actualOutput: typeof failedTest.stdout === "string"
                        ? failedTest.stdout.slice(0, 1000)
                        : undefined,
                    stderr: typeof failedTest.stderr === "string"
                        ? failedTest.stderr.slice(0, 2000)
                        : undefined,
                    compileOutput: typeof failedTest.compile_output === "string"
                        ? failedTest.compile_output.slice(0, 2000)
                        : undefined
                });
                return res.status(400).json({
                    message: `Reference solution (${updatedCppSolution.language}) failed hidden test case ${failedTestIndex + 1}`,
                    language: updatedCppSolution.language,
                    caseType: "hidden",
                    caseNumber: failedTestIndex + 1,
                    judgeResult: failedTest,
                    failedTestIndex: failedTestIndex + 1
                });
            }
        }

        const updatedProblem = await Problem.findByIdAndUpdate(
            id,
            {
                title: title ?? problem.title,
                description: description ?? problem.description,
                difficulty: difficulty ?? problem.difficulty,
                tags: parsedTags ?? problem.tags,
                explainTestCase: cleanExample,
                visibleTestCases: cleanVisible,
                hiddenTestCases: cleanHidden,
                startCode: cleanStartCode,
                referenceSolution: cleanReference,
                problemCreator: problemCreator || problem.problemCreator
            },
            { new: true, runValidators: true }
        );
        if (!updatedProblem) {
            return res.status(404).send("Problem not found");
        }

        if (problem.difficulty !== updatedProblem.difficulty) {
            const oldPoints =
                problem.difficulty === "easy" ? 3 : problem.difficulty === "medium" ? 5 : 7;
            const newPoints =
                updatedProblem.difficulty === "easy"
                    ? 3
                    : updatedProblem.difficulty === "medium"
                        ? 5
                        : 7;
            const diff = newPoints - oldPoints;

            if (diff !== 0) {
                await User.updateMany(
                    { problemSolved: problem._id },
                    { $inc: { score: diff } }
                );
            }
        }

        return res.status(200).json(updatedProblem);
    } catch (err) {
        console.error("Failed to update problem:", err);
        return res.status(500).json({
            message: "Failed to update problem",
            error: err.message
        });
    }
};

const deleteProblem = async (req, res) => {
    const { id } = req.params;

    try {

        if (!id)
            return res.status(400).send("ID is Missing");

        // const problem = await Problem.findById(id);


        const deletedProblem = await Problem.findByIdAndDelete(id);

        const points = deletedProblem.difficulty === "easy" ? 3 : problem.difficulty === "medium" ? 5 : 7;

        if (!deletedProblem)
            return res.status(404).send("Problem Not Found");

        const submissions = await Submission.find({ problemId: id });

        const userIds = [...new Set(submissions.map(sub => sub.userId.toString()))];

        await Submission.deleteMany({ problemId: id });



        await User.updateMany(
            { _id: { $in: userIds } },
            {
                $pull: { problemSolved: id },
                $inc: {
                    solvedCount: -1,
                    score: -points
                }
            }
        );

        res.status(200).send("Problem and related data deleted successfully");

    } catch (error) {
        res.status(500).send("Error: " + error.message);
    }
};

const upload = async (req, res) => {
    const { id } = req.params;

    try {
        const { ytlink } = req.body;

        const updatedProblem = await Problem.findByIdAndUpdate(
            id,
            { ytlink: ytlink },
            { new: true }   // updated document return karega
        );

        if (!updatedProblem) {
            return res.status(404).send("Problem not found");
        }

        return res.send("Ytlink Updated");

    } catch (err) {
        console.error("Failed to upload problem video:", err);
        return res.status(500).send("Internal Server Error: " + err.message);
    }
};

const getProblemById = async (req, res) => {
    const { id } = req.params;
    try {

        if (!id)
            res.send("ID is Missing");

        const getProblem = await Problem.findById(id).select('title description difficulty tags visibleTestCases startCode referenceSolution ytlink explainTestCase');
        // for not selection then do this .select('~hiddenTestCases');

        if (!getProblem)
            res.status(404).send("Problem is Missing");

        res.status(200).send(getProblem);
    }
    catch (error) {
        res.status(404).send("Error " + error);
    }
};

const getAllProblem = async (req, res) => {
    try {

        const getProblem = await Problem.find({}).select('_id title difficulty tags');

        if (getProblem.length == 0) {
            return res.status(200).send([]);
        }

        res.status(200).send(getProblem);
    }
    catch (error) {
        res.status(404).send("Error " + error);
    }
};

const solvedAllProblemByUser = async (req, res) => {
    try {

        const userId = new mongoose.Types.ObjectId(req.result._id);

        const solvedProblems = await Submission.aggregate([
            {
                $match: {
                    userId: userId,
                    status: "accepted"   // ✅ correct field
                }
            },
            {
                $sort: { createdAt: 1 }
            },
            {
                $group: {
                    _id: "$problemId",
                    solvedAt: { $first: "$createdAt" }
                }
            },
            {
                $lookup: {
                    from: "problems",   // collection name
                    localField: "_id",
                    foreignField: "_id",
                    as: "problem"
                }
            },
            {
                $unwind: "$problem"
            },
            {
                $project: {
                    _id: "$problem._id",
                    title: "$problem.title",
                    difficulty: "$problem.difficulty",
                    tags: "$problem.tags",
                    solvedAt: 1
                }
            },
            {
                $sort: { solvedAt: -1 }
            }
        ]);

        res.status(200).json(solvedProblems);

    } catch (err) {
        res.status(500).send("Server Error " + err.message);
    }
};

const submittedProblem = async (req, res) => {

    try {

        const userId = req.result._id;
        const problemId = req.params.pid;

        const ans = await Submission.find({ userId, problemId });

        return res.status(200).json(ans);

        // if (ans.length == 0)
        //     res.status(200).send("No Submission is persent");

        // res.status(200).send(ans);

    }
    catch (err) {
        res.status(500).send("Internal Server Error");
    }
};

module.exports = { createProblem,updateProblem,deleteProblem, upload, getProblemById, getAllProblem, solvedAllProblemByUser, submittedProblem };
