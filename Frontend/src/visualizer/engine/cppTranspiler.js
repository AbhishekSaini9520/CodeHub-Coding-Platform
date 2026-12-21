/**
 * Line-preserving C++ to JavaScript Transpiler for Educational Visualizations
 * Each line of C++ code maps to the exact same line in JavaScript.
 */

export function transpileCpp(cppCode) {
  if (typeof cppCode !== 'string' || cppCode.trim() === '') {
    return '';
  }

  const lines = cppCode.split(/\r?\n/);
  const transformedLines = [];
  let hasMain = false;
  let classDepth = 0;
  let classNames = new Set();

  // First pass: collect class names for object instantiation fix
  for (const line of lines) {
    const classMatch = line.match(/^\s*(?:struct|class)\s+([A-Za-z_][A-Za-z0-9_]*)/);
    if (classMatch) classNames.add(classMatch[1]);
  }

  for (let i = 0; i < lines.length; i++) {
    const originalLine = lines[i];
    let line = originalLine;
    const trimmed = line.trim();

    // 1. Preprocessor directives
    if (trimmed.startsWith('#include') || trimmed.startsWith('using namespace')) {
      transformedLines.push('// ' + trimmed);
      continue;
    }

    if (/^(?:(?:std::)?(?:ios_base|ios)::sync_with_stdio|(?:std::)?cin\.tie)\s*\(/.test(trimmed)) {
      transformedLines.push('// ' + trimmed);
      continue;
    }

    // Skip empty lines and comments as-is
    if (!trimmed || trimmed.startsWith('//')) {
      transformedLines.push(line);
      continue;
    }

    // 2. Access modifiers (public:, private:, protected:) → comment out
    if (/^\s*(?:public|private|protected)\s*:\s*$/.test(line)) {
      transformedLines.push('// ' + trimmed);
      continue;
    }

    const guardedInputMatch = trimmed.match(
      /^if\s*\(\s*!\s*\(\s*(?:std::)?cin\s*>>\s*([A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]+\])?)\s*\)\s*\)\s*return\s+[^;]+;\s*$/
    );
    if (guardedInputMatch) {
      const indentation = line.slice(0, line.length - line.trimStart().length);
      transformedLines.push(`${indentation}${guardedInputMatch[1]} = __readInput();`);
      continue;
    }

    // 3. cin >> ... → read tokens supplied by the visualizer
    if (/^(?:std::)?cin\s*>>/.test(trimmed)) {
      const inputExpression = trimmed.replace(/^(?:std::)?cin\s*>>\s*/, '').replace(/;\s*$/, '');
      const targets = inputExpression.split(/\s*>>\s*/).map(target => target.trim()).filter(Boolean);
      if (targets.length > 0) {
        const indentation = line.slice(0, line.length - line.trimStart().length);
        transformedLines.push(
          targets.map(target => `${indentation}${target} = __readInput();`).join('\n')
        );
      } else {
        transformedLines.push('// ' + trimmed);
      }
      continue;
    }

    // Track class / struct nesting
    if (line.match(/^\s*(?:struct|class)\s+[A-Za-z_][A-Za-z0-9_]*[\s\S]*?\{?$/)) {
      classDepth++;
      line = line.replace(/\bstruct\b/, 'class');
    }

    // 4. Constants and pointers
    line = line.replace(/\b(?:unsigned\s+)?long\s+long(?:\s+int)?\b/g, 'long');
    line = line.replace(/\b(?:unsigned\s+)?long\s+int\b/g, 'long');
    line = line.replace(/\bunsigned\s+int\b/g, 'int');
    line = line.replace(/\bnullptr\b/g, 'null');
    line = line.replace(/\bNULL\b/g, 'null');
    line = line.replace(/->/g, '.');

    // 5. Methods: .size() -> .length, .push_back -> .push, .pop_back -> .pop
    line = line.replace(/\.size\(\)/g, '.length');
    line = line.replace(/\.push_back\(/g, '.push(');
    line = line.replace(/\.pop_back\(\)/g, '.pop()');
    line = line.replace(/\.front\(\)/g, '[0]');
    line = line.replace(/\.back\(\)/g, '[this.length - 1]');
    line = line.replace(/\.empty\(\)/g, '.length === 0');
    line = line.replace(
      /\(\s*(?:int|long(?:\s+long)?|short|char|float|double)\s*\)\s*([A-Za-z_][A-Za-z0-9_]*(?:(?:\.[A-Za-z_][A-Za-z0-9_]*)|(?:\([^()]*\))|(?:\[[^\]]*\]))*)/g,
      'Number($1)'
    );

    // 6. Common iterator-based algorithms
    line = line.replace(
      /\*(?:std::)?max_element\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g,
      'Math.max(...$1)'
    );
    line = line.replace(
      /\*(?:std::)?min_element\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g,
      'Math.min(...$1)'
    );
    line = line.replace(
      /(?:std::)?sort\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)\s*;/g,
      '$1.sort((a, b) => a - b);'
    );

    // 7. cout << ... << endl;
    if (trimmed.startsWith('cout') || line.includes('cout')) {
      line = transformCout(line);
    }

    // 8. swap(a, b) -> [a, b] = [b, a]
    line = line.replace(/\bswap\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)\s*;/g, '[$1, $2] = [$2, $1];');

    // 9. Math functions and integer division
    line = line.replace(/\babs\s*\(/g, 'Math.abs(');
    line = line.replace(/(?<!\.)\bmax\s*\(/g, 'Math.max(');
    line = line.replace(/(?<!\.)\bmin\s*\(/g, 'Math.min(');
    line = line.replace(/\bsqrt\s*\(/g, 'Math.sqrt(');
    line = line.replace(/\bpow\s*\(/g, 'Math.pow(');
    line = line.replace(
      /(\b[A-Za-z_][A-Za-z0-9_]*\s*\+\s*)\(([^()]+)\)\s*\/\s*([0-9A-Za-z_]+)/g,
      (_, prefix, numerator, denominator) => `${prefix}Math.floor((${numerator}) / (${denominator}))`
    );
    // integer division: a / b with explicit cast or known int context
    if (!line.includes('Math.floor(')) {
      line = line.replace(/=\s*([^;=<>!]+?)\s*\/\s*([0-9a-zA-Z_\.\(\)]+)\s*;/g, (m, g1, g2) => {
        // Only apply Math.floor if it looks like integer division (not float ops)
        if (!g1.includes('.') && !g2.includes('.')) {
          return `= Math.floor((${g1.trim()}) / (${g2.trim()}));`;
        }
        return m;
      });
    }

    // 10. Constructor syntax: Node(int v) : val(v), next(nullptr) {}
    const ctorInitMatch = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\((.*?)\)\s*:\s*(.*?)\s*\{/);
    if (ctorInitMatch && /^[A-Z]/.test(ctorInitMatch[1].trim())) {
      const params = cleanParams(ctorInitMatch[2]);
      const initializers = ctorInitMatch[3].split(',').map(item => {
        const m = item.trim().match(/^([A-Za-z0-9_]+)\s*\((.*?)\)$/);
        if (m) {
          const val = m[2].trim() === 'nullptr' || m[2].trim() === 'NULL' ? 'null' : m[2].trim();
          return `this.${m[1]} = ${val};`;
        }
        return '';
      }).filter(Boolean).join(' ');
      line = `  constructor(${params}) { ${initializers} }`;
      transformedLines.push(line);
      continue;
    }

    // 11. Class/struct field declarations inside class body → comment out
    if (classDepth > 0) {
      // Field: type varName; or type varName = value; (but not function-looking lines)
      if (
        !trimmed.includes('(') &&
        line.match(/^\s*(?:int|double|float|bool|string|char|long|short|unsigned|[A-Z][A-Za-z0-9_]*\*?)\s+[A-Za-z_][A-Za-z0-9_]*\s*(?:=\s*[^;]+)?\s*;/)
      ) {
        transformedLines.push('// ' + trimmed);
        continue;
      }
    }

    // 12. Class method declarations (inside class): returnType funcName(params) { → funcName(params) {
    if (classDepth > 0) {
      const methodMatch = line.match(/^\s*(?:(?:static|virtual|inline|const|explicit|friend)\s+)*(?:void|int|double|float|bool|string|long|auto|char|short|unsigned|[A-Za-z_][A-Za-z0-9_]*(?:\s*[*&])?(?:\s*<[^>]*>)?)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:const\s*)?\{/);
      if (methodMatch) {
        const methodName = methodMatch[1];
        const params = cleanParams(methodMatch[2]);
        line = line.replace(
          /^\s*(?:(?:static|virtual|inline|const|explicit|friend)\s+)*(?:void|int|double|float|bool|string|long|auto|char|short|unsigned|[A-Za-z_][A-Za-z0-9_]*(?:\s*[*&])?(?:\s*<[^>]*>)?)\s+[A-Za-z_][A-Za-z0-9_]*\s*\([^)]*\)\s*(?:const\s*)?\{/,
          `  ${methodName}(${params}) {`
        );
      }
    }

    // 13. Top-level functions: returnType funcName(params) { → function funcName(params) {
    if (classDepth === 0) {
      const funcMatch = line.match(/^\s*(?:void|int|double|float|bool|string|long|auto|char|Node\*?|[A-Za-z_][A-Za-z0-9_]*\*?)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/);
      if (funcMatch) {
        const funcName = funcMatch[1];
        if (funcName === 'main') hasMain = true;
        const params = cleanParams(funcMatch[2]);
        line = line.replace(
          /^\s*(?:void|int|double|float|bool|string|long|auto|char|Node\*?|[A-Za-z_][A-Za-z0-9_]*\*?)\s+[A-Za-z_][A-Za-z0-9_]*\s*\([^)]*\)\s*\{/,
          `function ${funcName}(${params}) {`
        );
      }
    }

    // 14. For loops with typed variables:
    line = line.replace(/for\s*\(\s*(?:int|size_t|auto|double|long)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/g, 'for (let $1 =');
    line = line.replace(/for\s*\(\s*(?:auto|int|double|string)\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z0-9_\.\[\]]+)\s*\)/g, 'for (let $1 of $2)');

    // 15. Vector declarations:
    line = line.replace(/\bvector\s*<\s*[^>]+>\s*&?\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*\{([^}]*)\}\s*;/g, 'var $1 = [$2];');
    line = line.replace(/\bvector\s*<\s*[^>]+>\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(([^,]+),\s*([^)]+)\)\s*;/g, 'var $1 = new Array(parseInt($2)).fill($3);');
    line = line.replace(/\bvector\s*<\s*[^>]+>\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]+)\)\s*;/g, 'var $1 = new Array(parseInt($2)).fill(0);');
    line = line.replace(/\bvector\s*<\s*[^>]+>\s*&?\s*([A-Za-z_][A-Za-z0-9_]*)\s*;/g, 'var $1 = [];');

    // 16. Array declarations: int arr[] = {...} or int arr[N]
    line = line.replace(/(?:int|double|float|bool|string|char)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]*)\}\s*;/g, 'var $1 = [$2];');
    line = line.replace(/(?:int|double|float|bool|string|char)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*([^\]]+)\s*\]\s*;/g, 'var $1 = new Array($2).fill(0);');

    // 17. Pointer variable declarations: Node* varName = ...
    line = line.replace(/\b[A-Za-z_][A-Za-z0-9_]*\*\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/g, 'var $1 =');
    line = line.replace(/\b[A-Za-z_][A-Za-z0-9_]*\*\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/g, 'var $1 = null;');

    // 18. Uninitialized primitive declarations with multiple variables
    line = line.replace(
      /\b(?:int|double|float|bool|string|char|long|short|unsigned)\s+([A-Za-z_][A-Za-z0-9_]*(?:\s*,\s*[A-Za-z_][A-Za-z0-9_]*)+)\s*;/g,
      (_, names) => `var ${names.split(',').map(name => `${name.trim()} = 0`).join(', ')};`
    );

    // 19. Primitive variable declarations: int x = ...
    line = line.replace(/\b(?:int|double|float|bool|string|char|long|short|unsigned)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/g, 'var $1 =');

    // 20. Object instantiation: ClassName varName; → var varName = new ClassName();
    for (const cls of classNames) {
      const objDeclRegex = new RegExp(`\\b${cls}\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*;`, 'g');
      line = line.replace(objDeclRegex, `var $1 = new ${cls}();`);
    }

    // 21. Uninitialized primitives outside class
    if (classDepth === 0) {
      line = line.replace(/\b(?:int|double|float|bool|string|char|long|short)\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/g, 'var $1 = 0;');
    }

    // 22. Check closing brace for class/struct
    if (classDepth > 0 && (trimmed === '};' || trimmed === '}')) {
      if (trimmed === '};') {
        classDepth = Math.max(0, classDepth - 1);
      }
    }

    // 23. Remove return type from return 0; in main (it's fine as-is)
    // 24. Remove trailing semicolons from closing braces: }; -> }
    if (trimmed === '};') {
      line = line.replace('};', '}');
    }

    transformedLines.push(line);
  }

  if (hasMain) {
    transformedLines.push('if (typeof main === "function") { main(); }');
  }

  return transformedLines.join('\n');
}

