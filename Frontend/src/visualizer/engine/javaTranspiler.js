/**
 * Line-preserving Java to JavaScript Transpiler for Educational Visualizations
 * Each line of Java code maps to the exact same line in JavaScript.
 */

export function transpileJava(javaCode) {
  if (typeof javaCode !== 'string' || javaCode.trim() === '') {
    return '';
  }

  const lines = javaCode.split(/\r?\n/);
  const transformedLines = [];
  let hasMain = false;
  let mainClassDepth = 0;
  let insideMainClass = false;
  let mainClassClosingLine = -1;
  let currentClassDepth = 0;

  // Detect main class declaration and its matching closing brace
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.match(/^(?:public\s+)?class\s+Main\b/)) {
      insideMainClass = true;
      mainClassDepth = 1;
      continue;
    }
    if (insideMainClass) {
      for (const ch of trimmed) {
        if (ch === '{') mainClassDepth++;
        else if (ch === '}') {
          mainClassDepth--;
          if (mainClassDepth === 0) {
            mainClassClosingLine = i;
            insideMainClass = false;
            break;
          }
        }
      }
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const originalLine = lines[i];
    let line = originalLine;
    const trimmed = line.trim();

    // Preserve comments & empty lines
    if (!trimmed || trimmed.startsWith('//')) {
      transformedLines.push(line);
      continue;
    }

    // Ignore import statements
    if (trimmed.startsWith('import ')) {
      transformedLines.push('// ' + trimmed);
      continue;
    }

    // Comment out 'public class Main {' and its closing brace so methods become top-level
    if (trimmed.match(/^(?:public\s+)?class\s+Main\s*\{?$/)) {
      transformedLines.push('// ' + trimmed);
      continue;
    }
    if (i === mainClassClosingLine) {
      transformedLines.push('// ' + trimmed);
      continue;
    }

    // Track other class declarations e.g. class Node {
    if (line.match(/^\s*(?:public\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)/)) {
      currentClassDepth++;
    }

    // 1. Output: System.out.println(...) / System.out.print(...)
    line = line.replace(/System\.out\.println\s*\(/g, 'console.log(');
    line = line.replace(/System\.out\.print\s*\(/g, 'console.log(');
    line = line.replace(/=\s*([^;=]+?)\s*\/\s*([0-9a-zA-Z_\.\(\)]+)\s*;/g, (m, g1, g2) => '= Math.floor((' + g1 + ') / (' + g2 + '));');

    // 2. Methods:
    if (line.match(/(?:public\s+|private\s+|protected\s+)?(?:static\s+)?void\s+main\s*\([^)]*\)\s*\{/)) {
      hasMain = true;
      line = line.replace(/(?:public\s+|private\s+|protected\s+)?(?:static\s+)?void\s+main\s*\([^)]*\)\s*\{/, 'function main(args) {');
    } else if (line.match(/(?:public\s+|private\s+|protected\s+)?(?:static\s+)?(?:void|int|double|float|boolean|String|char|long|int\[\]|Node)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\((.*?)\)\s*\{/)) {
      const match = line.match(/(?:public\s+|private\s+|protected\s+)?(?:static\s+)?(?:void|int|double|float|boolean|String|char|long|int\[\]|Node)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\((.*?)\)\s*\{/);
      const funcName = match[1];
      const params = cleanJavaParams(match[2]);
      line = line.replace(/(?:public\s+|private\s+|protected\s+)?(?:static\s+)?(?:void|int|double|float|boolean|String|char|long|int\[\]|Node)\s+[A-Za-z_][A-Za-z0-9_]*\s*\(.*?\)\s*\{/, `function ${funcName}(${params}) {`);
    }

    // 3. Java class constructor: Node(int val) { ... } -> constructor(val) { ... }
    const ctorMatch = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\((.*?)\)\s*\{/);
    if (ctorMatch && /^[A-Z]/.test(ctorMatch[1])) {
      const params = cleanJavaParams(ctorMatch[2]);
      line = `  constructor(${params}) {`;
    }

    // 4. Java field declarations inside classes: int val; Node next; -> // int val; // Node next;
    if (currentClassDepth > 0 && line.match(/^\s*(?:int|double|float|boolean|String|char|Node|[A-Z][A-Za-z0-9_]*)\s+[A-Za-z_][A-Za-z0-9_]*\s*;/)) {
      line = '// ' + trimmed;
    }

    // 5. For loops:
    line = line.replace(/for\s*\(\s*(?:int|double|float|long)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/g, 'for (let $1 =');
    line = line.replace(/for\s*\(\s*(?:int|double|float|String|Node)\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z0-9_\.\[\]]+)\s*\)/g, 'for (let $1 of $2)');

    // 6. Arrays & Collections:
    line = line.replace(/(?:int|double|float|boolean|String|char)\s*\[\s*\]\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*\{([^}]*)\}\s*;/g, 'var $1 = [$2];');
    line = line.replace(/(?:int|double|float|boolean|String|char)\s*\[\s*\]\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*new\s+(?:int|double|float|boolean|String|char)\[\s*\]\s*\{([^}]*)\}\s*;/g, 'var $1 = [$2];');
    line = line.replace(/(?:int|double|float|boolean|String|char)\s*\[\s*\]\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*new\s+(?:int|double|float|boolean|String|char)\[\s*([^\]]+)\s*\]\s*;/g, 'var $1 = new Array($2).fill(0);');

    line = line.replace(/ArrayList\s*<[^>]*>\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*new\s+ArrayList[^;]*;/g, 'var $1 = [];');

    line = line.replace(/([a-zA-Z0-9_]+)\.size\(\)/g, '$1.length');
    line = line.replace(/([a-zA-Z0-9_]+)\.add\(/g, '$1.push(');
    line = line.replace(/([a-zA-Z0-9_]+)\.get\(([^)]+)\)/g, '$1[$2]');
    line = line.replace(/([a-zA-Z0-9_]+)\.set\(([^,]+),\s*([^)]+)\)/g, '$1[$2] = $3');

    // 7. Object variables: Node head = new Node(1); -> var head = new Node(1);
    line = line.replace(/\b(?:Node|[A-Z][A-Za-z0-9_]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*new\s+/g, 'var $1 = new ');
    line = line.replace(/\b(?:Node|[A-Z][A-Za-z0-9_]*)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z_][A-Za-z0-9_]*)\s*;/g, 'var $1 = $2;');

    // 8. Primitive variables:
    line = line.replace(/\b(?:int|double|float|boolean|String|char|long)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/g, 'var $1 =');

    // Uninitialized primitives outside class
    if (currentClassDepth === 0) {
      line = line.replace(/\b(?:int|double|float|boolean|String|char|long)\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/g, 'var $1 = undefined;');
    }

    if (currentClassDepth > 0 && trimmed === '}') {
      currentClassDepth--;
    }

    transformedLines.push(line);
  }

  if (hasMain) {
    transformedLines.push('if (typeof main === "function") { main([]); }');
  }

  return transformedLines.join('\n');
}

function cleanJavaParams(paramsStr) {
  if (!paramsStr || !paramsStr.trim()) return '';
  return paramsStr.split(',')
    .map(p => {
      const parts = p.trim().split(/\s+/);
      return parts[parts.length - 1];
    })
    .filter(Boolean)
    .join(', ');
}
