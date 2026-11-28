import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { InfraiClient } from "./infrai_client.ts";

const Document = z.object({
  document_id: z.string().min(1),
  document_kind: z.enum(["seller_asset", "buyer_update", "order_handoff"]),
  title: z.string().min(1),
  text: z.string().min(1),
});
const Documents = z.array(Document).min(1);

const sourcePath = process.argv[2] ?? "sample/marketplace_docs.json";
const collection = process.argv[3] ?? "marketplace-team-docs";
const documents = Documents.parse(JSON.parse(await readFile(sourcePath, "utf8")));
const client = new InfraiClient();
const embeddings = await client.embed(documents.map((document) => document.text));

await client.createCollection(collection, embeddings[0].length);
await client.upsert(collection, documents.map((document, index) => ({
  id: createHash("sha256").update(`${document.document_id}:${document.text}`).digest("hex"),
  values: embeddings[index],
  metadata: document,
})));
console.log(JSON.stringify({ collection, indexed: documents.length }));
