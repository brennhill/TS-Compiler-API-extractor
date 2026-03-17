import * as ts from "typescript";
import * as path from "path";

const BUILTIN_GLOBALS = new Set([
  "console",
  "Math",
  "JSON",
  "Date",
  "Promise",
  "Array",
  "Object",
  "String",
  "Number",
  "Boolean",
  "RegExp",
  "Error",
  "Map",
  "Set",
  "WeakMap",
  "WeakSet",
  "Symbol",
  "Proxy",
  "Reflect",
  "parseInt",
  "parseFloat",
  "isNaN",
  "isFinite",
  "encodeURIComponent",
  "decodeURIComponent",
  "encodeURI",
  "decodeURI",
  "setTimeout",
  "setInterval",
  "clearTimeout",
  "clearInterval",
  "setImmediate",
  "clearImmediate",
  "queueMicrotask",
  "fetch",
  "atob",
  "btoa",
  "structuredClone",
  "URL",
  "URLSearchParams",
  "TextEncoder",
  "TextDecoder",
  "AbortController",
  "AbortSignal",
  "Buffer",
  "process",
  "require",
  "__dirname",
  "__filename",
  "module",
  "exports",
  "global",
  "globalThis",
]);

/**
 * Builds a fully qualified function ID from a symbol's declaration.
 * Format: <relative-file-path-without-ext>.<ContainerClass>.<functionName>
 */
export function buildQualifiedId(
  symbol: ts.Symbol,
  checker: ts.TypeChecker,
  rootDir: string
): string | null {
  const declarations = symbol.getDeclarations();
  if (!declarations || declarations.length === 0) return null;

  const decl = declarations[0];
  const sourceFile = decl.getSourceFile();
  const fileName = sourceFile.fileName;

  // Skip node_modules and declaration files
  if (fileName.includes("node_modules") || fileName.endsWith(".d.ts")) {
    return null;
  }

  const relPath = path.relative(rootDir, fileName);
  // Remove extension
  const basePath = relPath.replace(/\.(ts|tsx|js|jsx)$/, "");

  const parts: string[] = [basePath];

  // Walk up the AST to collect container names (class, namespace, etc.)
  const containers: string[] = [];
  let current: ts.Node | undefined = decl.parent;
  while (current && !ts.isSourceFile(current)) {
    if (ts.isClassDeclaration(current) && current.name) {
      containers.unshift(current.name.text);
    } else if (ts.isModuleDeclaration(current) && ts.isIdentifier(current.name)) {
      containers.unshift(current.name.text);
    } else if (
      (ts.isFunctionDeclaration(current) || ts.isFunctionExpression(current)) &&
      current.name
    ) {
      containers.unshift(current.name.text);
    }
    current = current.parent;
  }

  parts.push(...containers);
  parts.push(symbol.getName());

  return parts.join(".");
}

/**
 * Resolves a call expression to a fully qualified callee ID.
 * Returns null if the callee is a built-in, from node_modules, or unresolvable.
 */
export function resolveCallExpression(
  node: ts.CallExpression | ts.NewExpression,
  checker: ts.TypeChecker,
  rootDir: string
): string | null {
  const expr = node.expression;

  // Check for direct built-in calls: console.log(), Math.max(), etc.
  if (isBuiltinCall(expr)) {
    return null;
  }

  // Try to resolve the symbol at the call site
  let symbol: ts.Symbol | undefined;

  try {
    // For property access (a.b.c()), resolve the full expression
    symbol = checker.getSymbolAtLocation(expr);

    // Follow aliases (re-exports, barrel imports)
    if (symbol && (symbol.flags & ts.SymbolFlags.Alias) !== 0) {
      symbol = checker.getAliasedSymbol(symbol);
    }
  } catch {
    return null;
  }

  if (!symbol) {
    return null;
  }

  return buildQualifiedId(symbol, checker, rootDir);
}

function isBuiltinCall(expr: ts.Expression): boolean {
  if (ts.isIdentifier(expr)) {
    return BUILTIN_GLOBALS.has(expr.text);
  }

  if (ts.isPropertyAccessExpression(expr)) {
    // Get the root of the property access chain
    let root: ts.Expression = expr;
    while (ts.isPropertyAccessExpression(root)) {
      root = root.expression;
    }
    if (ts.isIdentifier(root)) {
      return BUILTIN_GLOBALS.has(root.text);
    }
  }

  return false;
}
