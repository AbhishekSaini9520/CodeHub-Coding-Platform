# Graph Report - CodeHub-Coding-Platform  (2026-12-25)

## Corpus Check
- Corpus is ~45,693 words - fits in a single context window. You may not need a graph.

## Summary
- 445 nodes · 931 edges · 27 communities (16 shown, 11 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 39 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Frontend API & Requests
- Backend Admin & Controllers
- Backend Dependencies Config
- Database & Redis Config
- User Controllers & Leaderboard
- Problem Editor & UI Components
- Test Case Generator Tools
- Frontend Core Packages
- Authentication API
- Frontend Linting & ESLint
- Discussion API
- Frontend UI Utilities
- Problem Execution Utilities
- Tailwind & Vite Config
- Visualizer Simulation Worker
- Frontend Build Scripts
- Axios Package Reference
- Babel Traverse Reference
- PrismJS Reference
- React DOM Reference
- React Hook Form Reference
- React Markdown Reference
- React Syntax Highlighter Reference
- Vercel Configuration

## God Nodes (most connected - your core abstractions)
1. `react` - 31 edges
2. `lucide-react` - 22 edges
3. `useAuth()` - 21 edges
4. `App()` - 17 edges
5. `ProblemDetail()` - 16 edges
6. `react-router-dom` - 15 edges
7. `DiscussTab()` - 15 edges
8. `generate_test_cases()` - 13 edges
9. `User` - 11 edges
10. `mongoose` - 10 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `AuthProvider()`  [EXTRACTED]
  Frontend/src/App.jsx → Frontend/src/context/AuthContext.jsx
- `Navbar()` --calls--> `useTheme()`  [EXTRACTED]
  Frontend/src/components/Navbar.jsx → Frontend/src/context/themeContext.jsx
- `DiscussTab()` --calls--> `useAuth()`  [EXTRACTED]
  Frontend/src/pages/problems/components/DiscussTab.jsx → Frontend/src/context/AuthContext.jsx
- `ProblemDetail()` --calls--> `CodeEditorSection()`  [EXTRACTED]
  Frontend/src/pages/problems/ProblemDetail.jsx → Frontend/src/pages/problems/components/CodeEditorSection.jsx
- `ProblemDetail()` --calls--> `DiscussTab()`  [EXTRACTED]
  Frontend/src/pages/problems/ProblemDetail.jsx → Frontend/src/pages/problems/components/DiscussTab.jsx

## Import Cycles
- None detected.

## Communities (27 total, 11 thin omitted)

### Community 0 - "Frontend API & Requests"
Cohesion: 0.07
Nodes (43): axiosInstance, BASE_URL, getAllProblems(), getProblemById(), getSubmissions(), runCode(), submitCode(), App() (+35 more)

### Community 1 - "Backend Admin & Controllers"
Cohesion: 0.06
Nodes (40): mongoose, path, generateTestCases(), createProblem(), deleteProblem(), getAllProblem(), getProblemById(), { isDeepStrictEqual } (+32 more)

### Community 2 - "Backend Dependencies Config"
Cohesion: 0.06
Nodes (43): author, dependencies, axios@^1.12.2, bcrypt@^6.0.0, cloudinary@^2.9.0, cookie-parser@^1.4.7, cors@^2.8.6, dotenv@^17.3.1 (+35 more)

### Community 3 - "Database & Redis Config"
Cohesion: 0.07
Nodes (36): express@^5.1.0, main(), mongoose, { createClient }, redisClient, addReply(), createDiscussion(), deleteDiscussion() (+28 more)

### Community 4 - "User Controllers & Leaderboard"
Cohesion: 0.09
Nodes (25): getLeaderboard(), fs, updateCoverImage(), updateProfile(), uploadProfileImage(), adminRegister(), bcrypt, client (+17 more)

### Community 5 - "Problem Editor & UI Components"
Cohesion: 0.14
Nodes (17): @monaco-editor/react@^4.7.0, ThemeContext, useTheme(), CodeEditorSection(), CodeVisualizer(), LANG_DISPLAY, LANG_MAP, cleanParams() (+9 more)

### Community 6 - "Test Case Generator Tools"
Cohesion: 0.15
Nodes (6): generate_array(), generate_multiple_arrays(), generate_test_cases(), main(), _validate_integer(), MultipleArrayGenerationTests

### Community 7 - "Frontend Core Packages"
Cohesion: 0.11
Nodes (19): dependencies, @babel/parser@^7.29.11, @hookform/resolvers@^5.2.2, lucide-react@^0.563.0, react@^19.2.0, react-hot-toast@^2.6.0, @react-oauth/google@^0.13.4, react-resizable-panels@^4.6.2 (+11 more)

### Community 8 - "Authentication API"
Cohesion: 0.23
Nodes (12): getProfile(), googleAuth(), loginUser(), logoutUser(), registerUser(), updateCoverImage(), updateProfile(), uploadProfileImage() (+4 more)

### Community 9 - "Frontend Linting & ESLint"
Cohesion: 0.16
Nodes (15): devDependencies, eslint@^9.39.1, @eslint/js@^9.39.1, eslint-plugin-react-hooks@^7.0.1, eslint-plugin-react-refresh@^0.4.24, globals@^16.5.0, @types/react@^19.2.5, @types/react-dom@^19.2.3 (+7 more)

### Community 10 - "Discussion API"
Cohesion: 0.30
Nodes (14): addDiscussionReply(), createDiscussion(), deleteDiscussion(), deleteDiscussionReply(), getDiscussionById(), getProblemDiscussions(), toggleDownvoteDiscussion(), toggleResolveDiscussion() (+6 more)

### Community 11 - "Frontend UI Utilities"
Cohesion: 0.15
Nodes (12): @babel/generator@^7.29.8, react-icons@^5.6.0, recharts@^3.8.1, zod@^4.3.6, name, private, type, version (+4 more)

### Community 12 - "Problem Execution Utilities"
Cohesion: 0.33
Nodes (3): axios, submitToken(), waiting()

### Community 13 - "Tailwind & Vite Config"
Cohesion: 0.29
Nodes (6): @tailwindcss/vite@^4.1.18, vite@^7.2.4, @vitejs/plugin-react@^5.1.1, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 14 - "Visualizer Simulation Worker"
Cohesion: 0.33
Nodes (5): callStack, consoleLogs, currentMemory, executionFrames, inputTokens

### Community 15 - "Frontend Build Scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, preview

## Knowledge Gaps
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Frontend API & Requests` to `Problem Editor & UI Components`, `Frontend Core Packages`, `Authentication API`, `Discussion API`, `Frontend UI Utilities`?**
  _High betweenness centrality (0.153) - this node is a cross-community bridge._
- **Should `Frontend API & Requests` be split into smaller, more focused modules?**
  _Cohesion score 0.07310126582278481 - nodes in this community are weakly interconnected._
- **Why does `mongoose` connect `Backend Admin & Controllers` to `Backend Dependencies Config`, `Database & Redis Config`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Should `Backend Admin & Controllers` be split into smaller, more focused modules?**
  _Cohesion score 0.059907834101382486 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Frontend API & Requests` to `Problem Editor & UI Components`, `Frontend Core Packages`, `Discussion API`, `Frontend UI Utilities`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **Should `Backend Dependencies Config` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._
- **Should `Database & Redis Config` be split into smaller, more focused modules?**
  _Cohesion score 0.06868686868686869 - nodes in this community are weakly interconnected._