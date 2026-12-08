import type { PropertyDoc } from '../models/PropertyModel.ts';

export class PropertyView {
  public static render(doc: PropertyDoc) {
    return {
      id: doc._id,
      landlordId: doc.landlordId,
      title: doc.title,
      description: doc.description,
      propertyType: doc.propertyType,
      city: doc.city,
      address: doc.address,
      areaSqm: doc.areaSqm,
      rooms: doc.rooms,
      pricePerMonth: doc.pricePerMonth,
      depositAmount: doc.depositAmount,
      isAvailable: doc.isAvailable,
      createdAt: doc.createdAt,
    };
  }

  public static renderList(docs: PropertyDoc[]) {
    return docs.map((d) => PropertyView.render(d));
  }
}
