import { useEffect, useRef } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { LoginPage } from './features/auth/LoginPage';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import { ContentPage } from './features/content/ContentPage';
import { ImportTopicsPage } from './features/content/ImportTopicsPage';
import { SubjectDetailPage } from './features/content/SubjectDetailPage';
import { ErrorNotebookPage } from './features/error-notebook/ErrorNotebookPage';
import { HomePage } from './features/home/HomePage';
import { LibraryPage } from './features/library/LibraryPage';
import { AppShell } from './features/navigation/AppShell';
import { OnboardingGate } from './features/onboarding/OnboardingGate';
import { PlanningPage } from './features/planning/PlanningPage';
import { QuestionsPage } from './features/questions/QuestionsPage';
import { ReviewsPage } from './features/reviews/ReviewsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { StudyPage } from './features/study/StudyPage';
import { TimePage } from './features/study/TimePage';
import { ThemeProvider } from './features/theme/ThemeProvider';
import { queryClient } from './lib/queryClient';

function AuthQueryCacheSync() {
  const { user } = useAuth();
  const previousUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (previousUserIdRef.current !== currentUserId) {
      queryClient.clear();
      previousUserIdRef.current = currentUserId;
    }
  }, [user?.id]);

  return null;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <AuthQueryCacheSync />
          <BrowserRouter>
            <Routes>
              <Route path="/entrar" element={<LoginPage />} />

              <Route
                element={
                  <ProtectedRoute>
                    <OnboardingGate>
                      <AppShell />
                    </OnboardingGate>
                  </ProtectedRoute>
                }
              >
                <Route index element={<HomePage />} />
                <Route path="estudar" element={<StudyPage />} />
                <Route path="tempo" element={<TimePage />} />
                <Route path="conteudo" element={<ContentPage />} />
                <Route path="conteudo/importar" element={<ImportTopicsPage />} />
                <Route
                  path="conteudo/:subjectId"
                  element={<SubjectDetailPage />}
                />
                <Route path="planejamento" element={<PlanningPage />} />
                <Route path="biblioteca" element={<LibraryPage />} />
                <Route path="questoes" element={<QuestionsPage />} />
                <Route path="revisoes" element={<ReviewsPage />} />
                <Route
                  path="caderno-de-erros"
                  element={<ErrorNotebookPage />}
                />
                <Route path="ajustes" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
