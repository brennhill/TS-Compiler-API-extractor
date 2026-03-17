import * as ts from "typescript";
import * as path from "path";
import * as fs from "fs";
import { FunctionInfo, ExtractionResult } from "./types";
import { resolveCallExpression, buildQualifiedId } from "./resolver";

/**
 * Default compiler options when no tsconfig.json is found.
 */
function getDefaultCompilerOptions(): ts.CompilerOptions {
  return {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    moduleResolution: ts.ModuleResolutionKind.Node10,
    esModuleInterop: true,
    allowJs: true,
    checkJs: false,
    strict: false,
    skipLibCheck: true,
    resolveJsonModule: true,
    jsx: ts.JsxEmit.React,
    allowSyntheticDefaultImports: true,
  };
}

/**
 * Find all source files in a directory recursively.
 */
function findSourceFiles(dir: string, rootDir: string): string[] {
  const files: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (
        entry.name === "node_modules" ||
        entry.name === "dist" ||
        entry.name === "build" ||
        entry.name === ".git" ||
        entry.name === "coverage"
      ) {
        continue;
      }
      files.push(...findSourceFiles(fullPath, rootDir));
    } else if (entry.isFile()) {
      if (/\.(ts|tsx|js|jsx)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

/**
 * Extract file-level imports as module specifier strings.
 */
function extractFileImports(sourceFile: ts.SourceFile): string[] {
  const imports: string[] = [];

  for (const stmt of sourceFile.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      imports.push(stmt.moduleSpecifier.text);
    }
    // Handle require() calls at the top level
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (
          decl.initializer &&
          ts.isCallExpression(decl.initializer) &&
          ts.isIdentifier(decl.initializer.expression) &&
          decl.initializer.expression.text === "require" &&
          decl.initializer.arguments.length === 1 &&
          ts.isStringLiteral(decl.initializer.arguments[0])
        ) {
          imports.push(decl.initializer.arguments[0].text);
        }
      }
    }
  }

  return imports;
}

/**
 * Check if a node is exported (has export keyword or is in module.exports).
 */
function isNodeExported(node: ts.Node): boolean {
  // Check for export modifier
  const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
  if (modifiers) {
    for (const mod of modifiers) {
      if (mod.kind === ts.SyntaxKind.ExportKeyword) return true;
    }
  }

  // Check if it's a default export
  if (
    node.parent &&
    ts.isExportAssignment(node.parent) &&
    !node.parent.isExportEquals
  ) {
    return true;
  }

  return false;
}

/**
 * Check if a function has the async modifier.
 */
function isAsyncFunction(node: ts.Node): boolean {
  const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
  if (modifiers) {
    for (const mod of modifiers) {
      if (mod.kind === ts.SyntaxKind.AsyncKeyword) return true;
    }
  }
  return false;
}

/**
 * Extract decorator names from a node.
 */
function extractDecorators(node: ts.Node): string[] {
  const decorators: string[] = [];
  const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
  // Also check canHaveDecorators path
  const nodeDecorators = ts.canHaveDecorators(node) ? ts.getDecorators(node) : undefined;

  if (nodeDecorators) {
    for (const dec of nodeDecorators) {
      if (ts.isIdentifier(dec.expression)) {
        decorators.push(dec.expression.text);
      } else if (
        ts.isCallExpression(dec.expression) &&
        ts.isIdentifier(dec.expression.expression)
      ) {
        decorators.push(dec.expression.expression.text);
      }
    }
  }

  return decorators;
}

/**
 * Collect all call expressions within a function body.
 */
function collectCallees(
  body: ts.Node,
  checker: ts.TypeChecker,
  rootDir: string
): string[] {
  const callees = new Set<string>();

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const resolved = resolveCallExpression(
        node as ts.CallExpression | ts.NewExpression,
        checker,
        rootDir
      );
      if (resolved) {
        callees.add(resolved);
      }
    }
    ts.forEachChild(node, visit);
  }

  ts.forEachChild(body, visit);
  return Array.from(callees).sort();
}

