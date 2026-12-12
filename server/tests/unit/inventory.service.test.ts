import { EventStatus, type Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/lib/prisma.js';
import {
  addEventSeatsCapacity,
  type LockedBookableEventRow,
  releaseLockedEventTickets,
  reserveLockedEventTickets,
  setLockedEventTotalCapacity,
} from '../../src/modules/inventory/inventory.service.js';
import { AppError } from '../../src/utils/AppError.js';

function createLockedRow(overrides: Partial<LockedBookableEventRow> = {}): LockedBookableEventRow {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    code: 'EVT-2026-INV001',
    name: 'Inventory Unit Test Event',
    venue: 'Main Arena',
    category: 'Music',
    status: EventStatus.PUBLISHED,
    eventDateTime: new Date('2027-01-01T10:00:00.000Z'),
    ticketPricePaise: 100000n,
    totalSeats: 100,
    availableSeats: 80,
    deletedAt: null,
    hasStarted: false,
    ...overrides,
  };
}

function createMockTx(confirmedTickets: number) {
  const aggregate = vi.fn().mockResolvedValue({ _sum: { ticketCount: confirmedTickets } });
  const update = vi.fn().mockImplementation(async ({ data }) => ({
    ...createLockedRow(),
    ...data,
  }));

  const tx = {
    booking: { aggregate },
    event: { update },
  } as unknown as Prisma.TransactionClient;

  return { tx, aggregate, update };
}

describe('InventoryService unit contract', () => {
  it('rejects non-positive or fractional quantities across all inventory operations', async () => {
    const row = createLockedRow();
    const { tx, update } = createMockTx(20);

    for (const badQty of [0, -2, 1.5]) {
      await expect(reserveLockedEventTickets(tx, row, badQty)).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
      await expect(releaseLockedEventTickets(tx, row, badQty)).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
      await expect(addEventSeatsCapacity(tx, row, badQty)).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
      await expect(setLockedEventTotalCapacity(tx, row, badQty)).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }

    expect(update).not.toHaveBeenCalled();
  });

  it('mutates inventory strictly via the caller transaction client without opening independent transactions', async () => {
    const txSpy = vi.spyOn(prisma, '$transaction');
    const row = createLockedRow({ totalSeats: 50, availableSeats: 40 });
    const { tx, update } = createMockTx(10);

    await reserveLockedEventTickets(tx, row, 5);
    expect(update).toHaveBeenCalledWith({
      where: { id: row.id },
      data: { availableSeats: 35 },
    });

    await releaseLockedEventTickets(tx, row, 5);
    expect(update).toHaveBeenCalledWith({
      where: { id: row.id },
      data: { availableSeats: 45 },
    });

    expect(txSpy).not.toHaveBeenCalled();
    txSpy.mockRestore();
  });

  it('throws 409 INVENTORY_INVARIANT_VIOLATION whenever totalSeats != availableSeats + confirmedTickets', async () => {
    const corruptedRow = createLockedRow({ totalSeats: 50, availableSeats: 50 });
    const { tx, update } = createMockTx(10);

    for (const op of [
      () => reserveLockedEventTickets(tx, corruptedRow, 1),
      () => releaseLockedEventTickets(tx, corruptedRow, 1),
      () => addEventSeatsCapacity(tx, corruptedRow, 10),
      () => setLockedEventTotalCapacity(tx, corruptedRow, 60),
    ]) {
      await expect(op()).rejects.toBeInstanceOf(AppError);
      await expect(op()).rejects.toMatchObject({
        statusCode: 409,
        code: 'INVENTORY_INVARIANT_VIOLATION',
      });
    }

    expect(update).not.toHaveBeenCalled();
  });
});
