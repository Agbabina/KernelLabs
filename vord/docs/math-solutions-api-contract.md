# Math solutions API contract

The frontend works without this API: solutions are saved on the device (IndexedDB) and no request
is made. This file is the agreement for the backend to be written against. Nothing here exists yet.

All bodies are JSON (`Content-Type: application/json`). Times are milliseconds since 1970 (UTC).
Ids are UUIDs made by the client, so work created offline keeps its id when it is uploaded.

## Types

```ts
interface SolutionDocument {
  version: 1
  question: { text: string; lines: string[] }
  blocks: Block[]                      // in reading order
}

type Block =
  | { id: string; type: 'heading'; text: string }
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'equation'; lines: string[]; inline?: boolean }
  | { id: string; type: 'step'; text: string; lines: string[] }
  | { id: string; type: 'answer'; text: string; lines: string[] }
  | { id: string; type: 'callout'; kind: 'note' | 'tip' | 'warning' | 'key'; text: string }
  | { id: string; type: 'image'; src: string; caption: string }   // src: data:image/jpeg;base64,...
```

Text fields may hold inline maths as `⟦latex⟧`, `**bold**` and `==highlight==`.

`lines` holds MathLive's LaTeX (`latex-expanded`), one string per line of working. Store it exactly as
sent; empty boxes (`\placeholder{}`) are valid. Step numbers are not stored; they follow block order.

```ts
interface CreateSolutionRequest { id: string; title: string; document: SolutionDocument; createdAt: number; updatedAt: number }
interface UpdateSolutionRequest { title: string; document: SolutionDocument; updatedAt: number; baseUpdatedAt: number }
interface SolutionResponse      { id: string; title: string; document: SolutionDocument; createdAt: number; updatedAt: number }
interface SolutionSummary       { id: string; title: string; createdAt: number; updatedAt: number }
interface SolutionListResponse  { items: SolutionSummary[]; nextCursor: string | null }
interface ErrorResponse         { message: string }
```

## Endpoints

| Method and path | Request | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/solutions` | `CreateSolutionRequest` | `201` `SolutionResponse` | `400`, `409` id already used, `413` |
| `GET /api/solutions?limit=50&cursor=` | — | `200` `SolutionListResponse`, newest first | `400` |
| `GET /api/solutions/{id}` | — | `200` `SolutionResponse` | `404` |
| `PUT /api/solutions/{id}` | `UpdateSolutionRequest` | `200` `SolutionResponse` | `400`, `404`, `409` changed since `baseUpdatedAt`, `413` |
| `DELETE /api/solutions/{id}` | — | `204` | `404` |

## Rules for the backend

- Suggested limits: title 200 characters, 500 blocks, 10 MB per request (images are inside the document).
- Accept image `src` only as `data:image/...` URLs, never remote addresses.
- Before this is public it needs sign-in, and every solution must be readable only by its owner.
