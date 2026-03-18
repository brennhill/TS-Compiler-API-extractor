# TS Compiler API Extractor

Extract a complete call graph from TypeScript and JavaScript codebases using the TypeScript Compiler API for full semantic resolution.

Unlike AST-only parsers (tree-sitter, Babel), this tool uses `ts.createProgram()` with the type checker enabled, giving it accurate resolution of:

- **Imports**: ESM, CommonJS `require()`, barrel re-exports (`export * from`), path aliases
- **Method calls**: `this.repo.save()` resolves through the type chain to the concrete class
- **Decorators**: NestJS `@Controller`, `@Get`, etc. extracted as metadata
- **Barrel files**: `import { User } from "./models"` resolves through `index.ts` to the original source
- **Async/sync detection**, export detection, constructor flagging

Only dependency: `typescript`.

## Install

```bash
npm install
npm run build
```

## Usage

```bash
# Output to stdout
node dist/src/index.js --project /path/to/ts-project

# Output to file
node dist/src/index.js --project /path/to/ts-project --output graph.json
```

## Test

```bash
npm test
```

28 tests across 7 fixture categories (simple, classes, async, decorators, commonjs, barrel, is_test).

## Output Schema

```json
{
  "language": "typescript",
  "root": "/absolute/path/to/project",
  "functions": [
    {
      "id": "src/services/stock.StockService.getPrice",
      "name": "getPrice",
      "file": "src/services/stock.ts",
      "line": 42,
      "body_start": 42,
      "body_end": 58,
      "package": "src/services",
      "callees": ["src/integrations/finnhub.FinnhubClient.quote"],
      "imports": ["../integrations/finnhub"],
      "is_test": false,
      "is_exported": true,
      "is_async": true,
      "is_constructor": false,
      "decorators": []
    }
  ]
}
```

## How It Works

1. Finds `tsconfig.json` in the project (or creates a default)
2. Creates a TypeScript program via `ts.createProgram()`
3. Walks every source file's AST with the type checker available
4. For each function/method/arrow function, extracts metadata and resolves callees via `TypeChecker.getSymbolAtLocation()`
5. Outputs deterministic JSON (sorted by file path, then line number)

Skips `node_modules`, declaration files (`.d.ts`), and built-in globals.

## License

MIT
