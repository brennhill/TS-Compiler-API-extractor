import { add, multiply } from "./math";

export function doubleAdd(a: number, b: number): number {
  return multiply(add(a, b), 2);
}

function internalHelper(x: number): number {
  return x * x;
}

export function process(value: number): number {
  const doubled = doubleAdd(value, value);
  const squared = internalHelper(doubled);
  return squared;
}
