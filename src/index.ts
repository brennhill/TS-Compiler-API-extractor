#!/usr/bin/env node

import * as fs from "fs";
import * as path from "path";
import { extract } from "./extractor";

function printUsage(): void {
  process.stderr.write(
    `Usage: coherence-ts-extract --project <path> [--output <file.json>]\n\n` +
      `Options:\n` +
      `  --project <path>    Path to the TypeScript/JavaScript project root\n` +
      `  --output <file>     Output JSON file (default: stdout)\n` +
      `  --help              Show this help message\n`
  );
}

function main(): void {
  const args = process.argv.slice(2);
  let projectPath: string | null = null;
  let outputPath: string | null = null;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--project":
        projectPath = args[++i];
        break;
      case "--output":
        outputPath = args[++i];
        break;
      case "--help":
      case "-h":
        printUsage();
        process.exit(0);
        break;
      default:
        // If no flag, treat first positional arg as project path
        if (!projectPath && !args[i].startsWith("--")) {
          projectPath = args[i];
        } else {
          process.stderr.write(`Unknown option: ${args[i]}\n`);
          printUsage();
          process.exit(1);
        }
    }
  }

  if (!projectPath) {
    process.stderr.write("Error: --project path is required\n\n");
    printUsage();
    process.exit(1);
  }

  const resolvedProject = path.resolve(projectPath);
  if (!fs.existsSync(resolvedProject)) {
    process.stderr.write(`Error: Project path does not exist: ${resolvedProject}\n`);
    process.exit(1);
  }

  process.stderr.write(`Extracting call graph from: ${resolvedProject}\n`);

  const result = extract(resolvedProject);

  process.stderr.write(
    `Extraction complete: ${result.functions.length} functions found\n`
  );

  const json = JSON.stringify(result, null, 2);

  if (outputPath) {
    const resolvedOutput = path.resolve(outputPath);
    fs.writeFileSync(resolvedOutput, json, "utf-8");
    process.stderr.write(`Output written to: ${resolvedOutput}\n`);
  } else {
    process.stdout.write(json + "\n");
  }
}

main();
