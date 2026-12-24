import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import axiosClient from '../../api/axiosInstance';
import { useNavigate } from 'react-router';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';

// --------------------
// Language Config
// --------------------
const LANGUAGES = ['C++', 'Java', 'JavaScript', 'Python'];

// --------------------
// Zod Schema
// --------------------
const problemSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Description is required'),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  tags: z.enum(['Array', 'LinkList', 'Graph', 'DP', 'Math']),

  explainTestCase: z.array(
    z.object({
      input: z.string().min(1, 'Input is required'),
      output: z.string().min(1, 'Output is required'),
      explanation: z.string().min(1, 'Explanation is required'),
    })
  ).min(1),

  visibleTestCases: z.array(
    z.object({
      input: z.string().min(1, 'Input is required'),
      output: z.string().min(1, 'Output is required'),
      explanation: z.string().min(1, 'Explanation is required'),
    })
  ).min(1),

  hiddenTestCases: z.array(
    z.object({
      input: z.string().min(1),
      output: z.string().min(1),
      generatedByGenerator: z.boolean().optional()
    })
  ).min(1),

  startCode: z.array(
    z.object({
      language: z.enum(['C++', 'Java', 'JavaScript', 'Python']),
      initialCode: z.string().min(1)
    })
  ).length(4),

  referenceSolution: z.array(
    z.object({
      language: z.enum(['C++', 'Java', 'JavaScript', 'Python']),
      completeSolution: z.string().min(1)
    })
  ).length(4)
});

