import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { useAuthBootstrap } from './hooks/useAuthSession';
import { AppRoutes } from './routes/AppRoutes';
import { isNotFoundOrInvalidIdError } from './services/eventsApi';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => !isNotFoundOrInvalidIdError(error) && failureCount < 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AuthSessionShell() {
  useAuthBootstrap();
  return <AppRoutes />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthSessionShell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
