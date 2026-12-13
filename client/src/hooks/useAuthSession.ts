import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { getAuthService } from '../services/serviceRegistry';
import { useAuthStore } from '../store/authStore';
import type {
  GoogleAuthRequestPayload,
  LoginRequestPayload,
  RegisterRequestPayload,
} from '../types/auth';

export function useAuthBootstrap(): void {
  const status = useAuthStore((state) => state.status);
  const startedRef = useRef(false);

  useEffect(() => {
    if (status !== 'idle' || startedRef.current) {
      return;
    }

    startedRef.current = true;
    useAuthStore.getState().setBootstrapping();

    void getAuthService()
      .refresh()
      .then((session) => {
        useAuthStore.getState().setSession(session.accessToken, session.user);
      })
      .catch(() => {
        useAuthStore.getState().clearSession();
      });
  }, [status]);
}

export function useAuthActions() {
  const queryClient = useQueryClient();

  const loginMutation = useMutation({
    mutationFn: async (payload: LoginRequestPayload) => {
      const session = await getAuthService().login(payload);
      useAuthStore.getState().setSession(session.accessToken, session.user);
      queryClient.clear();
      return session;
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (payload: RegisterRequestPayload) => {
      await getAuthService().register(payload);
      const session = await getAuthService().login({
        email: payload.email,
        password: payload.password,
      });
      useAuthStore.getState().setSession(session.accessToken, session.user);
      queryClient.clear();
      return session;
    },
  });

  const googleAuthMutation = useMutation({
    mutationFn: async (payload: GoogleAuthRequestPayload) => {
      const session = await getAuthService().googleAuth(payload);
      useAuthStore.getState().setSession(session.accessToken, session.user);
      queryClient.clear();
      return session;
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        await getAuthService().logout();
      } finally {
        useAuthStore.getState().clearSession();
        queryClient.clear();
      }
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: async () => {
      const result = await getAuthService().logoutAll();
      useAuthStore.getState().clearSession();
      queryClient.clear();
      return result;
    },
  });

  return {
    loginMutation,
    registerMutation,
    googleAuthMutation,
    logoutMutation,
    logoutAllMutation,
  };
}
