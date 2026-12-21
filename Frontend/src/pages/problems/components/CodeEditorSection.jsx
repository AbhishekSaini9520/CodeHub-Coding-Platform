import Editor from '@monaco-editor/react';
import { useTheme } from '../../../context/themeContext';

const CodeEditorSection = ({ language, code, setCode }) => {
    const { theme } = useTheme();
    const isDarkMode = theme === 'dark';

    const normalizeLanguage = (value) => {
        if (!value) return 'plaintext';
        const lower = value.toLowerCase();
        if (lower === 'c++') return 'cpp';
        if (lower === 'javascript') return 'javascript';
        if (lower === 'python') return 'python';
        if (lower === 'java') return 'java';
        return lower;
    };

    const handleEditorWillMount = (monaco) => {
        // Define Dark Theme

        monaco.editor.defineTheme('codechef-dark', {
            base: 'vs-dark',
            inherit: true,

            rules: [
                { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
                { token: 'keyword', foreground: 'C586C0' },
                { token: 'string', foreground: 'CE9178' },
                { token: 'number', foreground: 'B5CEA8' },
                { token: 'function', foreground: 'DCDCAA' },
                { token: 'variable', foreground: '9CDCFE' },
                { token: 'type', foreground: '4EC9B0' },
                { token: 'type.identifier', foreground: '4EC9B0' },
                { token: 'operator', foreground: 'D4D4D4' },
                { token: 'keyword.directive', foreground: 'C586C0' },
                { token: 'constant', foreground: '4FC1FF' },
            ],

            colors: {
                'editor.background': '#1E1E1E',
                'editor.foreground': '#D4D4D4',
                'editorLineNumber.foreground': '#858585',
                'editorLineNumber.activeForeground': '#C6C6C6',
                'editor.lineHighlightBackground': '#2A2D2E',
                'editorCursor.foreground': '#AEAFAD',
                'editor.selectionBackground': '#264F78',
                'editor.inactiveSelectionBackground': '#3A3D41',
                'editorIndentGuide.background1': '#404040',
                'editorIndentGuide.activeBackground1': '#707070',
                'editorBracketMatch.background': '#00640033',
                'editorBracketMatch.border': '#888888',
                'scrollbarSlider.background': '#79797966',
                'scrollbarSlider.hoverBackground': '#646464B3',
                'scrollbarSlider.activeBackground': '#BFBFBF66',
                'editorGutter.background': '#1E1E1E',
                'editorWhitespace.foreground': '#3B3B3B'
            }
        });


        // Define Light Theme
        monaco.editor.defineTheme('github-light', {
            base: 'vs',
            inherit: true,
            rules: [],
            rules: [
                { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
                { token: 'keyword', foreground: 'C586C0' },
                { token: 'string', foreground: 'CE9178' },
                { token: 'number', foreground: 'B5CEA8' },
                { token: 'function', foreground: 'DCDCAA' },
                { token: 'variable', foreground: '9CDCFE' },
                { token: 'type', foreground: '4EC9B0' },
                { token: 'type.identifier', foreground: '4EC9B0' },
                { token: 'operator', foreground: 'D4D4D4' },
                { token: 'keyword.directive', foreground: 'C586C0' },
                { token: 'constant', foreground: '4FC1FF' },
            ],
            colors: {
                'editor.background': '#ffffff',
                'editor.foreground': '#111827',
                'editorLineNumber.foreground': '#9ca3af',
                'editorLineNumber.activeForeground': '#374151',
                'editor.lineHighlightBackground': '#f3f4f6',
                'editorCursor.foreground': '#2563eb',
                'editor.selectionBackground': '#3b82f633',
                'editor.inactiveSelectionBackground': '#3b82f61a',
                'editorIndentGuide.background1': '#e5e7eb',
                'editorIndentGuide.activeBackground1': '#9ca3af'
            }
        });
    };

    return (
        <div className="h-full flex flex-col bg-white dark:bg-[#262626] border border-gray-200 dark:border-[#2f2f2f] overflow-hidden">
            <div className="flex-1">
                <Editor
                    height="100%"
                    language={normalizeLanguage(language)}
                    theme={isDarkMode ? 'codechef-dark' : 'github-light'}
                    value={code}
                    beforeMount={handleEditorWillMount}
                    onChange={(value) => setCode(value ?? '')}
                    options={{
                        minimap: { enabled: false },
                        fontSize: 15,
                        fontFamily: 'JetBrains Mono, Fira Code, Cascadia Code, Menlo, Monaco, Consolas, monospace',
                        fontLigatures: true,
                        fontWeight: '500',
                        lineHeight: 24,
                        roundedSelection: true,
                        cursorBlinking: 'smooth',
                        cursorSmoothCaretAnimation: 'on',
                        smoothScrolling: true,
                        mouseWheelZoom: true,
                        renderLineHighlight: 'line',
                        lineNumbersMinChars: 3,
                        lineDecorationsWidth: 10,
                        tabSize: 4,
                        insertSpaces: true,
                        detectIndentation: false,
                        formatOnType: true,
                        formatOnPaste: true,
                        quickSuggestions: {
                            other: true,
                            comments: false,
                            strings: true
                        },
                        suggestOnTriggerCharacters: true,
                        bracketPairColorization: { enabled: true },
                        guides: {
                            bracketPairs: true,
                            indentation: true
                        },
                        scrollbar: {
                            verticalScrollbarSize: 10,
                            horizontalScrollbarSize: 10,
                            alwaysConsumeMouseWheel: false
                        },
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        padding: { top: 14, bottom: 14 }
                    }}
                />
            </div>
        </div>
    );
};

export default CodeEditorSection;
