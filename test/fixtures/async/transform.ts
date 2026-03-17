export function transform(data: string): string {
  return data.toUpperCase();
}

export async function transformAsync(data: string): Promise<string> {
  return data.toLowerCase();
}
