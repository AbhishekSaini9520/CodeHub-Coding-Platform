# CodeHub Coding Platform

CodeHub is a full-stack coding practice and competitive programming platform. It provides a browser code editor, problem statements and test cases, remote code execution, submission history, problem discussions, leaderboards, profiles, and an interactive code-execution visualizer.

## Features

- **Problem catalog:** browse coding problems and open detailed problem pages.
- **Monaco code editor:** edit C++, Java, JavaScript, or Python using problem-specific starter code.
- **Run and submit:** execute code against visible tests or submit it for full test-case evaluation through Judge0.
- **Submission tracking:** review submission status and test results for the signed-in user.
- **LogicLens visualizer:** step through supported code locally, inspect variables and console output, and control playback.
- **Discussions:** create problem-specific posts, add replies, use Markdown/code, filter and sort discussions, and upvote/downvote or resolve posts.
- **Authentication:** register/login with email and password or Google OAuth, with JWT stored in an HTTP-only cookie.
- **Profiles and dashboards:** view solved problems, activity, heatmaps, profile information, and account statistics.
- **Leaderboard:** rank users by solved/problem activity.
- **Admin tools:** create, update, or delete problems and upload problem/profile media.
- **Test-case generator:** generate array test cases and expected outputs using a Python utility and an admin-only C++ reference-solution pipeline.
- **Light/dark theme:** consistent application theme across the UI.

## Technology Stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, Vite 7, React Router 7, Tailwind CSS 4, Monaco Editor, React Hook Form, Zod, Axios, Socket.IO Client |
| Backend | Node.js, Express 5, Mongoose/MongoDB, Redis, JWT, bcrypt, Cookie Parser, Cloudinary/Multer |
| Code execution | RapidAPI Judge0 CE |
| Authentication | Google OAuth, Google Auth Library |
| Visualizer | Monaco, Babel parser/traversal/generator, Web Workers |
| Test-case utility | Python 3, C++17/`g++`, JSON |

## Application Architecture

```text
Browser (React/Vite)
  |-- REST calls via Axios
  |-- JWT cookie authentication
  |-- Monaco problem editor
  |-- Local LogicLens Web Worker
  |
  v
Express API (Backend/src)
  |-- userAuth and profile routes
  |-- problem and admin routes
  |-- submission routes
  |-- discussion routes
  |-- Redis blocklist/rate support
  |
  +--> MongoDB/Mongoose
  +--> Judge0 CE through RapidAPI
  +--> Cloudinary for uploaded media
  +--> Python/C++ test-case generator
```

The backend entry point is [Backend/src/index.js](Backend/src/index.js). It connects to MongoDB, attempts to connect to Redis, enables CORS/credentials, mounts the API routers, and starts the HTTP server.

The frontend entry point is [Frontend/src/main.jsx](Frontend/src/main.jsx). Routing and providers are assembled in [Frontend/src/App.jsx](Frontend/src/App.jsx). API wrappers live in `Frontend/src/api/`, shared state in `Frontend/src/context/`, and problem/discussion UI in `Frontend/src/pages/problems/`.

The LogicLens visualizer is isolated under [Frontend/src/visualizer/](Frontend/src/visualizer/) and does not use Judge0 or submit to the backend. It transpiles supported code, instruments execution with Babel, runs it in a Web Worker, and exposes step-by-step frames.

## Prerequisites

- Node.js 18 or newer
- npm
- MongoDB local instance or MongoDB Atlas connection
- Redis instance for Redis-backed middleware
- Judge0 RapidAPI key
- Google OAuth Web client ID
- Cloudinary account for profile/cover/problem media uploads
- Python 3 and `g++` only for the standalone test-case generator/admin test-case pipeline

## Installation

Clone the repository and install the frontend and backend dependencies separately.

```powershell
git clone <repository-url>
cd <repository-directory>

cd Backend
npm install

cd ..\Frontend
npm install
```

### Backend environment

Create `Backend/.env` using [Backend/.env.templete](Backend/.env.templete) as a guide:

```dotenv
PORT=4000
DB_CONNECT_STRING=mongodb://127.0.0.1:27017/codehub
JWT_KEY=replace-with-a-long-random-secret

REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASS=

JUDGE0_KEY=your-rapidapi-key
PYTHON_EXECUTABLE=python

CLOUD_NAME=your-cloudinary-cloud-name
CLOUD_API_KEY=your-cloudinary-api-key
CLOUD_API_SECRET=your-cloudinary-api-secret

GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

Use the exact Cloudinary variable names expected by [Backend/src/config/cloudinary.js](Backend/src/config/cloudinary.js).

### Frontend environment

Create `Frontend/.env`:

```dotenv
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
VITE_SOCKET_URL=http://localhost:4000
```

The frontend currently defaults API requests to `http://localhost:4000` in [Frontend/src/api/axiosInstance.js](Frontend/src/api/axiosInstance.js).

