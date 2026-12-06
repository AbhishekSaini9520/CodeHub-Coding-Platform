let executionFrames = [];
let currentMemory = {};
let callStack = [];
let consoleLogs = [];
let inputTokens = [];
let inputIndex = 0;
const MAX_FRAMES = 3500;

// Intercept console.log inside the worker!
const originalLog = console.log;
console.log = (...args) => {
  const logString = args.map(a => typeof a === 'object' && a !== null ? JSON.stringify(a) : String(a)).join(' ');
  consoleLogs.push(logString);
  originalLog.apply(console, args);
};

self.__traceVariable = (name, value, line) => {
  if (name === '__loopGuard') return;
  if (executionFrames.length >= MAX_FRAMES) {
    throw new Error(`Maximum step limit (${MAX_FRAMES} steps) reached.`);
  }

  try {
    currentMemory[name] = structuredClone(value);
  } catch {
    currentMemory[name] = value;
  }

  let memorySnapshot;
  try {
    memorySnapshot = structuredClone(currentMemory);
  } catch {
    memorySnapshot = { ...currentMemory };
  }

  executionFrames.push({
    memory: memorySnapshot,
    stack: [...callStack],
    line: line,
    event: null,
    logs: [...consoleLogs]
  });
};

self.__pushStack = (funcName, args, line) => {
  if (executionFrames.length >= MAX_FRAMES) {
    throw new Error(`Maximum step limit (${MAX_FRAMES} steps) reached.`);
  }

  callStack.push({ name: funcName, args: args });
  const argsString = (args || []).map(a => {
    try {
      return JSON.stringify(a);
    } catch {
      return String(a);
    }
  }).join(', ');

  let memorySnapshot;
  try {
    memorySnapshot = structuredClone(currentMemory);
  } catch {
    memorySnapshot = { ...currentMemory };
  }

  executionFrames.push({
    memory: memorySnapshot,
    stack: [...callStack],
    line: line,
    event: `Called ${funcName}(${argsString})`,
    logs: [...consoleLogs]
  });
};

self.__popStack = (returnValue, line) => {
  if (executionFrames.length >= MAX_FRAMES) {
    throw new Error(`Maximum step limit (${MAX_FRAMES} steps) reached.`);
  }

  const popped = callStack.pop() || { name: "global", args: [] };
  const argsString = (popped.args || []).map(a => {
    try {
      return JSON.stringify(a);
    } catch {
      return String(a);
    }
  }).join(', ');

  let retStr = 'undefined';
  try {
    retStr = returnValue !== undefined ? JSON.stringify(returnValue) : 'void';
  } catch {
    retStr = String(returnValue);
  }

  let memorySnapshot;
  try {
    memorySnapshot = structuredClone(currentMemory);
  } catch {
    memorySnapshot = { ...currentMemory };
  }

  executionFrames.push({
    memory: memorySnapshot,
    stack: [...callStack],
    line: line,
    event: `${popped.name}(${argsString}) returned ${retStr}`,
    logs: [...consoleLogs]
  });
};

self.__traceLog = (line, ...args) => {
  if (executionFrames.length >= MAX_FRAMES) {
    throw new Error(`Maximum step limit (${MAX_FRAMES} steps) reached.`);
  }

  const logString = args.map(a => {
    if (typeof a === 'object' && a !== null) {
      try { return JSON.stringify(a); } catch { return String(a); }
    }
    return String(a);
  }).join(' ');

  consoleLogs.push(logString);

  let memorySnapshot;
  try {
    memorySnapshot = structuredClone(currentMemory);
  } catch {
    memorySnapshot = { ...currentMemory };
  }

  executionFrames.push({
    memory: memorySnapshot,
    stack: [...callStack],
    line: line,
    event: null,
    logs: [...consoleLogs]
  });
};

self.__readInput = () => {
  const token = inputTokens[inputIndex++];
  if (token === undefined) {
    throw new Error('Input exhausted while reading from the selected test case.');
  }

  const numericToken = Number(token);
  return token !== '' && Number.isFinite(numericToken) ? numericToken : token;
};

self.onmessage = function(e) {
  const { instrumentedCode, input = '' } = e.data;
  executionFrames = [];
  currentMemory = {};
  callStack = [];
  consoleLogs = [];
  inputTokens = String(input).trim().split(/\s+/).filter(Boolean);
  inputIndex = 0;

  try {
    eval(instrumentedCode);
    self.postMessage({ type: 'finished', frames: executionFrames });
  } catch (error) {
    consoleLogs.push(`⚠️ Error: ${error.message}`);
    try {
      executionFrames.push({
        memory: structuredClone(currentMemory),
        stack: [...callStack],
        line: 0,
        event: `Execution Halted: ${error.message}`,
        logs: [...consoleLogs]
      });
    } catch {
      executionFrames.push({
        memory: {},
        stack: [...callStack],
        line: 0,
        event: `Execution Halted: ${error.message}`,
        logs: [...consoleLogs]
      });
    }
    self.postMessage({ type: 'finished', frames: executionFrames });
  }
};
