import { parseBreedResource } from '../api/guards';
import { MemoryBreedRepository } from '../db/breedRepository';

describe('BreedRepository persistence contract', () => {
  it('persists groups, breeds, single-breed updates, and sync metadata', async () => {
    const repo = new MemoryBreedRepository(false);
    await repo.init();

    await repo.upsertGroups([
      { id: 'g1', name: 'Sporting Group', description: 'Active dogs', breedCount: 32 },
    ]);
    const breed = parseBreedResource(
      {
        id: 'b1',
        attributes: {
          name: 'Labrador Retriever',
          description: 'Friendly family companion.',
          male_weight: { min: 29, max: 36 },
        },
        relationships: { group: { data: { id: 'g1', type: 'group' } } },
      },
      5000
    )!;

    await repo.upsertBreeds([breed]);
    await repo.setSyncMetadata({
      lastSyncedAt: 5000,
      totalRecords: 1,
      isPartial: false,
      failedPages: [],
      lastError: null,
    });

    const groups = await repo.getAllGroups();
    const breeds = await repo.getAllBreeds();
    const single = await repo.getBreedById('b1');
    const meta = await repo.getSyncMetadata();

    expect(groups).toHaveLength(1);
    expect(breeds).toHaveLength(1);
    expect(single?.name).toBe('Labrador Retriever');
    expect(meta.lastSyncedAt).toBe(5000);
  });
});
