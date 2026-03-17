export function add(a: number, b: number): number {
  return a + b;
}

export function subtract(a: number, b: number): number {
  return a - b;
}

export const multiply = (a: number, b: number): number => {
  return a * b;
};

export function calculate(a: number, b: number): number {
  const sum = add(a, b);
  const diff = subtract(a, b);
  const product = multiply(sum, diff);
  return product;
}

export default function main() {
  const result = calculate(10, 5);
  console.log(result);
  return result;
}
