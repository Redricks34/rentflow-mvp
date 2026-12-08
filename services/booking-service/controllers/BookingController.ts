import { BookingModel, type BookingStatus } from '../models/BookingModel.ts';
import { BookingView } from '../views/BookingView.ts';

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
};

export class BookingController {
  private readonly model = new BookingModel();

  public async create(input: {
    propertyId: string;
    tenantId: string;
    landlordId: string;
    startDate: string;
    endDate: string;
    monthlyPrice: number;
    comment?: string;
  }) {
    const startMs = Date.parse(input.startDate);
    const endMs = Date.parse(input.endDate);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      throw new Error('VALIDATION_ERROR: Дата выезда должна быть позже даты заезда');
    }
    const conflict = await this.model.hasDateConflict(input.propertyId, input.startDate, input.endDate);
    if (conflict) {
      throw new Error('CONFLICT: Выбранные даты пересекаются с существующей бронью для данного объекта');
    }
    const days = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
    const totalAmount = Math.round((days / 30) * input.monthlyPrice * 100) / 100;
    const created = await this.model.create({
      propertyId: input.propertyId,
      tenantId: input.tenantId,
      landlordId: input.landlordId,
      startDate: input.startDate,
      endDate: input.endDate,
      monthlyPrice: input.monthlyPrice,
      totalAmount,
      status: 'PENDING',
      comment: input.comment ?? '',
      createdAt: new Date().toISOString(),
      contract: null,
    });
    return BookingView.render(created);
  }

  public async list(filter?: { tenantId?: string; landlordId?: string }) {
    const docs = await this.model.findAll(filter);
    return BookingView.renderList(docs);
  }

  public async updateStatus(bookingId: string, newStatus: BookingStatus) {
    const existing = await this.model.findById(bookingId);
    if (!existing) throw new Error('NOT_FOUND: Бронирование не найдено');
    if (!ALLOWED_TRANSITIONS[existing.status].includes(newStatus)) {
      throw new Error(`VALIDATION_ERROR: Недопустимый переход статуса ${existing.status} -> ${newStatus}`);
    }
    const updated = await this.model.updateById(bookingId, (doc) => {
      doc.status = newStatus;
      if (newStatus === 'CONFIRMED' && !doc.contract) {
        const seq = this.model.nextSequence();
        const contractId = `ctr-${String(seq).padStart(5, '0')}`;
        doc.contract = {
          id: contractId,
          bookingId: doc._id,
          contractNumber: `RF-2026-${String(seq).padStart(5, '0')}`,
          signedAt: new Date().toISOString(),
          depositAmount: doc.monthlyPrice,
          status: 'ACTIVE',
          payments: [
            {
              id: `pay-${String(seq).padStart(5, '0')}`,
              contractId,
              amount: doc.monthlyPrice,
              dueDate: doc.startDate,
              status: 'SCHEDULED',
              paidAt: null,
            },
          ],
        };
      }
      return doc;
    });
    if (!updated) throw new Error('NOT_FOUND: Не удалось обновить бронирование');
    return BookingView.render(updated);
  }

  public async payInvoice(paymentId: string) {
    const paid = await this.model.payInvoice(paymentId);
    if (!paid) throw new Error('NOT_FOUND: Платёж не найден');
    return BookingView.renderPayment(paid);
  }
}
