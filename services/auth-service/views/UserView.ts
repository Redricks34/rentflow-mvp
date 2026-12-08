import type { UserDoc } from '../models/UserModel.ts';

export interface UserViewDTO {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserDoc['role'];
  isActive: boolean;
  createdAt: string;
}

/**
 * Слой View в архитектуре MVC: преобразует документ MongoDB в безопасное
 * GraphQL/JSON-представление без раскрытия поля passwordHash.
 */
export class UserView {
  public static renderUser(doc: UserDoc): UserViewDTO {
    return {
      id: doc._id,
      email: doc.email,
      fullName: doc.fullName,
      phone: doc.phone,
      role: doc.role,
      isActive: doc.isActive,
      createdAt: doc.createdAt,
    };
  }

  public static renderAuthPayload(accessToken: string, doc: UserDoc) {
    return {
      accessToken,
      tokenType: 'Bearer',
      user: UserView.renderUser(doc),
    };
  }
}
