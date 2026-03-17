import { Repository } from "./repository";

export class UserService {
  private repo: Repository;

  constructor(repo: Repository) {
    this.repo = repo;
  }

  getUser(id: string): string {
    return this.repo.findById(id);
  }

  static createDefault(): UserService {
    const repo = new Repository();
    return new UserService(repo);
  }

  get count(): number {
    return this.repo.count();
  }

  set maxSize(value: number) {
    this.repo.setMax(value);
  }
}
