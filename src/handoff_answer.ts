import type { QueryMatch, RerankResult } from "./infrai_client.ts";

export type Evidence = {
  documentId: string;
  kind: string;
  title: string;
  passage: string;
  relevance: number;
};

export function assembleHandoffAnswer(
  matches: QueryMatch[],
  ranking: RerankResult[],
): { answer: string; handoffReady: boolean; evidence: Evidence[] } {
  const evidence = ranking.flatMap((rank) => {
    const match = matches[rank.index];
    return match ? [{
      documentId: match.metadata.document_id,
      kind: match.metadata.document_kind,
      title: match.metadata.title,
      passage: match.metadata.text,
      relevance: rank.score,
    }] : [];
  });
  const kinds = new Set(evidence.map((item) => item.kind));
  const handoffReady = kinds.has("seller_asset") && kinds.has("buyer_update") && kinds.has("order_handoff");
  const answer = evidence.length === 0
    ? "No matching marketplace passage was found."
    : evidence.map((item) => item.passage).join("\n\n");
  return { answer, handoffReady, evidence };
}