### Initial admin account

Register your account in the frontend first. If the database has no admin or superadmin yet, promote that account from the backend directory:

```powershell
cd Backend
npm run admin:promote -- your-email@example.com
```

The command uses `Backend/.env` and refuses to promote another account if an admin already exists. Refresh the app, or sign out and back in, to refresh the displayed profile. Otherwise, use an existing admin account.

## Running the Application

### 1. Start MongoDB and Redis

Start local services, or use hosted MongoDB and Redis values in `Backend/.env`.

### 2. Start the backend

```powershell
cd Backend
node src/index.js
```

The backend package has no `dev` or `start` script, so `node src/index.js` is the direct startup command. Redis connection failure is logged and ignored, but MongoDB failure prevents the server from listening.

### 3. Start the frontend

In a separate terminal:

```powershell
cd Frontend
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`.

### 4. Try the application

1. Register or sign in.
2. Open **Problems** and select a problem.
3. Choose a language and edit the starter code.
4. Use **Run** for visible test cases or **Submit** for authenticated full submission.
5. Open **LogicLens** to step through execution and inspect the selected visible test case.
6. Open the **Discuss**, **Editorial**, or **Submissions** tabs.
7. Open **Dashboard**, **Profile**, and **Leaderboard** for account and ranking views.

## Screenshots and Demonstration

The following screenshots show the main user and administrator workflows:

### Home Page

![CodeHub home page](docs/screenshots/home-page.png)

### Problems List

![Problems list](docs/screenshots/problems-list.png)

### Problem Description and Compiler

![Problem description and compiler](docs/screenshots/problem-detail-editor.png)

### Submission Result

![Submission result](docs/screenshots/submission-result.png)

### Code Visualizer

![LogicLens code visualizer](docs/screenshots/code-visualizer.png)

### Discussion Tab with Post

![Discussion tab with a post](docs/screenshots/discussion-post.png)

### User Profile Statistics

![User profile statistics](docs/screenshots/user-profile-statistics.png)

### Administrator Panel

![Administrator panel](docs/screenshots/administrator-panel.png)

For a short demonstration, follow the application flow above. A typical recorded demo should show registration/login, problem selection, Monaco editing, Run/Submit output, LogicLens stepping, discussions, and leaderboard/profile views.

## Test-Case Generator

Run the standalone array generator:

```powershell
cd createProblemTestCases
python main.py
```

It generates inputs and C++ outputs under `runs/`, using configuration in [createProblemTestCases/Generators/Array.py](createProblemTestCases/Generators/Array.py). Full configuration and pipeline behavior are documented in [createProblemTestCases/README.md](createProblemTestCases/README.md).

## Testing and Verification

There is currently no backend test runner or committed frontend unit-test suite. Existing verification should use:

```powershell
# Frontend production build
cd Frontend
npm run build

# Frontend lint
npm run lint

# Backend entry-point syntax check
cd ..\Backend
node --check src/index.js

# Test-case pipeline
cd ..\createProblemTestCases
python main.py
```

For manual API verification, use MongoDB, Redis, a configured Judge0 key, and an HTTP client to test `/user`, `/problem`, `/submission`, and `/discuss` routes. For end-to-end verification, test guest run code, authenticated submit code, problem CRUD, media upload, Google login, discussion CRUD/voting/replies, and visualizer playback.

## Known Limitations

- The backend package does not define test, start, or development scripts.
- Automated backend and frontend unit/integration tests are not included.
- Redis is optional at startup but Redis-backed token blocklist behavior may be incomplete or unavailable when Redis is down.
- Judge0 submissions depend on a valid RapidAPI key and network availability.
- Judge0 batch polling and submission error handling can be affected by external API latency or rate limits.
- The visualizer is an educational transpiler/Web Worker, not a native C++, Java, or Python runtime. It supports common constructs but may differ for language-specific behavior.
- The visualizer is subject to loop/frame limits and does not provide an operating-system sandbox.
- Socket.IO client code exists, but the backend index currently does not initialize a Socket.IO server.
- The frontend API base URL is local-development oriented and must be changed or configured for deployed environments.
- Google OAuth and Cloudinary require external credentials and correctly configured redirect/origin values.
- Test generation compiles and executes a C++ reference solution locally, so the admin-only endpoint must remain restricted.
- The standalone generator stores generated run/build artifacts and can include them in the worktree unless cleaned or ignored.

## Code0 Usage Experience

I was unable to use Code0 for implementation work because submitting prompts resulted in the following error. As a result, I have no Code0-assisted development activities to report:

> API Error: Connection refused — a firewall or proxy may be blocking it (ECONNREFUSED)
