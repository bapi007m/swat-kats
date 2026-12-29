import index from "./index.html";

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  routes: { "/": index },
  development: process.env.NODE_ENV !== "production",
  fetch: () => new Response("Not found", { status: 404 }),
});
console.log(`TURBOKAT is ready for takeoff: ${server.url}`);
