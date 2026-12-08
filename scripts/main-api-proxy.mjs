import { createServer } from "node:http";

const upstream = "https://backend-nine-steel-62.vercel.app";
const port = Number(process.env.PORT ?? 3001);
const allowedOrigins = new Set([
  "http://localhost:8083",
  "http://127.0.0.1:8083",
]);
const allowedMethods = "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS";
const allowedHeaders = "Accept,Authorization,Content-Type";
const hopByHopHeaders = new Set([
  "connection",
  "content-length",
  "host",
  "origin",
  "transfer-encoding",
]);

function setCors(response, origin) {
  if (!origin) return;
  response.setHeader("Access-Control-Allow-Origin", origin);
  response.setHeader("Access-Control-Allow-Methods", allowedMethods);
  response.setHeader("Access-Control-Allow-Headers", allowedHeaders);
  response.setHeader("Vary", "Origin");
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_048_576) throw new Error("Request body is too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const server = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (origin && !allowedOrigins.has(origin)) {
    response.writeHead(403, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: "Origin is not allowed" }));
    return;
  }

  setCors(response, origin);
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  try {
    const target = new URL(request.url ?? "/", upstream);
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (!hopByHopHeaders.has(name.toLowerCase()) && value !== undefined)
        headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    }
    const body = ["GET", "HEAD"].includes(request.method ?? "GET")
      ? undefined
      : await readBody(request);
    const result = await fetch(target, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
    });
    const responseHeaders = new Headers(result.headers);
    for (const name of [
      "access-control-allow-origin",
      "access-control-allow-headers",
      "access-control-allow-methods",
      "content-encoding",
      "content-length",
      "transfer-encoding",
    ]) responseHeaders.delete(name);
    responseHeaders.forEach((value, name) => response.setHeader(name, value));

    response.writeHead(result.status);
    if (request.method === "HEAD" || result.body === null) response.end();
    else response.end(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    const status = error instanceof Error && error.message === "Request body is too large." ? 413 : 502;
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: status === 413 ? error.message : "Could not reach the main Petsy API." }));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Main Petsy API proxy listening on http://127.0.0.1:${port}`);
});
