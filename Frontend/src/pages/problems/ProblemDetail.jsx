import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { runCode, submitCode } from '../../api/submission.api';
import { getProblemById } from '../../api/problem.api';
import Tabs from '../../components/Tabs';
import TestPanel from '../../components/TestPanel';
import { Loader2 } from 'lucide-react';
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from 'react-resizable-panels';
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

// Sub-components
import Toolbar from './components/Toolbar';
import ProblemDescription from './components/ProblemDescription';
import SubmissionsTab from './components/SubmissionsTab';
import CodeEditorSection from './components/CodeEditorSection';
import Editorial from './components/Editorial';
import DiscussTab from './components/DiscussTab';

// LogicLens Code Visualizer
import CodeVisualizer from '../../visualizer/CodeVisualizer';

const ProblemDetail = () => {
    const { id } = useParams();
    const [problem, setProblem] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [code, setCode] = useState('// Write your code here (C++)');
    const [language, setLanguage] = useState('c++');
    const [activeLeftTab, setActiveLeftTab] = useState('description');
    const [runLoading, setRunLoading] = useState(false);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [runResult, setRunResult] = useState(null);
    const [resultMessage, setResultMessage] = useState(null);
    const [submitResult, setSubmitResult] = useState(null);
    const [showVisualizer, setShowVisualizer] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { user, loadUser } = useAuth();

    useEffect(() => {
        const fetchProblem = async () => {
            try {
                const data = await getProblemById(id);
                console.log(data);
                setProblem(data);
                if (data.startCode && data.startCode.length > 0) {
                    const cppCode = data.startCode.find(c => c.language.toLowerCase() === 'c++');
                    if (cppCode) {
                        setCode(cppCode.initialCode);
                    } else {
                        const defaultCode = data.startCode[0];
                        setCode(defaultCode.initialCode);
                        setLanguage(defaultCode.language);
                    }
                }
            } catch (err) {
                setError(err.message || 'Failed to load problem');
            } finally {
                setLoading(false);
            }
        };

        fetchProblem();
    }, [id]);

    const handleRun = async () => {
        setRunLoading(true);
        setResultMessage(null);
        // setRunResult(null);
        try {
            const result = await runCode(id, code, language);
            setRunResult(result);
        } catch (err) {
            console.error(err);
        } finally {
            setRunLoading(false);
        }
    };

    const handleSubmit = async () => {

        // CHECK LOGIN FIRST
        if (!user) {
            navigate("/login", {
                state: { from: location.pathname }
            });
            return;
        }

        setSubmitLoading(true);
        setRunResult(null);
        setResultMessage(null);

        try {
            // console.log("Before Submit");
            const result = await submitCode(id, code, language);
            console.log("After Submit", result);

            setSubmitResult(result);
            setActiveLeftTab('submissions');
            await loadUser();

            if (result.testResults) {
                setRunResult(result.testResults);
            }

            alert(`Submission Status: ${result.status}`);

        } catch (err) {
            console.error(err);
            alert("Submission Failed");
        } finally {
            setSubmitLoading(false);
        }
    };

    const handleSubmissionSelect = (submission) => {
        const results = Array.isArray(submission.testResults) ? submission.testResults : [];
        setRunResult(results);
        setResultMessage(
            results.length === 0
                ? 'Detailed test results are unavailable for this submission.'
                : null
        );
    };

    const handleLanguageChange = (e) => {
        const newLanguage = e.target.value;
        setLanguage(newLanguage);
        if (problem && problem.startCode) {
            const codeSnippet = problem.startCode.find(c => c.language.toLowerCase() === newLanguage.toLowerCase());
            if (codeSnippet) {
                setCode(codeSnippet.initialCode);
            } else {
                setCode('// No boilerplate available for this language');
            }
        }
    };

    const handleVisualize = () => {
        setShowVisualizer(true);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-white dark:bg-[#1a1a1a] text-black dark:text-white">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-12">
                <p className="text-red-500">{error}</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden bg-gray-50 dark:bg-gray-950">
            {/* LogicLens Visualizer Overlay */}
            {showVisualizer && (
                <CodeVisualizer
                    code={code}
                    language={language}
                    visibleTestCases={problem?.visibleTestCases || []}
                    onClose={() => setShowVisualizer(false)}
                />
            )}

            <Toolbar
                language={language}
                onLanguageChange={handleLanguageChange}
                handleRun={handleRun}
                handleSubmit={handleSubmit}
                handleVisualize={handleVisualize}
                runLoading={runLoading}
                submitLoading={submitLoading}
            />

            <div className="flex-1 overflow-hidden">
                <PanelGroup orientation="horizontal">
                    {/* Left Side: Description,Submissions */}
                    <Panel defaultSize={50} minSize={20}>
                        <div className="h-full flex flex-col border-r border-gray-300 dark:border-[#2f2f2f] bg-white dark:bg-[#1a1a1a] overflow-hidden">
                            <Tabs
                                tabs={[
                                    { id: 'description', label: 'Description' },
                                    { id: 'submissions', label: 'Submissions' },
                                    { id: 'Editorial', label: 'Editorial' },
                                    { id: 'discuss', label: 'Discuss' }
                                ]}
                                activeTab={activeLeftTab}
                                onTabChange={setActiveLeftTab}
                            />
                            <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-700">
                                {activeLeftTab === 'description' ? (
                                    <ProblemDescription problem={problem} />
                                ) : activeLeftTab === 'submissions' ? (
                                    <SubmissionsTab
                                        problemId={id}
                                        onSelectSubmission={handleSubmissionSelect}
                                    />
                                ) : activeLeftTab === 'Editorial' ? (
                                    <Editorial problem={problem}></Editorial>
                                ) : activeLeftTab === 'discuss' ? (
                                    <DiscussTab problemId={id} problem={problem} />
                                ) : null}
                            </div>
                        </div>
                    </Panel>

                    <PanelResizeHandle className="w-1.5 bg-gray-100 dark:bg-[#1a1a1a] border-x border-gray-300 dark:border-[#2f2f2f] hover:bg-blue-500/20 transition-colors flex items-center justify-center group cursor-col-resize">
                        <div className="w-0.5 h-8 bg-gray-400 dark:bg-gray-700 group-hover:bg-blue-500 rounded-full"></div>
                    </PanelResizeHandle>

                    {/* Right Side: Code Editor and Test Results */}
                    <Panel defaultSize={50} minSize={20}>
                        <PanelGroup orientation="vertical">
                            <Panel defaultSize={70} minSize={20}>
                                <CodeEditorSection
                                    language={language}
                                    code={code}
                                    setCode={setCode}
                                />
                            </Panel>

                            <PanelResizeHandle className="h-1.5 bg-gray-100 dark:bg-[#1a1a1a] border-y border-gray-300 dark:border-[#2f2f2f] hover:bg-blue-500/20 transition-colors flex items-center justify-center group cursor-row-resize">
                                <div className="w-8 h-0.5 bg-gray-400 dark:bg-gray-700 group-hover:bg-blue-500 rounded-full"></div>
                            </PanelResizeHandle>

                            <Panel defaultSize={30} minSize={10}>
                                <div className="h-full bg-white dark:bg-[#1e1e1e] border-y border-gray-300 dark:border-transparent overflow-hidden">
                                    <TestPanel
                                        problem={problem}
                                        runResult={runResult}
                                        resultMessage={resultMessage}
                                        isRunning={runLoading}
                                    />
                                </div>
                            </Panel>
                        </PanelGroup>
                    </Panel>
                </PanelGroup>
            </div>
        </div>
    );
};

export default ProblemDetail;
