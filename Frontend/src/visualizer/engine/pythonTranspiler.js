/**
 * Line-preserving Python to JavaScript Transpiler for Educational Visualizations
 * Each line of Python code maps to the exact same line in JavaScript.
 */

export function transpilePython(pythonCode) {
  if (typeof pythonCode !== 'string' || pythonCode.trim() === '') {
    return '';
  }

  const rawLines = pythonCode.split(/\r?\n/);
  const indentStack = [0];
  const declaredClasses = new Set();
  const knownFunctions = new Set();

  // First pass: detect classes and functions
  for (const line of rawLines) {
    const classMatch = line.match(/^\s*class\s+([A-Za-z_][A-Za-z0-9_]*)/);
    if (classMatch) declaredClasses.add(classMatch[1]);
    const funcMatch = line.match(/^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)/);
    if (funcMatch) knownFunctions.add(funcMatch[1]);
  }

  const transformedLines = [];

  for (let i = 0; i < rawLines.length; i++) {
    const originalLine = rawLines[i];
    const trimmed = originalLine.trim();

    // Preserve blank lines or pure comments
    if (!trimmed || trimmed.startsWith('#')) {
      transformedLines.push(originalLine.startsWith('#') ? '//' + originalLine.slice(1) : '');
      continue;
    }

    // Determine current line indentation
    const indentMatch = originalLine.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1].length : 0;
    let closingBraces = '';

    // Handle indentation decrease
    while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
      indentStack.pop();
      closingBraces += '} ';
    }

    let lineContent = trimmed;

    // Handle inline comments: replace # with // (outside of quotes)
    lineContent = transformComments(lineContent);

    // Python constants
    lineContent = lineContent
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\bNone\b/g, 'null');

    // Python logic operators
    lineContent = lineContent
      .replace(/\bnot\s+/g, '!')
      .replace(/\s+and\s+/g, ' && ')
      .replace(/\s+or\s+/g, ' || ')
      .replace(/\s+is\s+null\b/g, ' === null')
      .replace(/\s+is\s+not\s+null\b/g, ' !== null');

    // Integer division: a // b -> Math.floor((a) / (b))
    lineContent = lineContent.replace(/(\([^)]+\)|[a-zA-Z0-9_\.\[\]]+)\s*\/\/\s*(\([^)]+\)|[a-zA-Z0-9_\.\[\]]+)/g, 'Math.floor(($1) / ($2))');

    // len(x) -> x.length
    lineContent = lineContent.replace(/\blen\(([^)]+)\)/g, '($1).length');

    // append -> push
    lineContent = lineContent.replace(/\.append\(/g, '.push(');

    // Class instantiation without new: Node(...) -> new Node(...)
    for (const cls of declaredClasses) {
      const clsRegex = new RegExp(`(?<!new\\s+)\\b${cls}\\s*\\(`, 'g');
      lineContent = lineContent.replace(clsRegex, `new ${cls}(`);
    }

    // Replace self. with this.
    lineContent = lineContent.replace(/\bself\./g, 'this.');

    // 1. def __init__(self, ...):
    if (lineContent.startsWith('def __init__(')) {
      const paramStr = lineContent.slice('def __init__('.length, lineContent.lastIndexOf(')'));
      const cleanedParams = paramStr.split(',')
        .map(p => p.trim())
        .filter(p => p && p !== 'self')
        .join(', ');
      lineContent = `constructor(${cleanedParams}) {`;
      indentStack.push(indent + 4);
    }
    // 2. def func_name(...):
    else if (lineContent.startsWith('def ') && lineContent.includes(':')) {
      const defMatch = lineContent.match(/^def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\((.*?)\):/);
      if (defMatch) {
        const name = defMatch[1];
        const params = defMatch[2].split(',')
          .map(p => p.trim())
          .filter(p => p && p !== 'self')
          .join(', ');
        lineContent = `function ${name}(${params}) {`;
        indentStack.push(indent + 4);
      }
    }
    // 3. class Name:
    else if (lineContent.startsWith('class ') && lineContent.includes(':')) {
      const classMatch = lineContent.match(/^class\s+([A-Za-z_][A-Za-z0-9_]*)/);
      if (classMatch) {
        lineContent = `class ${classMatch[1]} {`;
        indentStack.push(indent + 4);
      }
    }
    // 4. for var in range(...):
    else if (lineContent.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+range\((.*?)\):/)) {
      const forMatch = lineContent.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+range\((.*?)\):/);
      const varName = forMatch[1];
      const args = splitTopLevel(forMatch[2], ',');
      if (args.length === 1) {
        lineContent = `for (let ${varName} = 0; ${varName} < ${args[0].trim()}; ${varName}++) {`;
      } else if (args.length === 2) {
        lineContent = `for (let ${varName} = ${args[0].trim()}; ${varName} < ${args[1].trim()}; ${varName}++) {`;
      } else if (args.length === 3) {
        const step = args[2].trim();
        const op = step.startsWith('-') ? '>' : '<';
        lineContent = `for (let ${varName} = ${args[0].trim()}; ${varName} ${op} ${args[1].trim()}; ${varName} += ${step}) {`;
      }
      indentStack.push(indent + 4);
    }
    // 5. for var in iterable:
    else if (lineContent.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+(.*?):/)) {
      const forOfMatch = lineContent.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+(.*?):/);
      lineContent = `for (let ${forOfMatch[1]} of ${forOfMatch[2].trim()}) {`;
      indentStack.push(indent + 4);
    }
    // 6. while condition:
    else if (lineContent.startsWith('while ') && lineContent.endsWith(':')) {
      const cond = lineContent.slice(6, -1).trim();
      lineContent = `while (${cond}) {`;
      indentStack.push(indent + 4);
    }
    // 7. elif condition:
    else if (lineContent.startsWith('elif ') && lineContent.endsWith(':')) {
      const cond = lineContent.slice(5, -1).trim();
      const prefix = closingBraces ? closingBraces : '} ';
      lineContent = `${prefix}else if (${cond}) {`;
      closingBraces = '';
      indentStack.push(indent + 4);
    }
    // 8. else:
    else if (lineContent === 'else:') {
      const prefix = closingBraces ? closingBraces : '} ';
      lineContent = `${prefix}else {`;
      closingBraces = '';
      indentStack.push(indent + 4);
    }
    // 9. if condition:
    else if (lineContent.startsWith('if ') && lineContent.endsWith(':')) {
      const cond = lineContent.slice(3, -1).trim();
      lineContent = `if (${cond}) {`;
      indentStack.push(indent + 4);
    }
    // 10. print(...)
    else if (lineContent.startsWith('print(')) {
      lineContent = 'console.log(' + lineContent.slice(6);
      if (!lineContent.endsWith(';')) lineContent += ';';
    }
    // 11. return
    else if (lineContent.startsWith('return ') || lineContent === 'return') {
      if (!lineContent.endsWith(';')) lineContent += ';';
    }
    // 12. Swap or multiple assignments: a, b = b, a
    else if (lineContent.includes('=') && !lineContent.startsWith('if') && !lineContent.startsWith('while')) {
      const eqIdx = lineContent.indexOf('=');
      const leftPart = lineContent.slice(0, eqIdx).trim();
      const rightPart = lineContent.slice(eqIdx + 1).trim();

      // Check if left and right are comma separated (swap or unpacking)
      if (leftPart.includes(',') && rightPart.includes(',')) {
        lineContent = `[${leftPart}] = [${rightPart}];`;
      } else if (
        !lineContent.startsWith('this.') &&
        !lineContent.includes('[') &&
        !lineContent.startsWith('let ') &&
        !lineContent.startsWith('var ') &&
        /^[A-Za-z_][A-Za-z0-9_]*$/.test(leftPart)
      ) {
        lineContent = `var ${leftPart} = ${rightPart};`;
      } else {
        if (!lineContent.endsWith(';')) lineContent += ';';
      }
    } else {
      if (!lineContent.endsWith(';') && !lineContent.endsWith('{') && !lineContent.endsWith('}')) {
        lineContent += ';';
      }
    }

    transformedLines.push(closingBraces + lineContent);
  }

  // Close any unclosed braces at the end
  let endBraces = '';
  while (indentStack.length > 1) {
    indentStack.pop();
    endBraces += '} ';
  }
  if (endBraces) {
    transformedLines.push(endBraces);
  }

  return transformedLines.join('\n');
}

function transformComments(str) {
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let result = '';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDoubleQuote) inSingleQuote = !inSingleQuote;
    else if (ch === '"' && !inSingleQuote) inDoubleQuote = !inDoubleQuote;
    else if (ch === '#' && !inSingleQuote && !inDoubleQuote) {
      result += '//' + str.slice(i + 1);
      break;
    }
    result += ch;
  }
  return result;
}

function splitTopLevel(str, delimiter) {
  const result = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;

    if (ch === delimiter && depth === 0) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) result.push(current);
  return result;
}
