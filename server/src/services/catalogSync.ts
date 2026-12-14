import type { CatalogEnrichment } from './catalogEnrichment.js';
import type { ParksCatalog } from './parksCatalog.js';

interface CatalogSyncDeps {
  catalog: Pick<ParksCatalog, 'sync' | 'isStale'>;
  enrichment: Pick<CatalogEnrichment, 'sync'>;
  logger: Pick<Console, 'info'>;
}

/**
 * The one catalog sequence, shared by the boot sync and the sync script: the
 * parks first, then the enrichment that maps onto them.
 * @throws UpstreamUnavailableError when `/parks` fails; enrichment is then skipped.
 *   A failed enrichment source is logged by the enrichment and does not fail the run.
 */
export const syncCatalog = async ({
  catalog,
  enrichment,
  logger,
}: CatalogSyncDeps) => {
  const parkIdByCode = await catalog.sync();
  logger.info(`NPS parks synced: ${parkIdByCode.size}`);
  await enrichment.sync(parkIdByCode);
};

/** Runs `syncCatalog` only when the stored catalog is stale. */
export const syncIfStale = async (deps: CatalogSyncDeps) => {
  if (await deps.catalog.isStale()) {
    await syncCatalog(deps);
  }
};
