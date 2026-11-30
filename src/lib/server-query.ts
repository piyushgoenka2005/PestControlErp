export type ServerLoadResult<T> =
  | { ok: true; data: T }
  | { ok: false; hasDatabaseUrl: boolean; errorName: string };

/**
 * Executes a Server Component data loader and captures database/connectivity failures
 * cleanly so pages can render a styled diagnostic banner instead of crashing RSC streaming.
 */
export async function loadServerData<T>(
  loader: () => Promise<T>,
  context: string
): Promise<ServerLoadResult<T>> {
  try {
    const data = await loader();
    return { ok: true, data };
  } catch (error) {
    console.error(`[SERVER_LOAD_FAILED:${context}]`, error);
    return {
      ok: false,
      hasDatabaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
      errorName: error instanceof Error ? error.name : "UnknownError",
    };
  }
}
