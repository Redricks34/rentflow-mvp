import { MongoCollection, type MongoDocument } from '../../../shared/mongoAdapter.ts';

export type UserRole = 'TENANT' | 'LANDLORD' | 'ADMIN';

export interface UserDoc extends MongoDocument {
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
}

export class UserModel {
  private readonly collection = new MongoCollection<UserDoc>('auth_db', 'users');

  public async findByEmail(email: string): Promise<UserDoc | null> {
    const normalized = email.trim().toLowerCase();
    return this.collection.findOne((u) => u.email === normalized);
  }

  public async findById(id: string): Promise<UserDoc | null> {
    return this.collection.findOne((u) => u._id === id);
  }

  public async create(data: Omit<UserDoc, '_id' | 'createdAt' | 'isActive'>): Promise<UserDoc> {
    return this.collection.insertOne({
      ...data,
      email: data.email.trim().toLowerCase(),
      isActive: true,
      createdAt: new Date().toISOString(),
    });
  }
}
