export interface FunctionInfo {
  id: string;
  name: string;
  file: string;
  line: number;
  body_start: number;
  body_end: number;
  package: string;
  callees: string[];
  imports: string[];
  is_test: boolean;
  is_exported: boolean;
  is_async: boolean;
  is_constructor: boolean;
  decorators: string[];
}

export interface ExtractionResult {
  language: string;
  root: string;
  functions: FunctionInfo[];
}
