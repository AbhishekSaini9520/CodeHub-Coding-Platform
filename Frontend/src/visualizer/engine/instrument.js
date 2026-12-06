import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';
import _generate from '@babel/generator';

import { transpilePython } from './pythonTranspiler.js';
import { transpileCpp } from './cppTranspiler.js';
import { transpileJava } from './javaTranspiler.js';

const traverse = _traverse.default || _traverse;
const generate = _generate.default || _generate;

export function instrumentCode(sourceCode, language = 'javascript') {
  // SAFETY CHECK: Ensure we always pass a string
  if (typeof sourceCode !== 'string' || sourceCode.trim() === '') {
    return '';
  }

  // 1. Transpile source code if not JavaScript
  let jsCode = sourceCode;
  if (language === 'python') {
    jsCode = transpilePython(sourceCode);
  } else if (language === 'cpp' || language === 'c++') {
    jsCode = transpileCpp(sourceCode);
  } else if (language === 'java') {
    jsCode = transpileJava(sourceCode);
  }

  // 2. Parse the JavaScript AST
  const ast = parse(jsCode, {
    sourceType: "module",
    plugins: ["jsx", "typescript"],
    allowReturnOutsideFunction: true
  });

  // Inject loop guard variable at the top
  const loopGuardInit = parse(`let __loopGuard = 0;`).program.body[0];
  ast.program.body.unshift(loopGuardInit);

  traverse(ast, {
    // 1. Track Function Declarations (Call Stack Push & Pop)
    FunctionDeclaration(path) {
      if (path.node.__instrumented) return;
      const funcName = path.node.id ? path.node.id.name : 'anonymous';
      const paramNames = path.node.params.map(p => {
        if (p.type === 'Identifier') return p.name;
        if (p.type === 'AssignmentPattern' && p.left.type === 'Identifier') return p.left.name;
        return generate(p).code;
      });
      const line = path.node.loc ? path.node.loc.start.line : 1;

      // Push call frame at start of function
      const pushNode = parse(`__pushStack("${funcName}", [${paramNames.join(', ')}], ${line});`).program.body[0];
      pushNode.__instrumented = true;

      if (path.node.body && path.node.body.type === 'BlockStatement') {
        path.node.body.body.unshift(pushNode);

        // Fallback pop at end of function for void/non-returning functions
        const endLine = path.node.loc ? path.node.loc.end.line : line;
        const popNode = parse(`__popStack(undefined, ${endLine});`).program.body[0];
        popNode.__instrumented = true;
        path.node.body.body.push(popNode);
      }
      path.node.__instrumented = true;
    },

    // 2. Track Initial Declarations
    VariableDeclarator(path) {
      if (path.node.id.type === 'Identifier') {
        const varName = path.node.id.name;
        if (varName === '__loopGuard') return;
        const line = path.node.loc ? path.node.loc.start.line : 1;
        const traceCall = parse(`typeof ${varName} !== 'undefined' && __traceVariable("${varName}", ${varName}, ${line});`).program.body[0];
        const stmtParent = path.getStatementParent();
        if (stmtParent) {
          stmtParent.insertAfter(traceCall);
        }
      }
    },

    // 3. Track Updates / Assignments
    AssignmentExpression(path) {
      if (path.node.__instrumented) return;
      const line = path.node.loc ? path.node.loc.start.line : 1;
      let targetName = null;

      if (path.node.left.type === 'Identifier') {
        targetName = path.node.left.name;
      } else if (path.node.left.type === 'MemberExpression') {
        let rootObj = path.node.left.object;
        while (rootObj && rootObj.object) rootObj = rootObj.object;
        if (rootObj && rootObj.type === 'Identifier') {
          targetName = rootObj.name;
        }
      }

      if (targetName && targetName !== '__loopGuard') {
        const traceCall = parse(`typeof ${targetName} !== 'undefined' && __traceVariable("${targetName}", ${targetName}, ${line});`).program.body[0];
        const stmtParent = path.getStatementParent();
        if (stmtParent) {
          stmtParent.insertAfter(traceCall);
        }
      }
    },

    // 4. Track Increments / Decrements
    UpdateExpression(path) {
      if (path.node.argument.type === 'Identifier') {
        const varName = path.node.argument.name;
        if (varName === '__loopGuard') return;
        const line = path.node.loc ? path.node.loc.start.line : 1;
        const traceCall = parse(`typeof ${varName} !== 'undefined' && __traceVariable("${varName}", ${varName}, ${line});`).program.body[0];
        const stmtParent = path.getStatementParent();
        if (stmtParent) {
          stmtParent.insertAfter(traceCall);
        }
      }
    },

    // 5. Track Loops (ForStatement, WhileStatement) & inject loop guards
    ForStatement(path) {
      if (path.node.__instrumented) return;

      if (path.node.body.type !== 'BlockStatement') {
        path.node.body = { type: 'BlockStatement', body: [path.node.body] };
      }

      const varsToTrace = new Set();
      if (path.node.init && path.node.init.type === 'VariableDeclaration') {
        path.node.init.declarations.forEach(dec => {
          if (dec.id.type === 'Identifier') varsToTrace.add(dec.id.name);
        });
      }
      if (path.node.update && path.node.update.type === 'UpdateExpression' && path.node.update.argument.type === 'Identifier') {
        varsToTrace.add(path.node.update.argument.name);
      }

      const line = path.node.loc ? path.node.loc.start.line : 1;
      const injectedNodes = [];

      // Infinite loop guard check
      const guardNode = parse(`if (++__loopGuard > 4000) throw new Error("Infinite loop detected: exceeded 4000 iterations");`).program.body[0];
      guardNode.__instrumented = true;
      injectedNodes.push(guardNode);

      // Loop variable trace hooks
      Array.from(varsToTrace).forEach(v => {
        const node = parse(`typeof ${v} !== 'undefined' && __traceVariable("${v}", ${v}, ${line});`).program.body[0];
        node.__instrumented = true;
        injectedNodes.push(node);
      });

      path.node.body.body.unshift(...injectedNodes);
      path.node.__instrumented = true;
    },

    WhileStatement(path) {
      if (path.node.__instrumented) return;

      if (path.node.body.type !== 'BlockStatement') {
        path.node.body = { type: 'BlockStatement', body: [path.node.body] };
      }

      const guardNode = parse(`if (++__loopGuard > 4000) throw new Error("Infinite loop detected: exceeded 4000 iterations");`).program.body[0];
      guardNode.__instrumented = true;
      path.node.body.body.unshift(guardNode);
      path.node.__instrumented = true;
    },

    // 6. Track Function Returns
    ReturnStatement(path) {
      if (path.node.__instrumented) return;
      const line = path.node.loc ? path.node.loc.start.line : 1;

      if (!path.node.argument) {
        path.insertBefore(
          parse(`__popStack(undefined, ${line});`).program.body[0]
        );
        return;
      }

      const tempName = path.scope.generateUid("retVal");
      const newNodes = parse(
        `let ${tempName} = 0; __popStack(${tempName}, ${line}); return ${tempName};`,
        { allowReturnOutsideFunction: true }
      ).program.body;

      newNodes[0].declarations[0].init = path.node.argument;
      const newReturnNode = newNodes[2];
      if (newReturnNode) {
        newReturnNode.__instrumented = true;
      }

      path.replaceWithMultiple(newNodes);
    },

    // 7. Intercept console.log to create an immediate frame
    CallExpression(path) {
      if (path.node.__instrumented) return;

      const callee = path.node.callee;
      if (
        callee.type === 'MemberExpression' &&
        !callee.computed &&
        callee.object.type === 'Identifier' &&
        callee.object.name === 'console' &&
        callee.property.type === 'Identifier' &&
        callee.property.name === 'log'
      ) {
        const line = path.node.loc ? path.node.loc.start.line : 1;
        const args = path.node.arguments;
        const argsString = args.map(arg => generate(arg).code).join(', ');

        const codeToParse = argsString.length > 0
          ? `__traceLog(${line}, ${argsString})`
          : `__traceLog(${line})`;

        const traceCall = parse(codeToParse).program.body[0].expression;
        traceCall.__instrumented = true;
        path.replaceWith(traceCall);
      }
    }
  });

  return generate(ast).code;
}
