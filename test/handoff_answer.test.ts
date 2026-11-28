import assert from "node:assert/strict";
import test from "node:test";
import { assembleHandoffAnswer } from "../src/handoff_answer.ts";
import type { QueryMatch } from "../src/infrai_client.ts";

test("marks an answer ready only when seller, buyer, and order evidence survive reranking", () => {
  const matches = [
    match("seller_asset", "Seller supplied the walnut finish photos."),
    match("buyer_update", "Buyer approved the walnut finish."),
    match("order_handoff", "Order MH-104 transfers to fulfillment on Friday."),
    match("seller_asset", "An older draft used oak."),
  ];
  const result = assembleHandoffAnswer(matches, [
    { index: 2, score: 0.98 }, { index: 1, score: 0.96 }, { index: 0, score: 0.91 },
  ]);

  assert.equal(result.handoffReady, true);
  assert.equal(result.evidence.length, 3);
  assert.match(result.answer, /MH-104/);
  assert.doesNotMatch(result.answer, /older draft/);
});

function match(kind: string, text: string): QueryMatch {
  return {
    id: `${kind}-1`, score: 0.8,
    metadata: { text, document_id: `${kind}-doc`, document_kind: kind, title: kind },
  };
}
