import { UserModel, type UserRole } from '../models/UserModel.ts';
import { UserView } from '../views/UserView.ts';
import { hashPassword, verifyPassword, signJwt, verifyJwt } from '../../../shared/security.ts';

export interface RegisterDTO {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role: UserRole;
}

export class AuthController {
  private readonly model = new UserModel();

  public async register(input: RegisterDTO) {
    if (!input.email || input.password.length < 6) {
      throw new Error('VALIDATION_ERROR: Некорректный email или длина пароля (< 6 символов)');
    }
    const exists = await this.model.findByEmail(input.email);
    if (exists) {
      throw new Error('CONFLICT: Пользователь с таким email уже зарегистрирован');
    }
    const created = await this.model.create({
      email: input.email,
      fullName: input.fullName.trim(),
      phone: input.phone ?? null,
      role: input.role ?? 'TENANT',
      passwordHash: hashPassword(input.password),
    });
    const token = signJwt({
      sub: created._id,
      email: created.email,
      role: created.role,
      fullName: created.fullName,
    });
    return UserView.renderAuthPayload(token, created);
  }

  public async login(email: string, password: string) {
    const user = await this.model.findByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new Error('UNAUTHORIZED: Неверный email или пароль');
    }
    const token = signJwt({
      sub: user._id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });
    return UserView.renderAuthPayload(token, user);
  }

  public async me(authHeader?: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new Error('UNAUTHORIZED: Отсутствует заголовок Authorization Bearer');
    }
    const claims = verifyJwt(authHeader.slice(7).trim());
    if (!claims) {
      throw new Error('UNAUTHORIZED: Недействительный или просроченный JWT-токен');
    }
    const user = await this.model.findById(claims.sub);
    if (!user) throw new Error('NOT_FOUND: Пользователь не найден');
    return UserView.renderUser(user);
  }
}
