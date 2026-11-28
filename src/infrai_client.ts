import OpenAI from "openai";

const baseURL = "https://api.infrai.cc/v1";

type InfraiEnvelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code?: string; message?: string; [key: string]: unknown };
  metadata?: unknown;
};

export class InfraiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly detail: unknown;

  constructor(
    code: string,
    status: number,
    detail: unknown,
  ) {
    super(typeof detail === "object" && detail && "message" in detail
      ? String((detail as { message: unknown }).message)
      : code);
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export class InfraiClient {
  private readonly apiKey: string;
  private readonly openai: OpenAI;

  constructor(apiKey = process.env.INFRAI_API_KEY) {
    if (!apiKey) throw new Error("INFRAI_API_KEY is required");
    this.apiKey = apiKey;
    this.openai = new OpenAI({ apiKey, baseURL });
  }

  async embed(input: string[]): Promise<number[][]> {
    const response = await this.openai.embeddings.create({
      model: "text-embedding-3-small",
      input,
    });
    return response.data.map((item) => item.embedding);
  }

  async createCollection(collection: string, dimension: number): Promise<void> {
    await this.post("/v1/vector/collection/create", {
      collection,
      dimension,
      metric: "cosine",
      metadata: { purpose: "marketplace-document-qa" },
    }, `collection:${collection}`);
  }

  async upsert(
    collection: string,
    vectors: Array<{ id: string; values: number[]; metadata: Record<string, string> }>,
  ): Promise<void> {
    await this.post("/v1/vector/upsert", { collection, vectors },
      `upsert:${collection}:${vectors.map((vector) => vector.id).join(",")}`);
  }

  async query(collection: string, embedding: number[], topK = 8): Promise<QueryMatch[]> {
    const data = await this.post<{ matches: QueryMatch[] }>("/v1/vector/query", {
      collection,
      embedding,
      top_k: topK,
      filter: {},
      include_metadata: true,
    });
    return data.matches;
  }

  async rerank(query: string, candidates: string[], topK = 4): Promise<RerankResult[]> {
    const data = await this.post<{ results: RerankResult[] }>("/v1/ai/rerank", {
      query,
      candidates,
      top_k: topK,
      model: "auto",
      vendor: "cohere",
    });
    return data.results;
  }

  private async post<T>(path: string, body: unknown, idempotencyKey?: string): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await fetch(`https://api.infrai.cc${path}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        },
        body: JSON.stringify(body),
      });

      let envelope: InfraiEnvelope<T>;
      try {
        envelope = await response.json() as InfraiEnvelope<T>;
      } catch {
        throw new InfraiError("INVALID_RESPONSE", response.status, { message: "Infrai returned a non-JSON response" });
      }

      if (response.status === 429 && attempt < 3) {
        const retryAfter = Number(response.headers.get("retry-after"));
        await sleep(Number.isFinite(retryAfter) ? retryAfter * 1000 : 250 * 2 ** attempt);
        continue;
      }
      if (!envelope.ok) {
        throw new InfraiError(envelope.error?.code ?? "INFRAI_REJECTED", response.status, envelope.error);
      }
      if (response.status >= 500) {
        throw new InfraiError("INFRAI_TRANSPORT_ERROR", response.status, envelope.metadata);
      }
      return envelope.data as T;
    }
    throw new InfraiError("RATE_LIMITED", 429, { message: "Retry budget exhausted" });
  }
}

export type QueryMatch = {
  id: string;
  score: number;
  metadata: { text: string; document_id: string; document_kind: string; title: string };
};

export type RerankResult = { index: number; score: number };
