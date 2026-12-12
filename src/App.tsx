import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Loader2, Store } from 'lucide-react';
import AdminDashboard from './components/admin/AdminDashboard';
import DeliveryApp from './components/delivery/DeliveryApp';
import LoginScreen from './components/LoginScreen';
import { auth, db } from './firebase';
import { LangProvider, useLang } from './i18n';
import type { UserProfile } from './types';

function AppShell() {
  const { t } = useLang();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUserProfile(null);
        setCheckingAuth(false);
        return;
      }

      setCheckingAuth(true);
      try {
        const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (!userSnap.exists()) {
          await signOut(auth);
          setUserProfile(null);
          setAuthError(t('unauthorizedError'));
          setCheckingAuth(false);
          return;
        }

        const data = userSnap.data() as Partial<UserProfile>;
        const isActive = data.active !== false;
        const role = data.role;

        if (isActive && (role === 'admin' || role === 'delivery')) {
          setUserProfile({
            uid: firebaseUser.uid,
            name: data.name || firebaseUser.email || t('adminRole'),
            email: data.email || firebaseUser.email || '',
            phone: data.phone || '',
            role,
            active: true,
          });
          setAuthError(null);
        } else {
          await signOut(auth);
          setUserProfile(null);
          setAuthError(t('unauthorizedError'));
        }
      } catch {
        await signOut(auth);
        setUserProfile(null);
        setAuthError(t('unauthorizedError'));
      } finally {
        setCheckingAuth(false);
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } finally {
      setUserProfile(null);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-[100dvh] bg-[#f8fafc] flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-5 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0078ad] text-white">
            <Store className="h-5 w-5" />
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Loader2 className="h-4 w-4 animate-spin text-[#0078ad]" />
            <span>{t('checkingSession')}</span>
          </div>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <LoginScreen
        externalError={authError}
        onClearExternalError={() => setAuthError(null)}
      />
    );
  }

  if (userProfile.role === 'admin') {
    return (
      <AdminDashboard userProfile={userProfile} onSignOut={handleSignOut} />
    );
  }

  if (userProfile.role === 'delivery') {
    return <DeliveryApp userProfile={userProfile} onSignOut={handleSignOut} />;
  }

  return (
    <LoginScreen
      externalError={t('unauthorizedError')}
      onClearExternalError={() => setAuthError(null)}
    />
  );
}

export default function App() {
  return (
    <LangProvider>
      <AppShell />
    </LangProvider>
  );
}
