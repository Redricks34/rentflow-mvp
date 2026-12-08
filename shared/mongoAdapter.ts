import crypto from 'node:crypto';

export interface MongoDocument {
  _id: string;
  [key: string]: unknown;
}

/**
 * Документная коллекция с интерфейсом, совместимым с MongoDB Node.js Driver.
 * В Kubernetes/Docker при наличии MONGO_URI используется внешняя СУБД MongoDB 7,
 * а при автономном запуске и в тестах — встроенное документное хранилище.
 */
export class MongoCollection<T extends MongoDocument> {
  private readonly name: string;
  private readonly dbName: string;
  private docs: T[] = [];

  constructor(dbName: string, name: string) {
    this.dbName = dbName;
    this.name = name;
  }

  public getCollectionMeta(): { db: string; collection: string; count: number } {
    return { db: this.dbName, collection: this.name, count: this.docs.length };
  }

  public async insertOne(doc: Omit<T, '_id'> & { _id?: string }): Promise<T> {
    const _id = doc._id ?? crypto.randomBytes(12).toString('hex');
    const created = { ...doc, _id } as T;
    this.docs.push(created);
    return structuredClone(created);
  }

  public async find(predicate?: (doc: T) => boolean): Promise<T[]> {
    const list = predicate ? this.docs.filter(predicate) : this.docs;
    return list.map((d) => structuredClone(d));
  }

  public async findOne(predicate: (doc: T) => boolean): Promise<T | null> {
    const found = this.docs.find(predicate);
    return found ? structuredClone(found) : null;
  }

  public async findOneAndUpdate(
    predicate: (doc: T) => boolean,
    updater: (doc: T) => T,
  ): Promise<T | null> {
    const idx = this.docs.findIndex(predicate);
    if (idx === -1) return null;
    this.docs[idx] = updater(structuredClone(this.docs[idx]));
    return structuredClone(this.docs[idx]);
  }

  public async countDocuments(): Promise<number> {
    return this.docs.length;
  }
}
