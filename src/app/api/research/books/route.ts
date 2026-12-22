import { json } from "@/lib/medical/route-utils";
import { searchBookshelf } from "@/lib/research/bookshelf";
import { upstreamMessage } from "@/lib/research/http";
import { bookshelfQuery, readSearch } from "@/lib/research/query";
import { limitOr } from "@/lib/research/route";

/** GET /api/research/books?q=&topic= → NCBI Bookshelf chapters (textbook background). */
export async function GET(request: Request) {
  const refused = limitOr(request, 40);
  if (refused) return refused;
  const search = readSearch(new URL(request.url).searchParams);
  if ("error" in search) return json({ error: search.error }, 400);
  const term = bookshelfQuery(search);
  if (!term) return json({ papers: [], total: 0 });
  try {
    return json(await searchBookshelf(term), 200, 3600);
  } catch (err) {
    return json({ error: upstreamMessage(err, "NCBI Bookshelf") }, 502);
  }
}
