import { z } from 'zod';

import { loginSchema } from '../auth/login.schema';
import { profileSchema } from '../auth/profile.schema';
import { registrationSchema } from '../auth/registration.schema';
import { cityQuerySchema } from '../cities/city.schema';
import { expenseDeleteSchema, expenseSchema } from '../expenses/expense.schema';
import { favoritePageSchema } from '../favorites/favorites.schema';
import { routeQuerySchema } from '../maps/route.schema';
import {
  destinationFiltersSchema,
  placeCitySchema,
  placeSearchSchema,
} from '../places/place.schema';
import {
  invitationSchema,
  invitationTokenSchema,
  invitationVersionSchema,
  memberRoleSchema,
} from '../sharing/sharing.schema';
import {
  activityDeleteSchema,
  activitySchema,
  itineraryOrderSchema,
} from '../trips/itinerary.schema';
import {
  tripDeleteSchema,
  tripListSchema,
  tripPageSchema,
  tripSchema,
  tripUpdateSchema,
} from '../trips/trip.schema';
import type { responses } from './responses';

export const errors = {
  400: 'Проверьте параметры запроса и поля формы',
  401: 'Сессия отсутствует или истекла',
  403: 'Недостаточно прав или запрос отправлен с другого сайта',
  404: 'Объект не найден или недоступен',
  409: 'Данные изменились или действие недоступно в текущем состоянии',
  429: 'Превышен лимит запросов, повторите позже',
  503: 'Сервис временно недоступен',
};

type Operation = {
  tag: string;
  summary: string;
  result: keyof typeof responses | 'png' | null;
  description?: string;
  body?: z.ZodObject;
  query?: z.ZodObject;
  public?: boolean;
  cookie?: string;
  errors?: (keyof typeof errors)[];
  conflict?: string;
};

const auth = 'Аккаунт';
const trips = 'Путешествия';
const plan = 'План по дням';
const budget = 'Бюджет';
const sharing = 'Участники';
const maps = 'Карты и маршруты';
const cities = 'Направления';
const places = 'Места';
const favorites = 'Избранное';
const session = 'Сессионная cookie на 7 дней с флагом HttpOnly';
const expense =
  'Укажите хотя бы одну сумму — плановую или фактическую. В ответе — идентификатор расхода и новая версия поездки';
const tile = 'Координаты x и y должны быть меньше 2 в степени z';

