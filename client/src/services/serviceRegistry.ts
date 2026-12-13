import * as authApi from './authApi';
import * as eventsApi from './eventsApi';
import type {
  AuthSessionPayload,
  AuthUser,
  LoginRequestPayload,
  LogoutAllPayload,
  RegisterRequestPayload,
} from '../types/auth';
import type {
  ListPublishedEventsParams,
  PaginatedEventsData,
  PublicDiscoveryEvent,
  SearchPublishedEventsParams,
} from '../types/event';

export interface AuthServiceAdapter {
  register: (payload: RegisterRequestPayload) => Promise<AuthUser>;
  login: (payload: LoginRequestPayload) => Promise<AuthSessionPayload>;
  refresh: () => Promise<AuthSessionPayload>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<LogoutAllPayload>;
}

export interface EventsServiceAdapter {
  listPublished: (params?: ListPublishedEventsParams) => Promise<PaginatedEventsData>;
  searchPublished: (params?: SearchPublishedEventsParams) => Promise<PaginatedEventsData>;
  getPublishedById: (id: string) => Promise<PublicDiscoveryEvent>;
}

const productionAuthService: AuthServiceAdapter = {
  register: (payload) => authApi.registerUserApi(payload),
  login: (payload) => authApi.loginUserApi(payload),
  refresh: () => authApi.refreshSessionApi(),
  logout: () => authApi.logoutUserApi(),
  logoutAll: () => authApi.logoutAllSessionsApi(),
};

const productionEventsService: EventsServiceAdapter = {
  listPublished: (params) => eventsApi.fetchPublishedEvents(params),
  searchPublished: (params) => eventsApi.searchPublishedEvents(params),
  getPublishedById: (id) => eventsApi.fetchPublishedEventById(id),
};

export function getAuthService(): AuthServiceAdapter {
  return productionAuthService;
}

export function getEventsService(): EventsServiceAdapter {
  return productionEventsService;
}
