import { createUser, createPost } from "./models";

export function initApp(): void {
  const user = createUser("Alice");
  const post = createPost("Hello World");
}
