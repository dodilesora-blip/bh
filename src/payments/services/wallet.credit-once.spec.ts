import { WalletService } from './wallet.service';

const OWNER = '507f1f77bcf86cd799439022';

function build(modifiedCount: number) {
  const wallets: any = {
    findOne: jest.fn().mockResolvedValue({ _id: 'w1' }),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount }),
  };
  return { wallets, service: new WalletService(wallets, {} as any, {} as any, {} as any) };
}

describe('creditOnce', () => {
  it('adds the money in one update that only applies while the reference is new', async () => {
    const { service, wallets } = build(1);
    await expect(service.creditOnce(OWNER, 63_000, 'Rent: $tudio', 'RENT-1')).resolves.toBe(true);
    const [filter, [{ $set }]] = wallets.updateOne.mock.calls[0];
    expect(filter).toEqual({ _id: 'w1', 'transactions.reference': { $ne: 'RENT-1' } });
    expect($set.balance).toEqual({ $add: ['$balance', 63_000] });
    expect($set.availableBalance.$add[1]).toBe(63_000);
    expect($set.transactions.$concatArrays[0][0]).toMatchObject({ type: 'credit', amount: 63_000, description: { $literal: 'Rent: $tudio' } });
  });

  it('says so when it was already credited, and refuses an empty amount', async () => {
    await expect(build(0).service.creditOnce(OWNER, 1, 'x', 'RENT-1')).resolves.toBe(false);
    const { service, wallets } = build(1);
    await expect(service.creditOnce(OWNER, 0, 'x', 'RENT-1')).rejects.toThrow();
    expect(wallets.updateOne).not.toHaveBeenCalled();
  });
});