function CreateProblem() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [collapsedVisible, setCollapsedVisible] = useState({})
  const [collapsedHidden, setCollapsedHidden] = useState({})
  const [collapsedExample, setCollapsedExample] = useState({})
  const [generatorType, setGeneratorType] = useState('Array');
  const [generatorMode, setGeneratorMode] = useState('random');
  const [generatorConfig, setGeneratorConfig] = useState({
    count: '5',
    n: '100',
    low: '1',
    high: '1000',
    randomValueMaxMode: 'fixed',
    multiArrayCount: '2',
    sameArrayLength: true,
    sharedLengthMin: '1',
    sharedLengthMax: '100',
    multiArrays: [
      { minLength: '1', maxLength: '100', valueMaxMode: 'fixed', low: '1', high: '100' },
      { minLength: '1', maxLength: '100', valueMaxMode: 'fixed', low: '1', high: '100' }
    ],
    arrayExtraCount: '0',
    arrayExtras: [],
    variableCount: '2',
    variables: [
      { low: '1', high: '100' },
      { low: '1', high: '100' }
    ],
    seed: ''
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatorError, setGeneratorError] = useState(null);
  const [generatorMessage, setGeneratorMessage] = useState(null);
  const [generatedAlgorithmCode, setGeneratedAlgorithmCode] = useState(null);

  const {
    register,
    control,
    getValues,
    handleSubmit
  } = useForm({
    resolver: zodResolver(problemSchema),
    defaultValues: {
      startCode: LANGUAGES.map(lang => ({
        language: lang,
        initialCode: ''
      })),
      referenceSolution: LANGUAGES.map(lang => ({
        language: lang,
        completeSolution: ''
      }))
    }
  });

  const { fields: visibleFields, append: appendVisible, remove: removeVisible } =
    useFieldArray({ control, name: 'visibleTestCases' });

  const { fields: hiddenFields, append: appendHidden, remove: removeHidden, replace: replaceHidden } =
    useFieldArray({ control, name: 'hiddenTestCases' });

  const { fields: exampleFields, append: appendExample, remove: removeExample } =
    useFieldArray({ control, name: "explainTestCase" });

  const onSubmit = async (data) => {
    try {
      setIsSubmitting(true);
      setSubmitError(null);
      if (
        data.hiddenTestCases.some(testCase => testCase.generatedByGenerator) &&
        data.referenceSolution[0].completeSolution !== generatedAlgorithmCode
      ) {
        setGeneratorError('The C++ reference solution changed after test generation. Regenerate the hidden cases before submitting.');
        return;
      }

      const payload = {
        ...data,
        hiddenTestCases: data.hiddenTestCases
      };
      await axiosClient.post('/problem/create', payload);
      alert('Problem Created Successfully 🚀');
      navigate('/admin');
    } catch (error) {
      setSubmitError(
        error.response?.data?.message || 'Failed to create problem'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateTestCases = async () => {
    const algorithmCode = getValues('referenceSolution.0.completeSolution');
    if (!algorithmCode?.trim()) {
      setGeneratorError('Enter the C++ reference solution before generating test cases.');
      setGeneratorMessage(null);
      return;
    }

    const config = {
      count: Number(generatorConfig.count),
      seed: generatorConfig.seed.trim() === '' ? null : Number(generatorConfig.seed)
    };
    if (generatorType === 'Array') {
      config.mode = generatorMode;
      if (generatorMode === 'multiple-random') {
        config.arrayCount = Number(generatorConfig.multiArrayCount);
        config.sameLength = generatorConfig.sameArrayLength;
        if (generatorConfig.sameArrayLength) {
          config.sharedLengthMin = Number(generatorConfig.sharedLengthMin);
          config.sharedLengthMax = Number(generatorConfig.sharedLengthMax);
        }
        config.arrays = generatorConfig.multiArrays
          .slice(0, Number(generatorConfig.multiArrayCount))
          .map(array => ({
            ...(generatorConfig.sameArrayLength
              ? {}
              : {
                  minLength: Number(array.minLength),
                  maxLength: Number(array.maxLength)
                }),
              valueMaxMode: array.valueMaxMode,
              ...(array.valueMaxMode === 'fixed'
                ? { low: Number(array.low), high: Number(array.high) }
                : {})
          }));
      } else {
        config.n = Number(generatorConfig.n);
        if (generatorMode === 'random') {
          config.valueMaxMode = generatorConfig.randomValueMaxMode;
          if (generatorConfig.randomValueMaxMode === 'fixed') {
            config.low = Number(generatorConfig.low);
            config.high = Number(generatorConfig.high);
          }
        }
        config.extraVariables = generatorConfig.arrayExtras.map(variable => ({
          low: Number(variable.low),
          high: Number(variable.high)
        }));
      }
    } else {
      config.variableCount = Number(generatorConfig.variableCount);
      config.variables = generatorConfig.variables.map(variable => ({
        low: Number(variable.low),
        high: Number(variable.high)
      }));
    }

    const existingCases = getValues('hiddenTestCases') || [];
    replaceHidden(existingCases.filter(testCase => !testCase.generatedByGenerator));
    setGeneratedAlgorithmCode(null);
    setIsGenerating(true);
    setGeneratorError(null);
    setGeneratorMessage(null);
    try {
      const response = await axiosClient.post('/problem/generate-test-cases', {
        generator: generatorType,
        config,
        algorithmCode
      });
      const cases = response.data?.cases;
      if (!Array.isArray(cases) || cases.length === 0) {
        throw new Error('The generator returned no test cases.');
      }

      const currentCases = getValues('hiddenTestCases') || [];
      const manualCases = currentCases.filter(testCase => !testCase.generatedByGenerator);
      replaceHidden([
        ...manualCases,
        ...cases.map(testCase => ({ ...testCase, generatedByGenerator: true }))
      ]);
      setGeneratedAlgorithmCode(algorithmCode);
      setGeneratorMessage(
        `Generated ${cases.length} hidden test case${cases.length === 1 ? '' : 's'}. Review them in the Hidden Test Cases section.`
      );
    } catch (error) {
      setGeneratorError(
        error.response?.data?.message || error.message || 'Failed to generate test cases.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#1a1a1a] text-gray-900 dark:text-gray-100 p-10">
      <div className="max-w-6xl mx-auto space-y-8">

        <h1 className="text-4xl font-bold text-center text-cyan-700 dark:text-cyan-400 tracking-wide">
          Create New Problem
        </h1>

        <div className="flex flex-col items-center gap-2 -mt-4">
          <a
            href="#test-case-generator"
            className="inline-flex items-center rounded-lg bg-cyan-700 px-5 py-3 font-semibold text-white transition-colors hover:bg-cyan-800"
          >
            Go to Test Case Generator
          </a>
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Add your C++ reference solution, then use the generator to create hidden cases.
          </p>
        </div>

        {submitError && (
          <div className="bg-red-500/20 border border-red-500 p-4 rounded-lg">
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">

          {/* ---------------- Basic Info ---------------- */}
          <div className="bg-white dark:bg-[#262626] p-6 rounded-xl border border-gray-200 dark:border-[#2f2f2f] space-y-4">
            <h2 className="text-xl font-semibold text-cyan-700 dark:text-cyan-300">
              Basic Information
            </h2>

            <input
              {...register('title')}
              placeholder="Problem Title"
              className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f] text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
            />

            <textarea
              {...register('description')}
              placeholder="Problem Description"
              rows={5}
              className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f] text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
            />

            <div className="flex gap-4">
              <select
                {...register('difficulty')}
                className="flex-1 p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-yellow-500"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>

              <select
                {...register('tags')}
                className="flex-1 p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-yellow-500"
              >
                <option value="Array">Array</option>
                <option value="LinkList">Linked List</option>
                <option value="Graph">Graph</option>
                <option value="DP">DP</option>
                <option value="Math">Math</option>
              </select>
            </div>
            {/* ---------------- Examples ---------------- */}
            <div className="bg-white dark:bg-[#262626] p-6 rounded-xl border border-gray-200 dark:border-[#2f2f2f] space-y-6">

              <h2 className="text-xl font-semibold text-cyan-700 dark:text-cyan-300">
                Example Test Cases
              </h2>

              <button
                type="button"
                onClick={() =>
                  appendExample({
                    input: "",
                    output: "",
                    explanation: ""
                  })
                }
                className="mb-3 px-4 py-2 bg-green-500 hover:bg-green-600 rounded-lg"
              >
                Add Example
              </button>

              {exampleFields.map((field, index) => (
                <div key={field.id} className="bg-gray-50 dark:bg-[#1a1a1a] p-4 rounded-lg mb-4 border border-gray-300 dark:border-[#2f2f2f]">

                  {!collapsedExample[index] && (
                    <div className="space-y-2">

                      <textarea
                        {...register(`explainTestCase.${index}.input`)}
                        placeholder="Input Example"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg font-mono text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <textarea
                        {...register(`explainTestCase.${index}.output`)}
                        placeholder="Output Example"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg font-mono text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <textarea
                        {...register(`explainTestCase.${index}.explanation`)}
                        placeholder="Explanation"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <div className="flex gap-3 mt-2">

                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedExample(prev => ({
                              ...prev,
                              [index]: true
                            }))
                          }
                          className="px-3 py-1 bg-green-500 rounded"
                        >
                          OK
                        </button>

                        <button
                          type="button"
                          onClick={() => removeExample(index)}
                          className="px-3 py-1 bg-red-500 rounded"
                        >
                          Delete
                        </button>

                      </div>

                    </div>
                  )}

                  {collapsedExample[index] && (
                    <div className="flex justify-between items-center">

                      <span className="text-gray-400">
                        Example Test Case #{index + 1}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedExample(prev => ({
                            ...prev,
                            [index]: false
                          }))
                        }
                        className="text-cyan-400"
                      >
                        Edit
                      </button>

                    </div>
                  )}

                </div>
              ))}

            </div>


          </div>

          {/* ---------------- Test Cases ---------------- */}
          <div className="bg-white dark:bg-[#262626] p-6 rounded-xl border border-gray-200 dark:border-[#2f2f2f] space-y-6">
            <h2 className="text-xl font-semibold text-cyan-700 dark:text-cyan-300">
              Test Cases
            </h2>

            {/* Visible */}
            <div>
              <button
                type="button"
                onClick={() =>
                  appendVisible({ input: '', output: '', explanation: '', collapsed: false })
                }
                className="mb-3 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg"
              >
                Add Visible Case
              </button>

              {visibleFields.map((field, index) => (
                <div key={field.id} className="bg-gray-50 dark:bg-[#1a1a1a] p-4 rounded-lg mb-4 border border-gray-300 dark:border-[#2f2f2f]">

                  {!collapsedVisible[index] && (
                    <div className="space-y-2">

                      <textarea
                        {...register(`visibleTestCases.${index}.input`)}
                        placeholder="Input"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg font-mono text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <textarea
                        {...register(`visibleTestCases.${index}.output`)}
                        placeholder="Output"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg font-mono text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <textarea
                        {...register(`visibleTestCases.${index}.explanation`)}
                        placeholder="Explanation"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <div className="flex gap-3 mt-2">

                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedVisible(prev => ({
                              ...prev,
                              [index]: true
                            }))
                          }
                          className="px-3 py-1 bg-green-500 rounded"
                        >
                          OK
                        </button>

                        <button
                          type="button"
                          onClick={() => removeVisible(index)}
                          className="px-3 py-1 bg-red-500 rounded"
                        >
                          Delete
                        </button>

                      </div>

                    </div>
                  )}

                  {collapsedVisible[index] && (
                    <div className="flex justify-between items-center">

                      <span className="text-gray-400">
                        Visible Test Case #{index + 1}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedVisible(prev => ({
                            ...prev,
                            [index]: false
                          }))
                        }
                        className="text-cyan-400"
                      >
                        Edit
                      </button>

                    </div>
                  )}

                </div>
              ))}




            </div>

            {/* Hidden */}
            <div>

              <button
                type="button"
                onClick={() =>
                  appendHidden({ input: '', output: '', collapsed: false })
                }
                className="mb-3 px-4 py-2 bg-purple-500 hover:bg-purple-600 rounded-lg"
              >
                Add Hidden Case
              </button>

              {hiddenFields.map((field, index) => (
                <div key={field.id} className="bg-gray-50 dark:bg-[#1a1a1a] p-4 rounded-lg mb-4 border border-gray-300 dark:border-[#2f2f2f]">

                  {!collapsedHidden[index] && (
                    <div className="space-y-2">

                      <textarea
                        {...register(`hiddenTestCases.${index}.input`)}
                        placeholder="Input"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg font-mono text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <textarea
                        {...register(`hiddenTestCases.${index}.output`)}
                        placeholder="Output"
                        className="w-full p-2 bg-gray-100 dark:bg-[#2a2a2a] border border-gray-300 dark:border-[#2f2f2f] rounded-lg font-mono text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                      />

                      <div className="flex gap-3 mt-2">

                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedHidden(prev => ({
                              ...prev,
                              [index]: true
                            }))
                          }
                          className="px-3 py-1 bg-green-500 rounded"
                        >
                          OK
                        </button>

                        <button
                          type="button"
                          onClick={() => removeHidden(index)}
                          className="px-3 py-1 bg-red-500 rounded"
                        >
                          Delete
                        </button>

                      </div>

                    </div>
                  )}

                  {collapsedHidden[index] && (
                    <div className="flex justify-between">

                      <span className="text-gray-400">
                        {field.generatedByGenerator ? 'Generated Hidden Test Case' : 'Hidden Test Case'} #{index + 1}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedHidden(prev => ({
                            ...prev,
                            [index]: false
                          }))
                        }
                        className="text-cyan-400"
                      >
                        Edit
                      </button>

                    </div>
                  )}

                </div>
              ))}

            </div>
          </div>

          {/* ---------------- Code Section ---------------- */}
          <div className="bg-white dark:bg-[#262626] p-6 rounded-xl border border-gray-200 dark:border-[#2f2f2f] space-y-6">

            <h2 className="text-xl font-semibold text-cyan-700 dark:text-cyan-300">
              Code Templates & Reference Solutions
            </h2>

            {LANGUAGES.map((lang, index) => (
              <div key={lang} className="space-y-3">

                <h3 className="text-lg font-medium text-purple-600 dark:text-purple-400">
                  {lang}
                </h3>

                <div className="grid md:grid-cols-2 gap-4">

                  <textarea
                    {...register(`startCode.${index}.initialCode`)}
                    placeholder="Initial Code Template"
                    rows={10}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg font-mono border border-gray-300 dark:border-[#2f2f2f] text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                  />

                  <textarea
                    {...register(`referenceSolution.${index}.completeSolution`)}
                    placeholder="Reference Solution"
                    rows={10}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg font-mono border border-gray-300 dark:border-[#2f2f2f] text-gray-800 dark:text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-500"
                  />

                </div>

              </div>
            ))}

          </div>

          {/* ---------------- Test Case Generator ---------------- */}
          <div
            id="test-case-generator"
            className="scroll-mt-6 bg-white dark:bg-[#262626] p-6 rounded-xl border border-cyan-700 dark:border-cyan-500 space-y-4"
          >
            <h2 className="text-xl font-semibold text-cyan-700 dark:text-cyan-300">
              Generate Hidden Test Cases
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              <label className="space-y-2">
                <span className="block text-sm text-gray-600 dark:text-gray-300">Generator</span>
                <select
                  value={generatorType}
                  onChange={event => setGeneratorType(event.target.value)}
                  disabled={isGenerating}
                  className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                >
                  <option value="Array">Array</option>
                  <option value="Variables">Variables</option>
                </select>
              </label>
              {generatorType === 'Array' && (
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Array pattern</span>
                  <select
                    value={generatorMode}
                    onChange={event => setGeneratorMode(event.target.value)}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  >
                    <option value="random">Random values</option>
                    <option value="permutation-zero">Permutation from zero</option>
                    <option value="permutation-one">Permutation from one</option>
                    <option value="single-outlier">Single outlier</option>
                    <option value="multiple-random">Multiple random arrays</option>
                  </select>
                </label>
              )}
            </div>

            {generatorType === 'Array' && (generatorMode === 'multiple-random' ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Number of cases</span>
                  <input
                    type="number"
                    min="1"
                    max="25"
                    value={generatorConfig.count}
                    onChange={event => setGeneratorConfig(previous => ({
                      ...previous,
                      count: event.target.value
                    }))}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Number of arrays (2-10)</span>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    value={generatorConfig.multiArrayCount}
                    onChange={event => {
                      const count = Math.floor(Math.max(2, Math.min(10, Number(event.target.value) || 2)));
                      setGeneratorConfig(previous => ({
                        ...previous,
                        multiArrayCount: String(count),
                        multiArrays: Array.from({ length: count }, (_, index) =>
                          previous.multiArrays[index] || {
                            minLength: '1',
                            maxLength: '100',
                            valueMaxMode: 'fixed',
                            low: '1',
                            high: '100'
                          }
                        )
                      }));
                    }}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Array lengths</span>
                  <select
                    value={generatorConfig.sameArrayLength ? 'same' : 'different'}
                    onChange={event => setGeneratorConfig(previous => ({
                      ...previous,
                      sameArrayLength: event.target.value === 'same'
                    }))}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  >
                    <option value="same">Same length</option>
                    <option value="different">Different lengths</option>
                  </select>
                </label>
                {generatorConfig.sameArrayLength && ['sharedLengthMin', 'sharedLengthMax'].map((name) => (
                  <label key={name} className="space-y-2">
                    <span className="block text-sm text-gray-600 dark:text-gray-300">
                      {name === 'sharedLengthMin' ? 'Minimum length' : 'Maximum length'}
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="100001"
                      value={generatorConfig[name]}
                      onChange={event => setGeneratorConfig(previous => ({
                        ...previous,
                        [name]: event.target.value
                      }))}
                      disabled={isGenerating}
                      className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                    />
                  </label>
                ))}
                {generatorConfig.multiArrays.slice(0, Number(generatorConfig.multiArrayCount)).map((array, index) => (
                  <div key={`multi-array-${index}`} className="grid grid-cols-2 gap-3 p-3 rounded-lg border border-gray-300 dark:border-[#3a3a3a]">
                    <h3 className="col-span-2 font-medium text-cyan-700 dark:text-cyan-300">
                      Array {index + 1}
                    </h3>
                    <label className="col-span-2 space-y-2">
                      <span className="block text-sm text-gray-600 dark:text-gray-300">Maximum value</span>
                      <select
                        value={array.valueMaxMode}
                        onChange={event => setGeneratorConfig(previous => ({
                          ...previous,
                          multiArrays: previous.multiArrays.map((item, arrayIndex) =>
                            arrayIndex === index
                              ? { ...item, valueMaxMode: event.target.value }
                              : item
                          )
                        }))}
                        disabled={isGenerating}
                        className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                      >
                        <option value="fixed">Fixed value range</option>
                        <option value="array-length">Up to this array's length</option>
                      </select>
                    </label>
                    {!generatorConfig.sameArrayLength && ['minLength', 'maxLength'].map((name) => (
                      <label key={name} className="space-y-2">
                        <span className="block text-sm text-gray-600 dark:text-gray-300">
                          {name === 'minLength' ? 'Minimum length' : 'Maximum length'}
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="100001"
                          value={array[name]}
                          onChange={event => setGeneratorConfig(previous => ({
                            ...previous,
                            multiArrays: previous.multiArrays.map((item, arrayIndex) =>
                              arrayIndex === index ? { ...item, [name]: event.target.value } : item
                            )
                          }))}
                          disabled={isGenerating}
                          className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                        />
                      </label>
                    ))}
                    {array.valueMaxMode === 'fixed' ? (
                      ['low', 'high'].map((name) => (
                        <label key={name} className="space-y-2">
                          <span className="block text-sm text-gray-600 dark:text-gray-300">
                            {name === 'low' ? 'Minimum value' : 'Maximum value'}
                          </span>
                          <input
                            type="number"
                            min="-1000000000"
                            max="1000000000"
                            value={array[name]}
                            onChange={event => setGeneratorConfig(previous => ({
                              ...previous,
                              multiArrays: previous.multiArrays.map((item, arrayIndex) =>
                                arrayIndex === index ? { ...item, [name]: event.target.value } : item
                              )
                            }))}
                            disabled={isGenerating}
                            className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                          />
                        </label>
                      ))
                    ) : (
                      <p className="col-span-2 text-sm text-gray-500 dark:text-gray-400">
                        Values will range from 1 through this array's generated length.
                      </p>
                    )}
                  </div>
                ))}
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Seed (optional)</span>
                  <input
                    type="number"
                    value={generatorConfig.seed}
                    onChange={event => setGeneratorConfig(previous => ({
                      ...previous,
                      seed: event.target.value
                    }))}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  ['count', 'Number of cases', '1', '25'],
                  ['n', 'Maximum array size', '1', '100001']
                ].map(([name, label, min, max]) => (
                  <label key={name} className="space-y-2">
                    <span className="block text-sm text-gray-600 dark:text-gray-300">{label}</span>
                    <input
                      type="number"
                      min={min}
                      max={max}
                      value={generatorConfig[name]}
                      onChange={event => setGeneratorConfig(previous => ({
                        ...previous,
                        [name]: event.target.value
                      }))}
                      disabled={isGenerating}
                      className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                    />
                  </label>
                ))}

                {generatorMode === 'random' && (
                  <label className="space-y-2">
                    <span className="block text-sm text-gray-600 dark:text-gray-300">Maximum value</span>
                    <select
                      value={generatorConfig.randomValueMaxMode}
                      onChange={event => setGeneratorConfig(previous => ({
                        ...previous,
                        randomValueMaxMode: event.target.value
                      }))}
                      disabled={isGenerating}
                      className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                    >
                      <option value="fixed">Fixed value range</option>
                      <option value="array-length">Up to array length (n)</option>
                    </select>
                  </label>
                )}
                {generatorMode === 'random' && generatorConfig.randomValueMaxMode === 'fixed' && ['low', 'high'].map(name => (
                  <label key={name} className="space-y-2">
                    <span className="block text-sm text-gray-600 dark:text-gray-300">
                      {name === 'low' ? 'Minimum value' : 'Maximum value'}
                    </span>
                    <input
                      type="number"
                      min="-1000000000"
                      max="1000000000"
                      value={generatorConfig[name]}
                      onChange={event => setGeneratorConfig(previous => ({
                        ...previous,
                        [name]: event.target.value
                      }))}
                      disabled={isGenerating}
                      className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                    />
                  </label>
                ))}
                {generatorMode === 'random' && generatorConfig.randomValueMaxMode === 'array-length' && (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Values will range from 1 through the generated array length (n).
                  </p>
                )}

                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Number of extra variables (k, l, m...)</span>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={generatorConfig.arrayExtraCount}
                    onChange={event => {
                      const count = Math.floor(Math.max(0, Math.min(10, Number(event.target.value) || 0)));
                      setGeneratorConfig(previous => ({
                        ...previous,
                        arrayExtraCount: String(count),
                        arrayExtras: Array.from({ length: count }, (_, index) =>
                          previous.arrayExtras[index] || { low: '1', high: '100' }
                        )
                      }));
                    }}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
                {generatorConfig.arrayExtras.map((variable, index) => {
                  const variableName = ['k', 'l', 'm', 'p', 'q', 'r', 's', 't', 'u', 'v'][index];
                  return ['low', 'high'].map(bound => (
                    <label key={`array-${index}-${bound}`} className="space-y-2">
                      <span className="block text-sm text-gray-600 dark:text-gray-300">
                        {variableName} {bound === 'low' ? 'minimum' : 'maximum'}
                      </span>
                      <input
                        type="number"
                        min="-1000000000"
                        max="1000000000"
                        value={variable[bound]}
                        onChange={event => setGeneratorConfig(previous => ({
                          ...previous,
                          arrayExtras: previous.arrayExtras.map((item, variableIndex) =>
                            variableIndex === index
                              ? { ...item, [bound]: event.target.value }
                              : item
                          )
                        }))}
                        disabled={isGenerating}
                        className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                      />
                    </label>
                  ));
                })}

                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Seed (optional)</span>
                  <input
                    type="number"
                    value={generatorConfig.seed}
                    onChange={event => setGeneratorConfig(previous => ({
                      ...previous,
                      seed: event.target.value
                    }))}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
              </div>
            ))}

            {generatorType === 'Variables' && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Number of cases</span>
                  <input
                    type="number"
                    min="1"
                    max="25"
                    value={generatorConfig.count}
                    onChange={event => setGeneratorConfig(previous => ({
                      ...previous,
                      count: event.target.value
                    }))}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Number of variables</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={generatorConfig.variableCount}
                    onChange={event => {
                      const count = Math.floor(Math.max(1, Math.min(10, Number(event.target.value) || 1)));
                      setGeneratorConfig(previous => ({
                        ...previous,
                        variableCount: String(count),
                        variables: Array.from({ length: count }, (_, index) =>
                          previous.variables[index] || { low: '1', high: '100' }
                        )
                      }));
                    }}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
                {generatorConfig.variables.map((variable, index) => {
                  const variableName = ['n', 'm', 'l', 'k', 'p', 'q', 'r', 's', 't', 'u'][index];
                  return ['low', 'high'].map(bound => (
                    <label key={`${index}-${bound}`} className="space-y-2">
                      <span className="block text-sm text-gray-600 dark:text-gray-300">
                        {variableName} {bound === 'low' ? 'minimum' : 'maximum'}
                      </span>
                      <input
                        type="number"
                        min="-1000000000"
                        max="1000000000"
                        value={variable[bound]}
                        onChange={event => setGeneratorConfig(previous => ({
                          ...previous,
                          variables: previous.variables.map((item, variableIndex) =>
                            variableIndex === index
                              ? { ...item, [bound]: event.target.value }
                              : item
                          )
                        }))}
                        disabled={isGenerating}
                        className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                      />
                    </label>
                  ));
                })}
                <label className="space-y-2">
                  <span className="block text-sm text-gray-600 dark:text-gray-300">Seed (optional)</span>
                  <input
                    type="number"
                    value={generatorConfig.seed}
                    onChange={event => setGeneratorConfig(previous => ({
                      ...previous,
                      seed: event.target.value
                    }))}
                    disabled={isGenerating}
                    className="w-full p-3 bg-gray-100 dark:bg-[#2a2a2a] rounded-lg border border-gray-300 dark:border-[#2f2f2f]"
                  />
                </label>
              </div>
            )}

            <p className="text-sm text-gray-500 dark:text-gray-400">
              {generatorType === 'Array' && generatorMode === 'multiple-random'
                ? 'Multiple-array inputs put all lengths on the first line, followed by one values line per array. '
                : generatorType === 'Array'
                  ? 'The array generator creates array inputs using the selected pattern. '
                : 'The variable generator creates one whitespace-separated input line in the order n, m, l, k, etc. '}
              The C++ reference solution is compiled and run locally. Generated cases are added to the hidden cases; existing manual hidden cases are kept. Limits: 25 cases, up to 10 arrays per case, each with a maximum length of 100,001, and at most 200,002 generated values total.
            </p>
            {generatorError && (
              <div className="bg-red-500/20 border border-red-500 p-3 rounded-lg" role="alert">
                {generatorError}
              </div>
            )}
            {generatorMessage && (
              <div className="bg-green-500/20 border border-green-500 p-3 rounded-lg" role="status">
                {generatorMessage}
              </div>
            )}
            <button
              type="button"
              onClick={handleGenerateTestCases}
              disabled={isGenerating || isSubmitting}
              className="px-5 py-3 bg-cyan-700 hover:bg-cyan-800 text-white rounded-lg disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isGenerating ? (
                <span className="flex items-center gap-2"><Loader2 className="animate-spin" size={18} />Generating test cases...</span>
              ) : 'Create Test Cases'}
            </button>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting || isGenerating}
            className="w-full py-3 bg-[#2f2f2f] hover:bg-[#3a3a3a] text-white rounded-xl font-semibold text-lg transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                Creating...
              </span>
            ) : (
              'Create Problem'
            )}
          </button>

        </form>
      </div>
    </div>
  )
}

export default CreateProblem;
