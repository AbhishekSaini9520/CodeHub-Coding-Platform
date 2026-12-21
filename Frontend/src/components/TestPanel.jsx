import { useState, useEffect, useRef } from 'react';
import { CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react';

const TestPanel = ({ problem, testCases, setTestCases, runResult, resultMessage, isRunning }) => {
    const [activeTab, setActiveTab] = useState('testcase');
    const [activeTestCaseId, setActiveTestCaseId] = useState(0);
    const resultTabsRef = useRef(null);

    useEffect(() => {
        if (runResult) {
            setActiveTab('result');
        }
    }, [runResult]);

    const getStatusId = (result) => result.status?.id ?? result.status_id;
    const activeResultCaseId = runResult?.[activeTestCaseId] ? activeTestCaseId : 0;

    return (
        <div className="flex flex-col h-full bg-white dark:bg-[#262626] border-t border-gray-300 dark:border-[#2f2f2f]">
            {/* Main Tabs (Testcase / Result) */}
            <div className="flex bg-gray-50 dark:bg-[#1a1a1a] px-4 pt-2 border-b border-gray-300 dark:border-[#2f2f2f]">
                <button
                    onClick={() => setActiveTab('testcase')}
                    className={`mr-6 pb-2 text-sm font-medium transition-colors border-b-2 
                        ${activeTab === 'testcase'
                            ? 'text-yellow-500 border-yellow-500'
                            : 'text-gray-500 dark:text-gray-400 border-transparent hover:text-gray-900 dark:hover:text-gray-800 dark:text-gray-200'}`}
                >
                    <div className="flex items-center gap-2">
                        <span className="text-green-500">
                            <CheckCircle className="w-4 h-4" />
                        </span>
                        Testcase
                    </div>
                </button>
                <button
                    onClick={() => setActiveTab('result')}
                    className={`mr-6 pb-2 text-sm font-medium transition-colors border-b-2 
                        ${activeTab === 'result'
                            ? 'text-yellow-500 border-yellow-500'
                            : 'text-gray-500 dark:text-gray-400 border-transparent hover:text-gray-900 dark:hover:text-gray-800 dark:text-gray-200'}`}
                >
                    <div className="flex items-center gap-2">
                        Test Result
                        {runResult?.length > 0 && (
                            runResult.every(r => getStatusId(r) === 3)
                                ? <span className="text-green-500 text-xs">Passed</span>
                                : <span className="text-red-500 text-xs">Failed</span>
                        )}
                    </div>
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 p-4 overflow-y-auto">
                {activeTab === 'testcase' ? (
                    <div className="space-y-4">
                        {/* Case Tabs */}
                        <div className="flex items-center gap-2 mb-4">
                            {problem?.explainTestCase?.map((_, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setActiveTestCaseId(idx)}
                                    className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors
                                        ${activeTestCaseId === idx
                                            ? 'bg-gray-100 text-black dark:bg-[#2f2f2f] dark:text-white'
                                            : 'bg-transparent text-gray-500 dark:text-gray-400 hover:bg-gray-100 hover:text-gray-800 dark:hover:bg-gray-700/50 dark:hover:text-gray-800 dark:text-gray-200'}`}
                                >
                                    Case {idx + 1}
                                </button>
                            ))}
                        </div>

                        {/* Selected Case Input */}
                        {problem?.explainTestCase && problem.explainTestCase[activeTestCaseId] && (
                            <div className="space-y-4">
                                <div className="space-y-1">
                                    <label className="text-xs text-gray-500 dark:text-gray-400">Input</label>
                                    <div className="bg-gray-50 dark:bg-[#1a1a1a] p-3 rounded-lg text-gray-800 dark:text-gray-300 font-mono text-sm border border-gray-200 dark:border-[#2f2f2f]">
                                        {problem.explainTestCase[activeTestCaseId].input}
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs text-gray-500 dark:text-gray-400">Expected Output</label>
                                    <div className="bg-gray-50 dark:bg-[#1a1a1a] p-3 rounded-lg text-gray-800 dark:text-gray-300 font-mono text-sm border border-gray-200 dark:border-[#2f2f2f]">
                                        {problem.explainTestCase[activeTestCaseId].output}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {!runResult || runResult.length === 0 ? (
                            <div className="text-gray-500 text-center mt-8">
                                {resultMessage || 'Run your code to see results here'}
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {/* Result Tabs (Reusable interaction pattern) */}
                                <div className="flex items-center gap-2 mb-4">
                                    <button
                                        type="button"
                                        aria-label="Scroll test cases left"
                                        onClick={() => resultTabsRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
                                        className="shrink-0 rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-700/50 dark:hover:text-gray-200"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </button>
                                    <div
                                        ref={resultTabsRef}
                                        className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto flex-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                                    >
                                        {runResult.map((res, idx) => (
                                            <button
                                                key={idx}
                                                onClick={() => setActiveTestCaseId(idx)}
                                                className={`shrink-0 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2
                                                    ${activeResultCaseId === idx
                                                        ? 'bg-gray-100 text-black dark:bg-[#2f2f2f] dark:text-white'
                                                        : 'bg-transparent text-gray-500 dark:text-gray-400 hover:bg-gray-100 hover:text-gray-800 dark:hover:bg-gray-700/50 dark:hover:text-gray-200'}`}
                                            >
                                                {getStatusId(res) === 3 ? (
                                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                                ) : (
                                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                                )}
                                                Case {idx + 1}
                                            </button>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        aria-label="Scroll test cases right"
                                        onClick={() => resultTabsRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
                                        className="shrink-0 rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-700/50 dark:hover:text-gray-200"
                                    >
                                        <ChevronRight className="h-4 w-4" />
                                    </button>
                                </div>

                                {/* Selected Result Detail */}
                                {runResult[activeResultCaseId] && (
                                    <div className="space-y-4">
                                        {getStatusId(runResult[activeResultCaseId]) !== 3 && (
                                            <div className="bg-red-900/20 border border-red-900/50 p-3 rounded-lg text-red-400 font-mono text-sm">
                                                {runResult[activeResultCaseId].status?.description || 'Error'}
                                            </div>
                                        )}

                                        <div className="space-y-1">
                                            <label className="text-xs text-gray-500 dark:text-gray-400">Input</label>
                                            <div className="bg-gray-50 dark:bg-[#1a1a1a] p-3 rounded-lg text-gray-800 dark:text-gray-300 font-mono text-sm border border-gray-200 dark:border-[#2f2f2f]">
                                                {/* {problem?.explainTestCase?.[activeTestCaseId]?.input || "N/A"} */}
                                                {runResult[activeResultCaseId].stdin || "N/A"}
                                            </div>
                                        </div>

                                        <div className="space-y-1">
                                            <label className="text-xs text-gray-500 dark:text-gray-400">Output</label>
                                            <div className={`p-3 rounded-lg font-mono text-sm border 
                                                ${getStatusId(runResult[activeResultCaseId]) === 3
                                                    ? 'bg-gray-50 text-gray-800 border-gray-200 dark:bg-[#1a1a1a] dark:text-gray-300 dark:border-[#2f2f2f]'
                                                    : 'bg-red-50 text-red-600 border-red-200 dark:bg-red-900/10 dark:text-red-200 dark:border-red-900/30'}`}>
                                                {runResult[activeResultCaseId].stdout || "N/A"}
                                            </div>
                                        </div>

                                        <div className="space-y-1">
                                            <label className="text-xs text-gray-500 dark:text-gray-400">Expected Output</label>
                                            <div className="bg-gray-50 dark:bg-[#1a1a1a] p-3 rounded-lg text-gray-800 dark:text-gray-300 font-mono text-sm border border-gray-200 dark:border-[#2f2f2f]">
                                                {runResult[activeResultCaseId].expected_output}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default TestPanel;
