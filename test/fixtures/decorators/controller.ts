// Decorator factories (simplified for testing without reflect-metadata)
function Controller(path: string) {
  return function (target: any) {};
}
function Get(path: string) {
  return function (target: any, key: string, descriptor: PropertyDescriptor) {};
}
function Post(path: string) {
  return function (target: any, key: string, descriptor: PropertyDescriptor) {};
}
function Injectable() {
  return function (target: any) {};
}

import { GreetingService } from "./service";

@Controller("/users")
export class UserController {
  private service: GreetingService;

  constructor(service: GreetingService) {
    this.service = service;
  }

  @Get("/hello")
  getHello(): string {
    return this.service.greet("world");
  }

  @Post("/create")
  createUser(name: string): string {
    return this.service.greet(name);
  }
}
