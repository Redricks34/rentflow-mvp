import { MongoCollection, type MongoDocument } from '../../../shared/mongoAdapter.ts';

export type PropertyType = 'APARTMENT' | 'STUDIO' | 'HOUSE' | 'COMMERCIAL';

export interface PropertyDoc extends MongoDocument {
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
  isAvailable: boolean;
  createdAt: string;
}

export interface PropertyFilter {
  city?: string;
  propertyType?: PropertyType;
  maxPrice?: number;
  rooms?: number;
}

export class PropertyModel {
  private readonly collection = new MongoCollection<PropertyDoc>('property_db', 'properties');
  private seeded = false;

  public async ensureSeed(): Promise<void> {
    if (this.seeded || (await this.collection.countDocuments()) > 0) return;
    this.seeded = true;
    const now = new Date().toISOString();
    await this.collection.insertOne({
      _id: 'prop-101',
      landlordId: 'landlord-01',
      title: '2-комнатная квартира у м. Юго-Западная',
      description: 'Светлая квартира после дизайнерского ремонта, полностью меблирована, бытовая техника, панорамный балкон.',
      propertyType: 'APARTMENT',
      city: 'Москва',
      address: 'пр-т Вернадского, д. 86, корп. 2',
      areaSqm: 58.5,
      rooms: 2,
      pricePerMonth: 85000,
      depositAmount: 85000,
      isAvailable: true,
      createdAt: now,
    });
    await this.collection.insertOne({
      _id: 'prop-102',
      landlordId: 'landlord-01',
      title: 'Современная студия в ЖК «Символ»',
      description: 'Компактная студия с эргономичной планировкой, кондиционером и рабочим местом для удалённой работы.',
      propertyType: 'STUDIO',
      city: 'Москва',
      address: 'ул. Золоторожский Вал, д. 11',
      areaSqm: 31.0,
      rooms: 1,
      pricePerMonth: 62000,
      depositAmount: 62000,
      isAvailable: true,
      createdAt: now,
    });
    await this.collection.insertOne({
      _id: 'prop-103',
      landlordId: 'landlord-02',
      title: 'Загородный дом в Новой Москве',
      description: 'Двухэтажный коттедж с террасой, участком 8 соток, парковкой на 2 авто и оптоволоконным интернетом.',
      propertyType: 'HOUSE',
      city: 'Москва',
      address: 'пос. Сосенское, КП Дубровка, ул. Сосновая, 14',
      areaSqm: 145.0,
      rooms: 4,
      pricePerMonth: 165000,
      depositAmount: 165000,
      isAvailable: true,
      createdAt: now,
    });
  }

  public async findAll(filter?: PropertyFilter): Promise<PropertyDoc[]> {
    await this.ensureSeed();
    return this.collection.find((p) => {
      if (!p.isAvailable) return false;
      if (filter?.city && !p.city.toLowerCase().includes(filter.city.toLowerCase())) return false;
      if (filter?.propertyType && p.propertyType !== filter.propertyType) return false;
      if (filter?.maxPrice && p.pricePerMonth > filter.maxPrice) return false;
      if (filter?.rooms && p.rooms !== filter.rooms) return false;
      return true;
    });
  }

  public async findById(id: string): Promise<PropertyDoc | null> {
    await this.ensureSeed();
    return this.collection.findOne((p) => p._id === id);
  }

  public async create(data: Omit<PropertyDoc, '_id' | 'createdAt' | 'isAvailable'>): Promise<PropertyDoc> {
    await this.ensureSeed();
    return this.collection.insertOne({
      ...data,
      isAvailable: true,
      createdAt: new Date().toISOString(),
    });
  }
}
