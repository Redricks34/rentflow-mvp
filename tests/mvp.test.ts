import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type http from 'node:http';

import { startAuthService } from '../services/auth-service/server.ts';
import { startPropertyService } from '../services/property-service/server.ts';
import { startBookingService } from '../services/booking-service/server.ts';
import { startApiGateway } from '../gateway/src/gateway.ts';

const GW_URL = 'http://127.0.0.1:4100/graphql';
const servers: http.Server[] = [];

async function gql(query: string, variables: Record<string, unknown> = {}, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const resp = await fetch(GW_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });
  return (await resp.json()) as { data: any; errors?: Array<{ message: string }> };
}

describe('RentFlow GraphQL Microservices Integration Suite', () => {
  let landlordId = '';
  let tenantId = '';
  let tenantToken = '';
  let propertyId = '';
  let bookingId = '';
  let paymentId = '';

  before(async () => {
    servers.push(await startAuthService(4101));
    servers.push(await startPropertyService(4102));
    servers.push(await startBookingService(4103));
    servers.push(
      await startApiGateway({
        port: 4100,
        authUrl: 'http://127.0.0.1:4101',
        propertyUrl: 'http://127.0.0.1:4102',
        bookingUrl: 'http://127.0.0.1:4103',
      }),
    );
  });

  after(async () => {
    for (const s of servers) {
      await new Promise((resolve) => s.close(resolve));
    }
  });

  it('TC-01: Регистрация арендодателя и арендатора через GraphQL mutation register', async () => {
    const rLandlord = await gql(
      'mutation Register($input: RegisterInput!) { register(input: $input) { accessToken user { id role } } }',
      {
        input: {
          email: 'landlord@rentflow.ru',
          password: 'StrongPassword123',
          fullName: 'Иванов Сергей Петрович',
          role: 'LANDLORD',
        },
      },
    );
    assert.equal(rLandlord.errors, undefined);
    landlordId = rLandlord.data.register.user.id;
    assert.equal(rLandlord.data.register.user.role, 'LANDLORD');

    const rTenant = await gql(
      'mutation Register($input: RegisterInput!) { register(input: $input) { accessToken user { id role } } }',
      {
        input: {
          email: 'tenant@rentflow.ru',
          password: 'TenantPassword123',
          fullName: 'Родионов Максим Николаевич',
          role: 'TENANT',
        },
      },
    );
    assert.equal(rTenant.errors, undefined);
    tenantId = rTenant.data.register.user.id;
    tenantToken = rTenant.data.register.accessToken;
    assert.ok(tenantToken.split('.').length === 3);
  });

  it('TC-02: Проверка JWT-профиля пользователя через GraphQL query me', async () => {
    const rMe = await gql('query Me { me { id email role fullName } }', {}, tenantToken);
    assert.equal(rMe.errors, undefined);
    assert.equal(rMe.data.me.email, 'tenant@rentflow.ru');
    assert.equal(rMe.data.me.role, 'TENANT');
  });

  it('TC-03: Поиск в каталоге, создание объекта и инвалидация кэша (Property Service)', async () => {
    const rList = await gql('query Properties { properties { id title pricePerMonth } }');
    assert.ok(rList.data.properties.length >= 3);

    const rCreate = await gql(
      'mutation CreateProp($input: CreatePropertyInput!) { createProperty(input: $input) { id title pricePerMonth } }',
      {
        input: {
          landlordId,
          title: 'Апартаменты в Москва-Сити',
          description: 'Видовые апартаменты на 35 этаже',
          propertyType: 'APARTMENT',
          city: 'Москва',
          address: 'Пресненская наб., д. 8',
          areaSqm: 68.0,
          rooms: 2,
          pricePerMonth: 120000,
          depositAmount: 120000,
        },
      },
    );
    assert.equal(rCreate.errors, undefined);
    propertyId = rCreate.data.createProperty.id;

    const rFiltered = await gql(
      'query Filtered($filter: PropertyFilterInput) { properties(filter: $filter) { id title } }',
      { filter: { city: 'Москва', maxPrice: 130000 } },
    );
    assert.ok(rFiltered.data.properties.some((p: { id: string }) => p.id === propertyId));
  });

  it('TC-04: Создание бронирования и расчёт стоимости (Booking Service)', async () => {
    const rBook = await gql(
      'mutation CreateBooking($input: CreateBookingInput!) { createBooking(input: $input) { id status totalAmount } }',
      {
        input: {
          propertyId,
          tenantId,
          landlordId,
          startDate: '2026-12-10',
          endDate: '2027-03-10',
          monthlyPrice: 120000,
          comment: 'Долгосрочная аренда',
        },
      },
    );
    assert.equal(rBook.errors, undefined);
    bookingId = rBook.data.createBooking.id;
    assert.equal(rBook.data.createBooking.status, 'PENDING');
    assert.equal(rBook.data.createBooking.totalAmount, 360000);
  });

  it('TC-05: Защита от двойного бронирования на пересекающиеся даты (CONFLICT)', async () => {
    const rConflict = await gql(
      'mutation CreateBooking($input: CreateBookingInput!) { createBooking(input: $input) { id } }',
      {
        input: {
          propertyId,
          tenantId: 'other-tenant',
          landlordId,
          startDate: '2027-01-15',
          endDate: '2027-02-15',
          monthlyPrice: 120000,
        },
      },
    );
    assert.ok(rConflict.errors && rConflict.errors[0].message.includes('CONFLICT'));
  });

  it('TC-06: Подтверждение заявки и автогенерация договора и платежа в MongoDB', async () => {
    const rConfirm = await gql(
      'mutation Confirm($bookingId: ID!, $status: BookingStatus!) { updateBookingStatus(bookingId: $bookingId, status: $status) { id status contract { contractNumber payments { id status } } } }',
      { bookingId, status: 'CONFIRMED' },
    );
    assert.equal(rConfirm.errors, undefined);
    assert.equal(rConfirm.data.updateBookingStatus.status, 'CONFIRMED');
    assert.ok(rConfirm.data.updateBookingStatus.contract.contractNumber.startsWith('RF-2026-'));
    paymentId = rConfirm.data.updateBookingStatus.contract.payments[0].id;
  });

  it('TC-07: Оплата первого арендного начисления (payInvoice)', async () => {
    const rPay = await gql(
      'mutation Pay($paymentId: ID!) { payInvoice(paymentId: $paymentId) { id status paidAt } }',
      { paymentId },
    );
    assert.equal(rPay.errors, undefined);
    assert.equal(rPay.data.payInvoice.status, 'PAID');
    assert.ok(rPay.data.payInvoice.paidAt);
  });
});
