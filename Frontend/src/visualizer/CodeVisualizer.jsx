import { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { useTheme } from '../context/themeContext';
import { instrumentCode } from './engine/instrument';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Terminal,
  Cpu,
  X,
  Zap,
  AlertTriangle,
  Sun,
  Moon,
} from 'lucide-react';
import './visualizer.css';

const LANG_MAP = {
  'javascript': 'javascript',
  'python': 'python',
  'c++': 'cpp',
  'cpp': 'cpp',
  'java': 'java',
};

const LANG_DISPLAY = {
  'javascript': { label: 'JS', color: '#f7df1e' },
  'python': { label: 'PY', color: '#4584b6' },
  'c++': { label: 'C++', color: '#00599c' },
  'cpp': { label: 'C++', color: '#00599c' },
  'java': { label: 'JAVA', color: '#f89820' },
};

const CodeVisualizer = ({ code, language, visibleTestCases = [], onClose }) => {
  const { theme, toggleTheme } = useTheme();
  const [frames, setFrames] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(800);
  const [isConsoleOpen, setIsConsoleOpen] = useState(true);
  const [hasSimulated, setHasSimulated] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [selectedTestCase, setSelectedTestCase] = useState(0);

  const editorRef = useRef(null);
  const decorationsRef = useRef([]);
  const langKey = LANG_MAP[language?.toLowerCase()] || 'javascript';
  const langDisplay = LANG_DISPLAY[language?.toLowerCase()] || { label: 'JS', color: '#f7df1e' };
  const activeTestCase = visibleTestCases[selectedTestCase] || {};
  const activeInput = activeTestCase.input || '';

  // Auto-play
  useEffect(() => {
    if (isPlaying) {
      if (currentStep >= frames.length - 1) {
        setIsPlaying(false);
        return;
      }
      const timer = setTimeout(() => {
        setCurrentStep(prev => prev + 1);
      }, speed);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, currentStep, frames, speed]);

  // Line highlighting in the read-only editor
  useEffect(() => {
    if (editorRef.current && frames.length > 0 && frames[currentStep]) {
      const currentLine = frames[currentStep].line;
      if (currentLine && currentLine > 0) {
        decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, [
          {
            range: {
              startLineNumber: currentLine,
              endLineNumber: currentLine,
              startColumn: 1,
              endColumn: 1,
            },
            options: {
              isWholeLine: true,
              className: 'viz-line-highlight',
              glyphMarginClassName: 'viz-line-glyph',
            },
          },
        ]);
        editorRef.current.revealLineInCenter(currentLine);
      }
    } else if (editorRef.current && frames.length === 0) {
      decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, []);
    }
  }, [currentStep, frames]);

  const handleSimulate = () => {
    setIsPlaying(false);
    setIsRunning(true);
    setErrorMsg(null);
    setHasSimulated(false);

    try {
      const instrumentedCode = instrumentCode(code, langKey);
      const worker = new Worker(
        new URL('./simulator.worker.js', import.meta.url),
        { type: 'module' }
      );
      worker.onmessage = (e) => {
        if (e.data.type === 'finished') {
          setFrames(e.data.frames);
          setCurrentStep(0);
          setHasSimulated(true);
        } else if (e.data.type === 'error') {
          setErrorMsg(e.data.message);
        }
        setIsRunning(false);
        worker.terminate();
      };
      worker.onerror = (err) => {
        setErrorMsg(err.message);
        setIsRunning(false);
        worker.terminate();
      };
      worker.postMessage({ instrumentedCode, input: activeInput });
    } catch (error) {
      setErrorMsg(error.message);
      setIsRunning(false);
      setFrames([{
        memory: {},
        stack: [],
        line: 0,
        event: `Syntax Error: ${error.message}`,
        logs: [`⚠️ Error: ${error.message}`],
      }]);
      setCurrentStep(0);
      setHasSimulated(true);
    }
  };

  const handleStepForward = () => {
    if (currentStep < frames.length - 1) setCurrentStep(prev => prev + 1);
  };

  const handleStepBackward = () => {
    if (currentStep > 0) setCurrentStep(prev => prev - 1);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setIsPlaying(false);
  };

  const handlePlayPause = () => {
    if (currentStep >= frames.length - 1) {
      setCurrentStep(0);
      if (!isPlaying) setIsPlaying(true);
    } else {
      setIsPlaying(prev => !prev);
    }
  };

  const currentFrame = frames[currentStep] || {};
  const currentMemory = currentFrame.memory || {};
  const currentEvent = currentFrame.event || null;
  const currentLogs = currentFrame.logs || [];
  const prevMemory = currentStep > 0 && frames[currentStep - 1]
    ? frames[currentStep - 1].memory || {}
    : {};

  const pointerVarNames = ['i', 'j', 'k', 'mid', 'left', 'right', 'minIdx', 'low', 'high', 'start', 'end'];
  const pointerMap = {};
  pointerVarNames.forEach(varName => {
    const val = currentMemory[varName];
    if (typeof val === 'number') {
      if (!pointerMap[val]) pointerMap[val] = [];
      pointerMap[val].push(varName);
    }
  });

  return (
    <div className="viz-overlay" data-theme={theme}>
      <div className="viz-modal">
        {/* Header */}
        <div className="viz-header">
          <div className="viz-header-left">
            <Zap size={18} className="viz-logo-icon" />
            <span className="viz-title">LogicLens</span>
            <span className="viz-lang-badge" style={{ backgroundColor: langDisplay.color }}>
              {langDisplay.label}
            </span>
            <span className="viz-subtitle">Code Execution Visualizer</span>
          </div>

          <div className="viz-controls">
            {/* Simulate Button */}
            <button
              onClick={handleSimulate}
              disabled={isRunning}
              className="viz-btn viz-btn-primary"
              title="Run and trace execution"
            >
              <Cpu size={14} />
              {isRunning ? 'Tracing...' : 'Simulate'}
            </button>

            <div className="viz-divider" />

            {/* Speed */}
            {frames.length > 0 && (
              <div className="viz-speed" title="Playback speed">
                <span className="viz-speed-label">{(800 / speed).toFixed(1)}x</span>
                <input
                  type="range"
                  min="300"
                  max="1500"
                  value={1800 - speed}
                  onChange={(e) => setSpeed(1800 - Number(e.target.value))}
                  className="viz-speed-slider"
                />
              </div>
            )}

            <div className="viz-divider" />

            {/* Playback Controls */}
            <button onClick={handleReset} disabled={frames.length === 0} className="viz-btn viz-btn-secondary" title="Reset">
              <RotateCcw size={14} />
            </button>
            <button onClick={handleStepBackward} disabled={currentStep === 0 || isPlaying} className="viz-btn viz-btn-secondary" title="Step backward">
              <ChevronLeft size={14} />
            </button>
            <button onClick={handlePlayPause} disabled={frames.length === 0} className={`viz-btn viz-btn-secondary ${isPlaying ? 'viz-playing' : ''}`} title={isPlaying ? 'Pause' : 'Play'}>
              {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            </button>
            <button onClick={handleStepForward} disabled={currentStep >= frames.length - 1 || isPlaying} className="viz-btn viz-btn-secondary" title="Step forward">
              <ChevronRight size={14} />
            </button>

            <div className="viz-divider" />

            <button
              onClick={toggleTheme}
              className="viz-btn viz-btn-secondary"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>

            <div className="viz-divider" />

            {/* Close */}
            <button onClick={onClose} className="viz-btn viz-btn-close" title="Close visualizer">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="viz-body">
          {/* Left: Read-only code editor with line highlighting */}
          <div className="viz-editor-pane">
            <div className="viz-pane-header">
              <span style={{ color: langDisplay.color, fontWeight: 700 }}>{langDisplay.label}</span>
              <span style={{ marginLeft: 8 }}>Source Code</span>
              {visibleTestCases.length > 0 && (
                <label className="viz-test-case-select">
                  Test case
                  <select
                    value={selectedTestCase}
                    onChange={(e) => {
                      setSelectedTestCase(Number(e.target.value));
                      setFrames([]);
                      setCurrentStep(0);
                      setIsPlaying(false);
                      setHasSimulated(false);
                      setErrorMsg(null);
                    }}
                    aria-label="Select visible test case"
                  >
                    {visibleTestCases.map((_, index) => (
                      <option key={index} value={index}>#{index + 1}</option>
                    ))}
                  </select>
                </label>
              )}
              {frames.length > 0 && (
                <div className="viz-scrubber">
                  <span className="viz-step-counter">
                    Step <strong>{currentStep + 1}</strong> / <strong>{frames.length}</strong>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max={Math.max(0, frames.length - 1)}
                    value={currentStep}
                    onChange={(e) => setCurrentStep(Number(e.target.value))}
                    className="viz-scrubber-slider"
                  />
                </div>
              )}
            </div>
            <div className="viz-editor-wrap">
              <Editor
                height="100%"
                language={langKey}
                value={code}
                theme={theme === 'dark' ? 'vs-dark' : 'vs'}
                onMount={(editor) => { editorRef.current = editor; }}
                options={{
                  readOnly: true,
                  fontSize: 13,
                  minimap: { enabled: false },
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                  cursorBlinking: 'smooth',
                  automaticLayout: true,
                  tabSize: 4,
                  glyphMargin: true,
                  domReadOnly: true,
                  contextmenu: false,
                }}
              />
            </div>
          </div>

          {/* Right: Visualizer panels */}
          <div className="viz-panels">
            {/* Error Banner */}
            {errorMsg && (
              <div className="viz-error-banner">
                <AlertTriangle size={14} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Empty state */}
            {!hasSimulated && !isRunning && (
              <div className="viz-empty-state">
                <Cpu size={40} className="viz-empty-icon" />
                <p>Click <strong>Simulate</strong> to visualize your code execution step-by-step.</p>
                <p className="viz-empty-sub">Supports C++, Java, Python & JavaScript</p>
              </div>
            )}

            {isRunning && (
              <div className="viz-empty-state">
                <div className="viz-spinner" />
                <p>Tracing execution...</p>
              </div>
            )}

            {hasSimulated && !isRunning && (
              <>
                {/* Memory & Variables */}
                <div className="viz-section">
                  <div className="viz-pane-header">
                    <div className="viz-pane-title">
                      <Cpu size={13} />
                      <span>Memory &amp; Variables</span>
                    </div>
                    {frames.length > 0 && (
                      <span className="viz-frame-indicator">Frame {currentStep + 1} / {frames.length}</span>
                    )}
                  </div>
                  <div className="viz-content">
                    {Object.keys(currentMemory).length === 0 ? (
                      <div className="viz-empty-small">No variables in scope.</div>
                    ) : (
                      <div className="viz-memory-grid">
                        {Object.entries(currentMemory).map(([name, value]) => {
                          const hasChanged = JSON.stringify(prevMemory[name]) !== JSON.stringify(value);
                          const flashClass = hasChanged ? 'viz-flash' : '';
                          const dynamicKey = `${name}-${JSON.stringify(value)}`;

                          if (Array.isArray(value)) {
                            return (
                              <div key={dynamicKey} className={`viz-memory-item viz-array-container ${flashClass}`}>
                                <div className="viz-var-header">
                                  <span className="viz-var-type">Array[{value.length}]</span>
                                  <span className="viz-var-label">{name}</span>
                                </div>
                                <div className="viz-array-box">
                                  {value.map((item, index) => {
                                    const activePointers = pointerMap[index] || [];
                                    const isActive = activePointers.length > 0;
                                    return (
                                      <div key={index} className="viz-array-slot">
                                        {isActive && (
                                          <div className="viz-pointer-tag">{activePointers.join(', ')}</div>
                                        )}
                                        <div className={`viz-array-item ${isActive ? 'viz-active-idx' : ''}`}>
                                          <span className="viz-array-index">[{index}]</span>
                                          <span className="viz-array-value">{JSON.stringify(item)}</span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          }

                          if (typeof value === 'object' && value !== null) {
                            return (
                              <div key={dynamicKey} className={`viz-memory-item viz-object-container ${flashClass}`}>
                                <div className="viz-var-header">
                                  <span className="viz-var-type">Object</span>
                                  <span className="viz-var-label">{name}</span>
                                </div>
                                <div className="viz-object-box">
                                  {Object.entries(value).map(([k, v]) => (
                                    <div key={k} className="viz-object-prop">
                                      <span className="viz-prop-key">{k}:</span>
                                      <span className="viz-prop-val">{JSON.stringify(v)}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div key={dynamicKey} className={`viz-memory-item viz-var-box ${flashClass}`}>
                              <div className="viz-var-box-top">
                                <span className="viz-var-type">{typeof value}</span>
                                <span className="viz-var-name">{name}</span>
                              </div>
                              <span className="viz-var-value">{JSON.stringify(value)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Selected visible test case */}
                <div className="viz-section">
                  <div className="viz-pane-header">
                    <div className="viz-pane-title">
                      <Terminal size={13} />
                      <span>Running Test Case</span>
                    </div>
                    {visibleTestCases.length > 0 && (
                      <span className="viz-test-case-number">Case #{selectedTestCase + 1}</span>
                    )}
                  </div>
                  <div className="viz-content viz-test-case-content">
                    {visibleTestCases.length === 0 ? (
                      <div className="viz-empty-small">No visible test case is available.</div>
                    ) : (
                      <>
                        <div className="viz-test-case-field">
                          <span className="viz-test-case-label">Input</span>
                          <code>{activeInput || '(empty input)'}</code>
                        </div>
                        {activeTestCase.output !== undefined && (
                          <div className="viz-test-case-field">
                            <span className="viz-test-case-label">Expected output</span>
                            <code>{activeTestCase.output || '(empty output)'}</code>
                          </div>
                        )}
                      </>
                    )}
                    {currentEvent && (
                      <div className="viz-event-log">
                        <span className="viz-event-badge">Event</span>
                        <span className="viz-event-text">{currentEvent}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Console Output */}
                <div className={`viz-section viz-console-section ${isConsoleOpen ? '' : 'viz-minimized'}`}>
                  <div className="viz-pane-header">
                    <div className="viz-pane-title">
                      <Terminal size={13} />
                      <span>Console Output</span>
                    </div>
                    <button
                      onClick={() => setIsConsoleOpen(!isConsoleOpen)}
                      className="viz-toggle-btn"
                      title={isConsoleOpen ? 'Minimize' : 'Expand'}
                    >
                      {isConsoleOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                  </div>
                  {isConsoleOpen && (
                    <div className="viz-content viz-console-content">
                      {currentLogs.length === 0 ? (
                        <div className="viz-empty-small">No output yet.</div>
                      ) : (
                        currentLogs.map((log, index) => (
                          <div key={index} className={`viz-console-line ${log.includes('⚠️') ? 'viz-error-log' : ''}`}>
                            <span className="viz-console-arrow">›</span> {log}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CodeVisualizer;