function cleanParams(paramsStr) {
  if (!paramsStr || !paramsStr.trim()) return '';
  return paramsStr.split(',')
    .map(p => {
      // Remove type qualifiers: int, const, &, *, vector<int>, etc.
      let param = p.trim();
      // Remove trailing & or * and type prefix
      param = param.replace(/\bconst\s+/g, '');
      param = param.replace(/\bvector\s*<[^>]+>\s*/g, '');
      // Split on whitespace and take last token (the variable name)
      const parts = param.split(/\s+/);
      const name = parts[parts.length - 1].replace(/[*&\[\]]/g, '').trim();
      return name;
    })
    .filter(Boolean)
    .join(', ');
}

function transformCout(line) {
  const coutIdx = line.indexOf('cout');
  if (coutIdx === -1) return line;

  const prefix = line.slice(0, coutIdx);
  let rest = line.slice(coutIdx + 4).trim();

  if (!rest.startsWith('<<')) return line;

  const segments = [];
  let current = '';
  let inQuote = false;
  let quoteChar = '';

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if ((ch === '"' || ch === "'") && rest[i - 1] !== '\\') {
      if (!inQuote) {
        inQuote = true;
        quoteChar = ch;
      } else if (quoteChar === ch) {
        inQuote = false;
      }
    }

    if (!inQuote && ch === '<' && rest[i + 1] === '<') {
      if (current.trim()) segments.push(current.trim());
      current = '';
      i++;
      continue;
    }

    if (!inQuote && ch === ';') {
      break;
    }

    current += ch;
  }
  if (current.trim()) segments.push(current.trim());

  const logArgs = segments
    .filter(s => s !== 'endl' && s !== "'\\n'" && s !== '"\\n"' && s !== "'\\n'")
    .map(s => s === 'nullptr' ? 'null' : s)
    .join(', ');

  return `${prefix}console.log(${logArgs});`;
}