/**
 * Build the container prefix for a function (class name, etc.).
 */
function getContainerPrefix(node: ts.Node): string[] {
  const parts: string[] = [];
  let current: ts.Node | undefined = node.parent;
  while (current && !ts.isSourceFile(current)) {
    if (ts.isClassDeclaration(current) && current.name) {
      parts.unshift(current.name.text);
    } else if (ts.isModuleDeclaration(current) && ts.isIdentifier(current.name)) {
      parts.unshift(current.name.text);
    }
    current = current.parent;
  }
  return parts;
}

/**
 * Get the name for a function-like node, handling various patterns.
 */
function getFunctionName(node: ts.Node): string | null {
  // Named function declaration
  if (ts.isFunctionDeclaration(node) && node.name) {
    return node.name.text;
  }

  // Method declaration
  if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name)) {
    return node.name.text;
  }

  // Constructor
  if (ts.isConstructorDeclaration(node)) {
    return "constructor";
  }

  // Getter/Setter
  if (ts.isGetAccessorDeclaration(node) && ts.isIdentifier(node.name)) {
    return `get_${node.name.text}`;
  }
  if (ts.isSetAccessorDeclaration(node) && ts.isIdentifier(node.name)) {
    return `set_${node.name.text}`;
  }

  // Arrow function or function expression assigned to a variable
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    // Check if assigned to a variable: const foo = () => {}
    if (node.parent && ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
      return node.parent.name.text;
    }
    // Check if it's a property assignment: { foo: () => {} }
    if (node.parent && ts.isPropertyAssignment(node.parent) && ts.isIdentifier(node.parent.name)) {
      return node.parent.name.text;
    }
    // Check if it's a property declaration: foo = () => {}
    if (node.parent && ts.isPropertyDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
      return node.parent.name.text;
    }
    // Named function expression: const x = function myName() {}
    if (ts.isFunctionExpression(node) && node.name) {
      return node.name.text;
    }
  }

  return null;
}

/**
 * Check if a variable declaration with an arrow/function is exported.
 */
function isVariableExported(node: ts.Node): boolean {
  if (
    (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
    node.parent &&
    ts.isVariableDeclaration(node.parent)
  ) {
    const varDeclList = node.parent.parent;
    if (varDeclList && ts.isVariableDeclarationList(varDeclList)) {
      const varStmt = varDeclList.parent;
      if (varStmt && ts.isVariableStatement(varStmt)) {
        return isNodeExported(varStmt);
      }
    }
  }
  return false;
}

/**
 * Check if a class member is exported (the containing class is exported).
 */
function isClassMemberExported(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent;
  while (current && !ts.isSourceFile(current)) {
    if (ts.isClassDeclaration(current)) {
      return isNodeExported(current);
    }
    current = current.parent;
  }
  return false;
}

/**
 * Get the function body node, handling arrow functions with expression bodies.
 */
function getFunctionBody(
  node: ts.Node
): ts.Block | ts.ConciseBody | undefined {
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  ) {
    return (node as ts.FunctionDeclaration).body;
  }
  if (ts.isArrowFunction(node)) {
    return node.body;
  }
  return undefined;
}

/**
 * Main extraction: walk the AST and extract function info.
 */
