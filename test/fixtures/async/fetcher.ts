import { transform } from "./transform";

export async function fetchData(url: string): Promise<string> {
  const response = await getData(url);
  const result = transform(response);
  return result;
}

async function getData(url: string): Promise<string> {
  return "mock-data";
}

export const processAsync = async (items: string[]): Promise<string[]> => {
  const results: string[] = [];
  for (const item of items) {
    const data = await fetchData(item);
    results.push(data);
  }
  return results;
};

export function syncFunction(): string {
  return "sync";
}
