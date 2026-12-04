import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './features/auth/AuthProvider';
import { LoginPage } from './features/auth/LoginPage';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import { ErrorNotebookPage } from './features/error-notebook/ErrorNotebookPage';
import { HomePage } from './features/home/HomePage';
import { LibraryPage } from './features/library/LibraryPage';
import { AppShell } from './features/navigation/AppShell';
import { PlanningPage } from './features/planning/PlanningPage';
import { QuestionsPage } from './features/questions/QuestionsPage';
import { ReviewsPage } from './features/reviews/ReviewsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ThemeProvider } from './features/theme/ThemeProvider';

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/entrar" element={<LoginPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomePage />} />
              <Route path="planejamento" element={<PlanningPage />} />
              <Route path="biblioteca" element={<LibraryPage />} />
              <Route path="questoes" element={<QuestionsPage />} />
              <Route path="revisoes" element={<ReviewsPage />} />
              <Route path="caderno-de-erros" element={<ErrorNotebookPage />} />
              <Route path="ajustes" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
