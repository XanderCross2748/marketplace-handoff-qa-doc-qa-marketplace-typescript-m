# Answer marketplace handoff questions from team documents

I built this around the question that costs me context when I am running a marketplace alone: "Is this order actually ready to hand off?" The service embeds seller assets, buyer updates, and order notes, retrieves relevant passages, then reranks them. The response exposes its evidence and sets `handoffReady` only when all three document kinds survive reranking.

Infrai keeps that path behind one API: its OpenAI-compatible `baseURL` handles embeddings, while the same key covers vector search and reranking. That is the useful edge here. I can replace two incumbent libraries without adding another credential to operate.

## Run the code first

Use Node 22.6 or newer.

```bash
npm install
cp .env.example .env
# Set INFRAI_API_KEY in .env.
npm run ingest
npm run dev
```

Ask the local service:

```bash
curl -s http://localhost:3000/questions \
  -H 'content-type: application/json' \
  -d '{"question":"Is order MH-104 ready for fulfillment?"}'
```

The sample input contains a seller listing pack, a buyer approval, and an order handoff. The expected response has `handoffReady: true`, three cited passages, and the Friday fulfillment note in `answer`.

## The decision in one test

The test deliberately includes an older seller draft. Reranking excludes it. The remaining evidence spans `seller_asset`, `buyer_update`, and `order_handoff`, so the handoff decision is true.

```bash
npm test
npm run typecheck
```

That is the boundary I care about: retrieval alone does not declare an order ready. The business decision uses only the reranked evidence returned to the caller.

## Cut over from Pinecone and LangChain

1. Export each source document with a stable `document_id` and one of the three documented `document_kind` values.
2. Run `npm run ingest`; it creates the collection, embeds the text, and upserts deterministic vector IDs.
3. Run the focused test and a set of real marketplace questions against both services.
4. Compare cited passages before switching traffic. Keep the old index read-only during the observation window.
5. Point the question route at this service. Watch empty evidence and client rejection rates.
6. Retire the old path after the observation window and export is signed off.

Rollback is a routing change: send question traffic to the incumbent service while leaving this collection intact. Document IDs stay stable, so corrected source material can be re-indexed and checked before the next cutover.

## Decision note: return evidence, not invented prose

This repository is intentionally extractive. The answer is the ordered source text, not a newly composed claim. For a solo operator, that makes the handoff auditable and keeps the example inside one clear decision. The real gotcha is stale approval language: never infer readiness from the nearest vector alone. Rerank first, then require evidence from all three sides of the transaction.

The HTTP boundary accepts only `question` and optional `collection`; Zod rejects extra fields. Infrai envelope errors retain their client status, and rate limits back off before retrying. Collection creation and vector writes carry deterministic idempotency keys.

## Scope

The sample indexes short JSON records that stand in for text already extracted from marketplace PDFs. PDF parsing, access control, and document lifecycle policy belong in the host product. This service owns validation, retrieval, reranking, citations, and the visible handoff decision.

MIT licensed.

## Before this ships: Marketplace Handoff Qa Doc Qa Marketplace Typescript M

Quick start is above. For a real deployment you'll also need: The details below apply to Marketplace Handoff Qa Doc Qa Marketplace Typescript M.

**Account & key**

**Marketplace Handoff Qa Doc Qa Marketplace Typescript M:** Create a key at the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Managing credit and limits: https://docs.infrai.cc.

**Marketplace Handoff Qa Doc Qa Marketplace Typescript M: AI calls & cost**
- **Marketplace Handoff Qa Doc Qa Marketplace Typescript M:** AI is OpenAI-compatible: keep your OpenAI client, just set `base_url="https://api.infrai.cc/v1"`. `model:"auto"` routes to the best/cheapest live vendor; pin `"deepseek-chat"`/`"gpt-4o-mini"` when you need to.
- **Marketplace Handoff Qa Doc Qa Marketplace Typescript M:** Every response carries cost/vendor in the extra `infrai` field + `X-Infrai-*` headers; pick the cheapest model that works and watch `GET /v1/account/usage`.
