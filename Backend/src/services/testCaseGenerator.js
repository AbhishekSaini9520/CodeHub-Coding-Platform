const { spawn } = require("child_process");
const path = require("path");

const GENERATOR_DIR = path.resolve(
    __dirname,
    "..",
    "..",
    "..",
    "createProblemTestCases",
    "createProblemTestCases"
);
const MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
const PROCESS_TIMEOUT_MS = 100000;

const generateTestCases = (request) => new Promise((resolve, reject) => {
    const python = process.env.PYTHON_EXECUTABLE || (process.platform === "win32" ? "python" : "python3");
    const child = spawn(python, [path.join(GENERATOR_DIR, "main.py"), "--json"], {
        cwd: GENERATOR_DIR,
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"]
    });

    const stdoutChunks = [];
    let stderr = "";
    let responseBytes = 0;
    let settled = false;

    const finish = (error, result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (error) reject(error);
        else resolve(result);
    };

    const timeout = setTimeout(() => {
        child.kill();
        const error = new Error("Test case generation exceeded its time limit");
        error.statusCode = 504;
        finish(error);
    }, PROCESS_TIMEOUT_MS);

    child.stdout.on("data", (chunk) => {
        responseBytes += chunk.length;
        if (responseBytes > MAX_RESPONSE_BYTES) {
            child.kill();
            const error = new Error("Generated testcase response exceeded the size limit");
            error.statusCode = 413;
            finish(error);
            return;
        }
        stdoutChunks.push(chunk);
    });

    child.stderr.on("data", (chunk) => {
        if (stderr.length < 4000) {
            stderr += chunk.toString("utf8").slice(0, 4000 - stderr.length);
        }
    });

    child.on("error", (cause) => {
        const error = new Error(`Could not start Python testcase generator: ${cause.message}`);
        error.statusCode = 500;
        finish(error);
    });

    child.on("close", (code) => {
        let result;
        try {
            result = JSON.parse(Buffer.concat(stdoutChunks).toString("utf8"));
        } catch {
            const error = new Error(stderr.trim() || "Python testcase generator returned invalid JSON");
            error.statusCode = 500;
            finish(error);
            return;
        }

        if (code !== 0 || result.error) {
            const error = new Error(result.error || stderr.trim() || "Test case generation failed");
            error.statusCode = 422;
            finish(error);
            return;
        }

        if (!Array.isArray(result.cases)) {
            const error = new Error("Python testcase generator returned an invalid response");
            error.statusCode = 500;
            finish(error);
            return;
        }

        finish(null, result.cases);
    });

    child.stdin.on("error", (error) => {
        if (error.code !== "EPIPE") finish(error);
    });
    child.stdin.end(JSON.stringify(request));
});

module.exports = { generateTestCases };
