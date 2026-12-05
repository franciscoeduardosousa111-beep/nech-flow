import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useSession } from '../app/SessionProvider';
import { LoginForm } from '../components/login/LoginForm';

export const Route = createFileRoute('/login')({
  component: Page,
});

function Page() {
  const navigate = useNavigate();
  const { sessionProfile, authAccessToken, authStatus, handleLoginSuccess } = useSession();

  // Se já logado (tem token E perfil), redireciona baseado no papel
  // NOTA: não usa isAuthenticatedWorkspace (superadmin e empresa suspensa têm token e perfil mas não têm empresa aberta)
  const isLoggedIn = Boolean(authAccessToken && sessionProfile);
  const isSuperadmin = sessionProfile?.globalRole === 'superadmin_nech';

  // Redirecionamento via useEffect (não durante render)
  useEffect(() => {
    if (isLoggedIn) {
      if (isSuperadmin) {
        navigate({ to: '/plataforma', replace: true });
      } else {
        navigate({ to: '/', replace: true });
      }
    }
  }, [isLoggedIn, isSuperadmin, navigate]);

  // Enquanto redireciona, não renderiza o formulário
  if (isLoggedIn) {
    return null;
  }

  return (
    <LoginForm
      configured={authStatus?.configured ?? null}
      onLoginSuccess={handleLoginSuccess}
      onGoToDemo={() => navigate({ to: '/demonstracao' })}
    />
  );
}