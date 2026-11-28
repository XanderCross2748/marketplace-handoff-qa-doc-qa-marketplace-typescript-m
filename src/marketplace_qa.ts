import { createServer } from "node:http";
import { z } from "zod";
import { assembleHandoffAnswer } from "./handoff_answer.ts";
import { InfraiClient, InfraiError } from "./infrai_client.ts";

const QuestionBody = z.object({
  question: z.string().trim().min(3).max(500),
  collection: z.string().trim().min(1).default("marketplace-team-docs"),
}).strict();

export async function answerQuestion(
  body: unknown,
  client = new InfraiClient(),
) {
  const request = QuestionBody.parse(body);
  const [embedding] = await client.embed([request.question]);
  const matches = await client.query(request.collection, embedding);
  const ranking = await client.rerank(
    request.question,
    matches.map((match) => match.metadata.text),
  );
  return assembleHandoffAnswer(matches, ranking);
}

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/questions") {
    response.writeHead(404, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Not found" }));
    return;
  }
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const result = await answerQuestion(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(result));
  } catch (error) {
    const status = error instanceof z.ZodError ? 400
      : error instanceof InfraiError && error.status >= 400 && error.status < 500 ? error.status
      : 500;
    const message = error instanceof Error ? error.message : "Request failed";
    response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ error: message }));
  }
});

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, () => console.log(`Marketplace QA listening on http://localhost:${port}`));
}
