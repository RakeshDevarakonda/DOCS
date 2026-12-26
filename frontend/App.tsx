import { useCallback, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { DocumentEditor } from './components/DocumentEditor';
import { ToastContainer } from './components/Toast';
import { useAppDispatch, useAppSelector } from './store';
import { fetchCurrentUser, logoutUser, setUser } from './store/authSlice';
import { addToast, dismissToast, setActiveDocId } from './store/uiSlice';

export function App() {
  const dispatch = useAppDispatch();
  const { user, checkingAuth } = useAppSelector((state) => state.auth);
  const { activeDocId, toasts } = useAppSelector((state) => state.ui);

  const notify = useCallback(
    (type: 'success' | 'error', text: string) => {
      const id = `${Date.now()}-${Math.random()}`;
      dispatch(addToast({ id, type, text }));
      window.setTimeout(() => {
        dispatch(dismissToast(id));
      }, 3500);
    },
    [dispatch]
  );

  useEffect(() => {
    void dispatch(fetchCurrentUser());
  }, [dispatch]);

  async function handleLogout() {
    await dispatch(logoutUser());
    dispatch(setActiveDocId(null));
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB]">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <>
      {!user ? (
        <AuthScreen
          onAuth={(u) => {
            dispatch(setUser(u));
            dispatch(setActiveDocId(null));
          }}
        />
      ) : activeDocId ? (
        <DocumentEditor
          documentId={activeDocId}
          onBack={() => dispatch(setActiveDocId(null))}
          onToast={notify}
        />
      ) : (
        <Dashboard
          user={user}
          onUserChange={(u) => dispatch(setUser(u))}
          onOpenDocument={(id) => dispatch(setActiveDocId(id))}
          onLogout={handleLogout}
          onToast={notify}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => dispatch(dismissToast(id))}
      />
    </>
  );
}

export default App;
