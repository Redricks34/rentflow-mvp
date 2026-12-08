import { MongoCollection, type MongoDocument } from '../../../shared/mongoAdapter.ts';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type PaymentStatus = 'SCHEDULED' | 'PAID' | 'OVERDUE';

export interface PaymentSubDoc {
  id: string;
  contractId: string;
  amount: number;
  dueDate: string;
  status: PaymentStatus;
  paidAt: string | null;
}

export interface LeaseContractSubDoc {
  id: string;
  bookingId: string;
  contractNumber: string;
  signedAt: string;
  depositAmount: number;
  status: 'ACTIVE' | 'TERMINATED' | 'COMPLETED';
  payments: PaymentSubDoc[];
}

export interface BookingDoc extends MongoDocument {
  propertyId: string;
  tenantId: string;
  landlordId: string;
  startDate: string;
  endDate: string;
  monthlyPrice: number;
  totalAmount: number;
  status: BookingStatus;
  comment: string;
  createdAt: string;
  contract: LeaseContractSubDoc | null;
}

export class BookingModel {
  private readonly collection = new MongoCollection<BookingDoc>('booking_db', 'bookings');
  private seq = 1;

  public nextSequence(): number {
    return this.seq++;
  }

  public async hasDateConflict(propertyId: string, startDate: string, endDate: string): Promise<boolean> {
    const found = await this.collection.findOne(
      (b) =>
        b.propertyId === propertyId &&
        (b.status === 'PENDING' || b.status === 'CONFIRMED') &&
        b.startDate < endDate &&
        b.endDate > startDate,
    );
    return found !== null;
  }

  public async create(doc: Omit<BookingDoc, '_id'>): Promise<BookingDoc> {
    return this.collection.insertOne(doc);
  }

  public async findAll(filter?: { tenantId?: string; landlordId?: string }): Promise<BookingDoc[]> {
    return this.collection.find((b) => {
      if (filter?.tenantId && b.tenantId !== filter.tenantId) return false;
      if (filter?.landlordId && b.landlordId !== filter.landlordId) return false;
      return true;
    });
  }

  public async findById(id: string): Promise<BookingDoc | null> {
    return this.collection.findOne((b) => b._id === id);
  }

  public async updateById(id: string, updater: (doc: BookingDoc) => BookingDoc): Promise<BookingDoc | null> {
    return this.collection.findOneAndUpdate((b) => b._id === id, updater);
  }

  public async payInvoice(paymentId: string): Promise<PaymentSubDoc | null> {
    const all = await this.collection.find();
    for (const b of all) {
      if (!b.contract) continue;
      const target = b.contract.payments.find((p) => p.id === paymentId);
      if (target) {
        let updatedPay: PaymentSubDoc | null = null;
        await this.collection.findOneAndUpdate(
          (doc) => doc._id === b._id,
          (doc) => {
            if (doc.contract) {
              for (const pay of doc.contract.payments) {
                if (pay.id === paymentId) {
                  pay.status = 'PAID';
                  pay.paidAt = new Date().toISOString();
                  updatedPay = { ...pay };
                }
              }
            }
            return doc;
          },
        );
        return updatedPay;
      }
    }
    return null;
  }
}