export function extract(projectPath: string): ExtractionResult {
  const rootDir = path.resolve(projectPath);
  const tsconfigPath = path.join(rootDir, "tsconfig.json");

  let compilerOptions: ts.CompilerOptions;
  let fileNames: string[];

  if (fs.existsSync(tsconfigPath)) {
    const configFile = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
    if (configFile.error) {
      process.stderr.write(
        `Warning: Error reading tsconfig.json: ${ts.flattenDiagnosticMessageText(configFile.error.messageText, "\n")}\n`
      );
      compilerOptions = getDefaultCompilerOptions();
      fileNames = findSourceFiles(rootDir, rootDir);
    } else {
      const parsed = ts.parseJsonConfigFileContent(
        configFile.config,
        ts.sys,
        rootDir
      );
      compilerOptions = parsed.options;
      // Use parsed file names but also find any not covered by tsconfig
      fileNames = parsed.fileNames.length > 0 ? parsed.fileNames : findSourceFiles(rootDir, rootDir);
    }
  } else {
    process.stderr.write(
      `No tsconfig.json found at ${rootDir}, using default compiler options\n`
    );
    compilerOptions = getDefaultCompilerOptions();
    fileNames = findSourceFiles(rootDir, rootDir);
  }

  // Filter out node_modules and declaration files
  fileNames = fileNames.filter(
    (f) => !f.includes("node_modules") && !f.endsWith(".d.ts")
  );

  process.stderr.write(`Found ${fileNames.length} source files\n`);

  const program = ts.createProgram(fileNames, compilerOptions);
  const checker = program.getTypeChecker();
  const functions: FunctionInfo[] = [];

  for (const sourceFile of program.getSourceFiles()) {
    const fileName = sourceFile.fileName;

    // Skip node_modules, declaration files, and files outside our project
    if (
      fileName.includes("node_modules") ||
      fileName.endsWith(".d.ts") ||
      !fileName.startsWith(rootDir)
    ) {
      continue;
    }

    const relFile = path.relative(rootDir, fileName);
    const isTest = /\.(test|spec)\.(ts|tsx|js|jsx)$/.test(relFile);
    const fileImports = extractFileImports(sourceFile);
    const pkg = path.dirname(relFile);
    const fileBase = relFile.replace(/\.(ts|tsx|js|jsx)$/, "");

    process.stderr.write(`  Processing: ${relFile}\n`);

    function visitNode(node: ts.Node) {
      const name = getFunctionName(node);
      if (name === null) {
        // Not a function we care about — keep walking
        ts.forEachChild(node, visitNode);
        return;
      }

      const body = getFunctionBody(node);
      if (!body) {
        ts.forEachChild(node, visitNode);
        return;
      }

      const startPos = sourceFile.getLineAndCharacterOfPosition(node.getStart());
      const endPos = sourceFile.getLineAndCharacterOfPosition(node.getEnd());
      const line = startPos.line + 1; // 1-indexed
      const bodyStartPos = sourceFile.getLineAndCharacterOfPosition(body.getStart());
      const bodyEndPos = sourceFile.getLineAndCharacterOfPosition(body.getEnd());
      const bodyStart = bodyStartPos.line + 1;
      const bodyEnd = bodyEndPos.line + 1;

      const containers = getContainerPrefix(node);
      const idParts = [fileBase, ...containers, name];
      const id = idParts.join(".");

      const exported =
        isNodeExported(node) ||
        isVariableExported(node) ||
        isClassMemberExported(node);

      const isConstructor = ts.isConstructorDeclaration(node);
      const isAsync = isAsyncFunction(node);
      const decorators = extractDecorators(node);
      const callees = collectCallees(body, checker, rootDir);

      functions.push({
        id,
        name,
        file: relFile,
        line,
        body_start: bodyStart,
        body_end: bodyEnd,
        package: pkg,
        callees,
        imports: fileImports,
        is_test: isTest,
        is_exported: exported,
        is_async: isAsync,
        is_constructor: isConstructor,
        decorators,
      });

      // Continue walking into nested functions
      ts.forEachChild(node, visitNode);
    }

    try {
      ts.forEachChild(sourceFile, visitNode);
    } catch (err) {
      process.stderr.write(
        `Warning: Error processing ${relFile}: ${err}\n`
      );
    }
  }

  // Sort deterministically: by file path, then line number
  functions.sort((a, b) => {
    const fileCmp = a.file.localeCompare(b.file);
    if (fileCmp !== 0) return fileCmp;
    return a.line - b.line;
  });

  return {
    language: "typescript",
    root: rootDir,
    functions,
  };
}
