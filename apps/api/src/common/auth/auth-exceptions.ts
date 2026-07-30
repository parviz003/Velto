import { HttpStatus } from '@nestjs/common';
import { AppException } from '../errors/app-exception';

export class InvalidCredentialsException extends AppException {
  constructor() {
    super(HttpStatus.UNAUTHORIZED, 'AUTH_INVALID_CREDENTIALS', {
      uz: "Telefon raqami yoki parol noto'g'ri",
      ru: 'Неверный номер телефона или пароль',
      en: 'Invalid phone number or password',
    });
  }
}

export class TooManyLoginAttemptsException extends AppException {
  constructor(retryAfterSeconds: number) {
    super(
      HttpStatus.TOO_MANY_REQUESTS,
      'AUTH_TOO_MANY_ATTEMPTS',
      {
        uz: "Urinishlar soni oshib ketdi. Birozdan so'ng qayta urining",
        ru: 'Слишком много попыток входа. Повторите позже',
        en: 'Too many login attempts. Try again later',
      },
      { retryAfterSeconds },
    );
  }
}

export class SessionExpiredException extends AppException {
  constructor() {
    super(HttpStatus.UNAUTHORIZED, 'AUTH_SESSION_EXPIRED', {
      uz: 'Sessiya muddati tugagan. Qayta kiring',
      ru: 'Сессия истекла. Войдите снова',
      en: 'Your session has expired. Please log in again',
    });
  }
}

export class PermissionDeniedException extends AppException {
  constructor(required: string) {
    super(
      HttpStatus.FORBIDDEN,
      'PERMISSION_DENIED',
      {
        uz: "Sizda bu amal uchun ruxsat yo'q",
        ru: 'У вас нет прав для этого действия',
        en: 'You do not have permission for this action',
      },
      { required },
    );
  }
}

export class AccountBlockedException extends AppException {
  constructor() {
    super(HttpStatus.FORBIDDEN, 'AUTH_ACCOUNT_BLOCKED', {
      uz: 'Hisobingiz bloklangan. Rahbaringizga murojaat qiling',
      ru: 'Ваш аккаунт заблокирован. Обратитесь к руководителю',
      en: 'Your account has been blocked. Contact your manager',
    });
  }
}