export const operations: Record<string, Operation> = {
  AuthController_register: {
    tag: auth,
    summary: 'Зарегистрироваться',
    body: registrationSchema,
    result: 'Profile',
    public: true,
    cookie: session,
    errors: [429],
    conflict: 'Email уже используется',
  },
  AuthController_login: {
    tag: auth,
    summary: 'Войти',
    body: loginSchema,
    result: 'Profile',
    public: true,
    cookie: session,
    errors: [401, 429],
  },
  AuthController_me: {
    tag: auth,
    summary: 'Получить свой профиль',
    result: 'Profile',
  },
  AuthController_updateProfile: {
    tag: auth,
    summary: 'Изменить имя',
    body: profileSchema,
    result: 'Profile',
  },
  AuthController_logout: {
    tag: auth,
    summary: 'Завершить сессию',
    result: null,
    public: true,
    cookie: 'Удаляет сессионную cookie',
  },

  TripsController_create: {
    tag: trips,
    summary: 'Создать путешествие',
    body: tripSchema,
    result: 'Trip',
    description:
      'Передайте от 1 до 20 разных городов в порядке посещения. Дата окончания должна быть не раньше начала',
  },
  TripsController_list: {
    tag: trips,
    summary: 'Получить свои и совместные поездки',
    query: tripListSchema,
    result: 'Trips',
    description:
      'Для фильтров active, upcoming и past укажите текущую дату в date',
  },
  TripsController_upcoming: {
    tag: trips,
    summary: 'Найти две ближайшие или текущие поездки',
    query: z.object({ date: z.iso.date() }),
    result: 'Upcoming',
  },
  TripsController_overview: {
    tag: trips,
    summary: 'Получить обзор поездки с планом, участниками и бюджетом',
    result: 'Overview',
  },
  TripsController_get: {
    tag: trips,
    summary: 'Получить путешествие',
    result: 'Trip',
  },
  TripsController_update: {
    tag: trips,
    summary: 'Изменить путешествие',
    body: tripUpdateSchema,
    result: 'Trip',
    description:
      'Передайте все поля поездки. Нельзя менять валюту при наличии расходов или исключать из поездки дни с мероприятиями',
  },
  TripsController_remove: {
    tag: trips,
    summary: 'Удалить путешествие',
    body: tripDeleteSchema,
    result: null,
    description: 'Доступно только владельцу',
  },
  TripCoverController_cover: {
    tag: trips,
    summary: 'Получить обложку поездки',
    result: 'Cover',
    errors: [429],
  },

  ItineraryController_get: {
    tag: plan,
    summary: 'Получить план поездки',
    result: 'Itinerary',
  },
  ItineraryController_create: {
    tag: plan,
    summary: 'Добавить мероприятие',
    body: activitySchema,
    result: 'Itinerary',
    description:
      'Выберите день поездки. Можно привязать сохранённое место рядом с городом маршрута. Лимит — 500 мероприятий',
  },
  ItineraryController_update: {
    tag: plan,
    summary: 'Изменить мероприятие',
    body: activitySchema,
    result: 'Itinerary',
  },
  ItineraryController_remove: {
    tag: plan,
    summary: 'Удалить мероприятие',
    body: activityDeleteSchema,
    result: 'Itinerary',
  },
  ItineraryController_reorder: {
    tag: plan,
    summary: 'Перенести и упорядочить мероприятия',
    body: itineraryOrderSchema,
    result: 'Itinerary',
    description:
      'Передайте все мероприятия без повторений. Порядок в массиве определяет порядок внутри дня',
  },

  ExpensesController_getSummary: {
    tag: budget,
    summary: 'Сравнить план и факт по категориям',
    result: 'Budget',
    description:
      'Неизвестные суммы возвращаются как null. Остаток может быть отрицательным',
  },
  ExpensesController_list: {
    tag: budget,
    summary: 'Получить расходы поездки',
    query: tripPageSchema,
    result: 'Expenses',
  },
  ExpensesController_create: {
    tag: budget,
    summary: 'Добавить расход',
    body: expenseSchema,
    result: 'Change',
    description: expense,
  },
  ExpensesController_update: {
    tag: budget,
    summary: 'Изменить расход',
    body: expenseSchema,
    result: 'Change',
    description: expense,
  },
  ExpensesController_remove: {
    tag: budget,
    summary: 'Удалить расход',
    body: expenseDeleteSchema,
    result: 'Change',
  },

  SharingController_get: {
    tag: sharing,
    summary: 'Получить участников и приглашения',
    result: 'Sharing',
    description:
      'Только владелец видит email и действующие приглашения, управляет доступом и ролями',
  },
  SharingController_create: {
    tag: sharing,
    summary: 'Создать приглашение',
    body: invitationSchema,
    result: 'Invitation',
    description:
      'Токен возвращается один раз и действует 7 дней. Повторное приглашение на тот же email заменяет предыдущее',
  },
  SharingController_revoke: {
    tag: sharing,
    summary: 'Отозвать приглашение',
    body: invitationVersionSchema,
    result: 'Change',
  },
  SharingController_changeRole: {
    tag: sharing,
    summary: 'Изменить роль участника',
    body: memberRoleSchema,
    result: 'Change',
  },
  SharingController_removeMember: {
    tag: sharing,
    summary: 'Удалить участника',
    body: invitationVersionSchema,
    result: 'Change',
  },
  InvitationsController_preview: {
    tag: sharing,
    summary: 'Посмотреть приглашение',
    body: invitationTokenSchema,
    result: 'Preview',
    errors: [404],
    description: 'Войдите под тем email, на который создано приглашение',
  },
  InvitationsController_accept: {
    tag: sharing,
    summary: 'Принять приглашение',
    body: invitationTokenSchema,
    result: 'Membership',
    errors: [404],
    conflict: 'Вы уже участвуете в поездке или достигнут лимит в 20 участников',
  },

  MapsController_tile: {
    tag: maps,
    summary: 'Загрузить фрагмент карты поездки',
    result: 'png',
    description: tile,
    errors: [400, 429],
  },
  RoutesController_route: {
    tag: maps,
    summary: 'Построить маршрут между городами',
    query: routeQuerySchema,
    result: 'CityRoute',
    errors: [429],
    description: 'Нужны хотя бы два города в маршруте поездки',
  },
  DayMapsController_get: {
    tag: maps,
    summary: 'Получить мероприятия для карты дня',
    result: 'Day',
    errors: [400, 429],
  },
  DayMapsController_route: {
    tag: maps,
    summary: 'Построить маршрут на день',
    query: routeQuerySchema,
    result: 'DayRoute',
    errors: [429],
    description:
      'От 2 до 20 мест в порядке плана. Мероприятия без координат перечислены в excludedActivityIds',
  },

  CitiesController_search: {
    tag: cities,
    summary: 'Найти города по названию',
    query: cityQuerySchema,
    result: 'Cities',
    errors: [429],
  },
  DestinationsController_list: {
    tag: cities,
    summary: 'Просмотреть направления',
    query: destinationFiltersSchema,
    result: 'Destinations',
    errors: [429],
    description:
      'В сетке grid видны только города с фото. В списке list города без фото идут последними',
  },
  DestinationsController_city: {
    tag: cities,
    summary: 'Получить город',
    result: 'Destination',
    errors: [429],
  },
  DestinationsController_cover: {
    tag: cities,
    summary: 'Получить обложку города',
    result: 'Cover',
    errors: [429],
  },
  DestinationsController_search: {
    tag: cities,
    summary: 'Найти места рядом с городом',
    query: placeSearchSchema.omit({ cityId: true }),
    result: 'PlaceSearch',
    errors: [429],
  },
  DestinationsController_place: {
    tag: cities,
    summary: 'Получить место из каталога города',
    result: 'Place',
    errors: [400, 429],
  },

  PlaceHighlightsController_highlights: {
    tag: places,
    summary: 'Получить подборку мест для главной',
    result: 'Highlights',
    public: true,
    errors: [429],
  },
  PlacePagesController_get: {
    tag: places,
    summary: 'Получить сохранённое место с полным описанием',
    result: 'PlacePage',
    errors: [429],
  },
  PlacePagesController_tile: {
    tag: maps,
    summary: 'Загрузить фрагмент карты места',
    result: 'png',
    description: tile,
    errors: [400, 429],
  },
  PlacesController_search: {
    tag: places,
    summary: 'Найти места в городе поездки',
    query: placeSearchSchema,
    result: 'PlaceSearch',
    errors: [429],
  },
  PlacesController_details: {
    tag: places,
    summary: 'Получить место из поиска по поездке',
    query: placeCitySchema,
    result: 'Place',
    errors: [429],
  },

  FavoritesController_list: {
    tag: favorites,
    summary: 'Получить избранные места',
    query: favoritePageSchema,
    result: 'Favorites',
    errors: [429],
  },
  FavoritesController_status: {
    tag: favorites,
    summary: 'Проверить, сохранено ли место',
    result: 'Favorite',
    errors: [429],
  },
  FavoritesController_save: {
    tag: favorites,
    summary: 'Сохранить место в избранном',
    result: 'Favorite',
    errors: [429],
  },
  FavoritesController_remove: {
    tag: favorites,
    summary: 'Убрать место из избранного',
    result: null,
    errors: [429],
  },
};
