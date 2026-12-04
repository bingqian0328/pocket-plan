export type CloudTable = "categories" | "expenses" | "goals" | "assets" | "settings";
export type PageRequest = {
  table: CloudTable;
  userId: string;
  orderColumn: "id" | "user_id";
  from: number;
  to: number;
};
type PageResult = {
  data: Record<string, unknown>[] | null;
  error: { message: string } | null;
};

/** Read every owned row, using each table's actual primary key for stable paging. */
export async function readAllUserRows(
  table: CloudTable,
  userId: string,
  fetchPage: (request: PageRequest) => Promise<PageResult>,
): Promise<Record<string, unknown>[]> {
  const all: Record<string, unknown>[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage({
      table,
      userId,
      orderColumn: table === "settings" ? "user_id" : "id",
      from,
      to: from + pageSize - 1,
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error(`No data returned while loading ${table}. Please retry.`);
    all.push(...data);
    if (data.length < pageSize) return all;
  }
}
