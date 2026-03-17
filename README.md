# coherence-ts-extract

TypeScript/JavaScript call graph extractor for the coherence-engine. Uses the TypeScript Compiler API for semantically accurate resolution of imports, barrel re-exports, class method calls, decorators, and more.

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

# Or via npm link
npm link
coherence-ts-extract --project /path/to/ts-project
```

## Test

```bash
npm test
```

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
