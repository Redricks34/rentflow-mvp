import type { BookingDoc, PaymentSubDoc } from '../models/BookingModel.ts';

export class BookingView {
  public static render(doc: BookingDoc) {
    return {
      id: doc._id,
      propertyId: doc.propertyId,
      tenantId: doc.tenantId,
      landlordId: doc.landlordId,
      startDate: doc.startDate,
      endDate: doc.endDate,
      monthlyPrice: doc.monthlyPrice,
      totalAmount: doc.totalAmount,
      status: doc.status,
      comment: doc.comment,
      createdAt: doc.createdAt,
      contract: doc.contract,
    };
  }

  public static renderList(docs: BookingDoc[]) {
    return docs.map((d) => BookingView.render(d));
  }

  public static renderPayment(pay: PaymentSubDoc) {
    return { ...pay };
  }
}
