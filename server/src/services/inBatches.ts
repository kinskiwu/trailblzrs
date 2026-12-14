const WRITE_BATCH_SIZE = 100;

export const inBatches = async <Operation>(
  operations: Operation[],
  write: (batch: Operation[]) => Promise<unknown>,
) => {
  for (let i = 0; i < operations.length; i += WRITE_BATCH_SIZE) {
    await write(operations.slice(i, i + WRITE_BATCH_SIZE));
  }
};
