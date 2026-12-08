import { PropertyModel, type PropertyFilter, type PropertyType } from '../models/PropertyModel.ts';
import { PropertyView } from '../views/PropertyView.ts';

export class PropertyController {
  private readonly model = new PropertyModel();
  private readonly cache = new Map<string, { expires: number; data: ReturnType<typeof PropertyView.renderList> }>();

  public async list(filter?: PropertyFilter) {
    const key = JSON.stringify(filter ?? {});
    const cached = this.cache.get(key);
    if (cached && cached.expires > Date.now()) {
      return cached.data;
    }
    const docs = await this.model.findAll(filter);
    const rendered = PropertyView.renderList(docs);
    this.cache.set(key, { expires: Date.now() + 60_000, data: rendered });
    return rendered;
  }

  public async getById(id: string) {
    const doc = await this.model.findById(id);
    if (!doc) throw new Error('NOT_FOUND: Объект недвижимости не найден');
    return PropertyView.render(doc);
  }

  public async create(input: {
    landlordId: string;
    title: string;
    description: string;
    propertyType: PropertyType;
    city: string;
    address: string;
    areaSqm: number;
    rooms: number;
    pricePerMonth: number;
    depositAmount: number;
  }) {
    if (input.pricePerMonth <= 0 || input.areaSqm <= 5) {
      throw new Error('VALIDATION_ERROR: Некорректная стоимость или площадь объекта');
    }
    const doc = await this.model.create(input);
    this.cache.clear();
    return PropertyView.render(doc);
  }
}
