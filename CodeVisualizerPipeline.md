# Code Visualizer Pipeline Report

## 1. Purpose

The Code Visualizer (LogicLens) demonstrates how a supported program changes
variables and executes statements for one selected visible test case. It is a
client-side educational simulator; it does not submit code to the backend or
Judge0.

## 2. Component flow

```mermaid
flowchart TD
    A[ProblemDetail opens CodeVisualizer] --> B[Select language and visible test case]
    B --> C[Click Simulate]
    C --> D[Map selected language to simulator language]
    D --> E[Transpile Python, C++, or Java to JavaScript]
    E --> F[Parse JavaScript with Babel and inject trace hooks]
    F --> G[Create simulator Web Worker]
    G --> H[Send instrumented source and selected stdin]
    H --> I[Worker evaluates code and records execution frames]
    I --> J[Worker posts frames to React UI]
    J --> K[Monaco highlights source line]
    J --> L[Memory, events, and console panels show current frame]
    K --> M[Step, play, pause, reset, or scrub frames]
    L --> M
```

## 3. End-to-end execution

1. `ProblemDetail` passes the editor's code, selected language, visible test
   cases, and close callback to `CodeVisualizer`.
2. The visualizer maps the selected language to Monaco and simulator keys. It
   selects the chosen visible test case and uses its `input` as simulator stdin.
3. When **Simulate** is clicked, `instrumentCode` prepares JavaScript:
   - JavaScript is parsed directly.
   - Python, C++, and Java are first converted by their language-specific
     educational transpilers.
   - Babel parses the resulting JavaScript and injects hooks for variable
     declarations and assignments, function entry/return, loop iterations, and
     `console.log`.
4. The component starts `simulator.worker.js` and sends it the instrumented
   source and selected input. Computation happens in the worker, keeping the
   main UI thread available.
5. The worker resets its state, tokenizes stdin on whitespace, and evaluates the
   instrumented JavaScript. `__readInput` consumes tokens and converts numeric
   tokens to numbers.
6. Trace hooks create snapshots. A frame contains:
   - `memory`: captured variable values
   - `stack`: function-call frames
   - `line`: source line associated with the trace event
   - `event`: optional function-call, return, or execution-halted message
   - `logs`: console output recorded up to that frame
7. Once execution ends, the worker posts the full frame list. React stores it,
   resets playback to frame zero, and renders the visualized state.
8. The UI applies a Monaco line decoration for the current frame and shows
   variables, the selected testcase input/expected output, events, and console
   logs. Playback controls move through the already-recorded frames; they do
   not re-run the program.

## 4. UI controls and theme

- **Simulate** starts a fresh worker run and is disabled while tracing.
- **Step backward / forward**, **Play / Pause**, **Reset**, and the frame slider
  navigate the recorded execution.
- The speed slider changes the delay between automatic playback steps.
- The testcase selector clears the old trace so the next simulation uses the
  selected visible testcase.
- The theme toggle uses the shared application theme. Monaco switches between
  `vs-dark` and `vs`, and the visualizer styles follow the same theme.
- **Close** dismisses the visualizer overlay.

## 5. Error and resource handling

- Instrumentation/parser errors are caught by the component and shown in the
  visualizer.
- Runtime errors inside the worker are converted to an `Execution Halted` frame
  with an error log, then returned through the normal `finished` message.
- A catastrophic worker error is handled by `worker.onerror`; the component
  reports the error and terminates that worker.
- Instrumentation injects a 4,000-iteration loop guard. The worker also limits
  traces to 3,500 frames.
- Changing testcase selection clears frames and stops playback.

## 6. Scope and limitations

- The simulator uses source-to-source transpilers and JavaScript `eval` in a
  Web Worker; it is not a native C++, Java, or Python runtime. Transpilation is
  intended for common educational examples and only supports constructs handled
  by each transpiler.
- The worker receives only the selected visible testcase input. It does not call
  the backend, execute hidden tests, or use Judge0.
- Variables are captured when instrumentation hooks run; this is a trace view,
  not a complete debugger or a representation of every language runtime detail.
- Worker execution and iteration/frame caps help keep the UI responsive, but
  they do not provide an operating-system-level sandbox.

## 7. Source map

| Responsibility | Source |
| --- | --- |
| Opens and supplies the visualizer | `Frontend/src/pages/problems/ProblemDetail.jsx` |
| Controls, playback, Monaco, and panels | `Frontend/src/visualizer/CodeVisualizer.jsx` |
| Babel AST instrumentation and language dispatch | `Frontend/src/visualizer/engine/instrument.js` |
| C++ to JavaScript transpilation | `Frontend/src/visualizer/engine/cppTranspiler.js` |
| Python to JavaScript transpilation | `Frontend/src/visualizer/engine/pythonTranspiler.js` |
| Java to JavaScript transpilation | `Frontend/src/visualizer/engine/javaTranspiler.js` |
| Trace hooks, input, evaluation, and frame snapshots | `Frontend/src/visualizer/simulator.worker.js` |
| Visualizer layout and theme styles | `Frontend/src/visualizer/visualizer.css` |
