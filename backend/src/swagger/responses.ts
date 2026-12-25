import { z } from 'zod';

import { expenseSchema } from '../expenses/expense.schema';
import { routeQuerySchema } from '../maps/route.schema';
import { providerIdSchema } from '../places/place.schema';
import {
  invitationSchema,
  invitationTokenSchema,
} from '../sharing/sharing.schema';
import { activitySchema } from '../trips/itinerary.schema';
import { tripSchema } from '../trips/trip.schema';

const id = z.uuid();
const text = z.string();
const date = z.iso.date();
const timestamp = z.iso.datetime();
const url = z.url();
const amount = z
  .string()
  .regex(/^-?\d+\.\d{2}$/)
  .nullable();
const pagination = { page: z.int(), pageSize: z.int(), total: z.int() };
const role = z.enum(['OWNER', 'EDITOR', 'VIEWER']);
const member = { id, name: text, role };
const invitation = {
  id,
  email: z.email(),
  role: invitationSchema.shape.role,
  expiresAt: timestamp,
};

const image = z
  .object({
    url,
    author: text.nullable(),
    license: text.nullable(),
    licenseUrl: url.nullable(),
    sourceUrl: url,
  })
  .nullable();
const coordinates = { latitude: z.number(), longitude: z.number() };
const point = { id, name: text, ...coordinates };
const city = z.object({
  ...point,
  country: text.nullable(),
  countryCode: text.nullable(),
  region: text.nullable(),
});
const destination = city.extend({ image });
const card = { ...point, providerId: providerIdSchema, kinds: text, image };
const place = z.object({
  ...card,
  description: text,
  descriptionUrl: url.nullable(),
  sourceUrl: url,
  fetchedAt: timestamp,
});

const dates = { startDate: date, endDate: date };
const tripInfo = { id, title: text, updatedAt: timestamp, role };
const budget = {
  ...tripInfo,
  budget: amount,
  currency: tripSchema.shape.currency,
};
const trip = z.object({
  ...budget,
  ...dates,
  createdAt: timestamp,
  cities: z.array(city),
});
const activity = {
  id,
  title: text,
  position: z.int(),
  startTime: activitySchema.shape.startTime.unwrap(),
  durationMinutes: activitySchema.shape.durationMinutes.unwrap(),
};
const plannedActivity = { ...activity, date, notes: text };
const category = expenseSchema.shape.category;
const totals = {
  plannedKnown: z.int(),
  actualKnown: z.int(),
  plannedTotal: amount,
  actualTotal: amount,
};
const expenses = z.object({
  ...totals,
  total: z.int(),
  remainingPlanned: amount,
  remainingActual: amount,
  categories: z.array(z.object({ category, count: z.int(), ...totals })),
});

const day = { tripId: id, date, updatedAt: timestamp };
const metrics = { distanceMeters: z.number(), durationSeconds: z.number() };
const line = z
  .array(z.array(z.number()).length(2).describe('Долгота и широта'))
  .min(2);
const route = {
  tripId: id,
  updatedAt: timestamp,
  mode: routeQuerySchema.shape.mode,
  ...metrics,
  geometry: z.union([
    z.object({ type: z.literal('LineString'), coordinates: line }),
    z.object({
      type: z.literal('MultiLineString'),
      coordinates: z.array(line),
    }),
  ]),
};

export const responses = {
  ApiError: z.object({
    message: text,
    statusCode: z.int().optional(),
    error: text.optional(),
    code: text.optional(),
    fieldErrors: z.record(text, z.array(text)).optional(),
  }),
  Profile: z.object({ id, name: text, email: z.email(), createdAt: timestamp }),
  Cities: z.array(city),
  Destinations: z.object({
    items: z.array(destination),
    countries: z.array(text),
    hasMore: z.boolean(),
    total: z.int(),
    illustrated: z.int(),
  }),
  Destination: destination,
  Cover: z.object({ image }),
  Highlights: z
    .array(z.object({ id, name: text, sourceUrl: url, image }))
    .max(5),
  PlaceSearch: z.object({
    cityId: id,
    radiusMeters: z.int(),
    items: z.array(
      z.object({
        ...card,
        id: id.nullable(),
        distanceMeters: z.number().nullable(),
      }),
    ),
  }),
  Place: place,
  PlacePage: place.extend({
    article: z
      .object({ text, sourceUrl: url, fetchedAt: timestamp })
      .nullable(),
  }),
  Favorites: z.object({
    ...pagination,
    items: z.array(z.object({ createdAt: timestamp, place })),
  }),
  Favorite: z.object({ placeId: id, saved: z.boolean() }),
  Trip: trip,
  Trips: z.object({
    ...pagination,
    items: z.array(trip.extend({ image, memberCount: z.int() })),
  }),
  Upcoming: z
    .array(z.object({ id, title: text, updatedAt: timestamp, ...dates, image }))
    .max(2),
  Overview: trip.extend({
    image,
    expenses,
    members: z.array(z.object(member)),
    activities: z.array(
      z.object({
        ...plannedActivity,
        place: z.object({ ...point, image }).nullable(),
      }),
    ),
  }),
  Itinerary: z.object({
    ...tripInfo,
    ...dates,
    activities: z.array(
      z.object({ ...plannedActivity, place: place.nullable() }),
    ),
  }),
  Day: z.object({
    ...day,
    ...dates,
    activities: z.array(
      z.object({ ...activity, place: z.object(point).nullable() }),
    ),
  }),
  CityRoute: z.object({
    ...route,
    legs: z.array(z.object({ ...metrics, fromCityId: id, toCityId: id })),
  }),
  DayRoute: z.object({
    ...route,
    date,
    stops: z
      .array(z.object({ id, ...coordinates }))
      .min(2)
      .max(20),
    legs: z.array(
      z.object({ ...metrics, fromActivityId: id, toActivityId: id }),
    ),
    excludedActivityIds: z.array(id),
  }),
  Expenses: z.object({
    ...budget,
    ...pagination,
    items: z.array(
      z.object({
        id,
        title: text,
        category,
        date: date.nullable(),
        notes: text,
        plannedAmount: amount,
        actualAmount: amount,
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    ),
  }),
  Budget: expenses.extend(budget),
  Change: z.object({ id, updatedAt: timestamp }),
  Sharing: z.object({
    ...tripInfo,
    members: z.array(
      z.object({ ...member, email: z.email().nullable(), joinedAt: timestamp }),
    ),
    invitations: z.array(z.object({ ...invitation, createdAt: timestamp })),
  }),
  Invitation: z.object({
    ...invitation,
    token: invitationTokenSchema.shape.token,
    updatedAt: timestamp,
  }),
  Preview: z.object({
    title: text,
    ownerName: text,
    role: invitation.role,
    expiresAt: timestamp,
  }),
  Membership: z.object({ id, role: invitation.role }),
};
