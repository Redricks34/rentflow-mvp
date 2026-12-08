import React, { useEffect, useState } from 'react';
import { apiFetch, Booking, Property, User } from './api/client';

const TYPE_LABELS: Record<string, string> = {
  apartment: 'Квартира',
  studio: 'Студия',
  house: 'Загородный дом',
  commercial: 'Коммерческая',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждено (Договор активен)',
  rejected: 'Отклонено',
  cancelled: 'Отменено',
  completed: 'Завершено',
};

export const App: React.FC = () => {
  const [tab, setTab] = useState<'catalog' | 'bookings' | 'landlord'>('catalog');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [cityFilter, setCityFilter] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const loadProperties = async () => {
    const params = new URLSearchParams();
    if (cityFilter) params.set('city', cityFilter);
    if (maxPrice) params.set('max_price', maxPrice);
    const data = await apiFetch<Property[]>(`/api/v1/properties?${params.toString()}`);
    setProperties(data);
  };

  const loadBookings = async () => {
    const data = await apiFetch<Booking[]>('/api/v1/bookings', {}, token);
    setBookings(data);
  };

  useEffect(() => {
    loadProperties().catch(() => {});
  }, []);

  useEffect(() => {
    if (tab !== 'catalog') loadBookings().catch(() => {});
  }, [tab]);

  const handleDemoLogin = async (role: 'tenant' | 'landlord') => {
    const email = role === 'tenant' ? 'tenant@rentflow.ru' : 'landlord@rentflow.ru';
    try {
      const res = await apiFetch<{ access_token: string; user: User }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: 'DemoPassword123' }),
      });
      setToken(res.access_token);
      setUser(res.user);
      setMessage(`Выполнен вход как ${res.user.full_name} (${role})`);
    } catch {
      const res = await apiFetch<{ access_token: string; user: User }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password: 'DemoPassword123',
          full_name: role === 'tenant' ? 'Родионов Максим Николаевич' : 'Иванов Сергей Петрович',
          role,
        }),
      });
      setToken(res.access_token);
      setUser(res.user);
      setMessage(`Создан демо-профиль: ${res.user.full_name}`);
    }
  };

  const handleBook = async (prop: Property) => {
    const tenantId = user?.id || 2;
    try {
      await apiFetch<Booking>('/api/v1/bookings', {
        method: 'POST',
        body: JSON.stringify({
          property_id: prop.id,
          tenant_id: tenantId,
          landlord_id: prop.landlord_id,
          start_date: '2026-12-01',
          end_date: '2027-03-01',
          monthly_price: prop.price_per_month,
          comment: 'Заявка оформлена через веб-портал RentFlow',
        }),
      }, token);
      setMessage(`Заявка на бронирование объекта «${prop.title}» успешно отправлена`);
    } catch (e: any) {
      setMessage(e.message);
    }
  };

  const handleStatusChange = async (id: number, status: 'confirmed' | 'rejected') => {
    await apiFetch(`/api/v1/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }, token);
    await loadBookings();
    setMessage(`Статус заявки #${id} обновлён: ${STATUS_LABELS[status]}`);
  };

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="brand">RentFlow<span>MVP</span></div>
        <nav className="nav-tabs">
          <button className={tab === 'catalog' ? 'active' : ''} onClick={() => setTab('catalog')}>Каталог объектов</button>
          <button className={tab === 'bookings' ? 'active' : ''} onClick={() => setTab('bookings')}>Бронирования и договоры</button>
          <button className={tab === 'landlord' ? 'active' : ''} onClick={() => setTab('landlord')}>Кабинет арендодателя</button>
        </nav>
        <div className="auth-controls">
          {user ? (
            <span className="user-badge">{user.full_name} ({user.role})</span>
          ) : (
            <>
              <button className="btn-outline" onClick={() => handleDemoLogin('tenant')}>Войти (Арендатор)</button>
              <button className="btn-primary" onClick={() => handleDemoLogin('landlord')}>Войти (Арендодатель)</button>
            </>
          )}
        </div>
      </header>

      {message && <div className="toast">{message}</div>}

      <main className="container">
        {tab === 'catalog' && (
          <section>
            <div className="filters">
              <input placeholder="Город (например, Москва)" value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} />
              <input type="number" placeholder="Макс. цена / мес, ₽" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
              <button className="btn-primary" onClick={loadProperties}>Найти</button>
            </div>
            <div className="grid">
              {properties.map((p) => (
                <article className="card" key={p.id}>
                  <div className="card-header">
                    <span className="chip">{TYPE_LABELS[p.property_type] || p.property_type}</span>
                    <span className="price">{p.price_per_month.toLocaleString('ru-RU')} ₽/мес</span>
                  </div>
                  <h3>{p.title}</h3>
                  <p className="address">{p.city}, {p.address}</p>
                  <p className="meta">{p.rooms} комн. • {p.area_sqm} м² • Залог {p.deposit_amount.toLocaleString('ru-RU')} ₽</p>
                  <p className="desc">{p.description}</p>
                  <button className="btn-primary full" onClick={() => handleBook(p)}>Забронировать</button>
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === 'bookings' && (
          <section>
            <h2>Мои бронирования и электронные договоры</h2>
            {bookings.map((b) => (
              <div className="booking-row" key={b.id}>
                <div>
                  <strong>Заявка #{b.id}</strong> (Объект #{b.property_id}) — {b.start_date} → {b.end_date}
                  <div className="meta">Итого: {b.total_amount.toLocaleString('ru-RU')} ₽ • Статус: {STATUS_LABELS[b.status]}</div>
                  {b.contract && <div className="contract-tag">Договор № {b.contract.contract_number} (активен)</div>}
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === 'landlord' && (
          <section>
            <h2>Входящие заявки арендаторов</h2>
            {bookings.map((b) => (
              <div className="booking-row" key={b.id}>
                <div>
                  <strong>Заявка #{b.id}</strong> — Объект #{b.property_id} ({b.start_date} — {b.end_date})
                  <div className="meta">Статус: {STATUS_LABELS[b.status]} • {b.total_amount.toLocaleString('ru-RU')} ₽</div>
                </div>
                {b.status === 'pending' && (
                  <div className="actions">
                    <button className="btn-primary" onClick={() => handleStatusChange(b.id, 'confirmed')}>Подтвердить</button>
                    <button className="btn-outline" onClick={() => handleStatusChange(b.id, 'rejected')}>Отклонить</button>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};
