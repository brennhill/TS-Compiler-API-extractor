export class Repository {
  private data: Map<string, string> = new Map();
  private maxSize: number = 100;

  findById(id: string): string {
    return this.data.get(id) || "";
  }

  save(id: string, value: string): void {
    this.data.set(id, value);
  }

  count(): number {
    return this.data.size;
  }

  setMax(value: number): void {
    this.maxSize = value;
  }
}
