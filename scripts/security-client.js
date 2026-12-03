import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithCustomToken, sendEmailVerification, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, collection, query, limit, getDocs } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getLimitedUseToken } from 'firebase/app-check';

const config = window.ENTSPRINT_CONFIG || {};
const enabled = config.secureBackendEnabled === true;
let auth, db, call, appCheck, backendUrl, state = null, user = null, pending = null, authGeneration = 0;
async function edge(path, data) {
  const headers = {};
  if (data) {
    headers['Content-Type'] = 'application/json';
    headers.Authorization = 'Bearer ' + await auth.currentUser.getIdToken();
    headers['X-Firebase-AppCheck'] = (await getLimitedUseToken(appCheck)).token;
  }
  const response = await fetch(backendUrl + path, { method: data ? 'POST' : 'GET', headers, ...(data ? {body:JSON.stringify(data)} : {}) });
  const result = await response.json();
  if (!response.ok || result.error) throw Object.assign(new Error('Server confirmation failed'), {code:'functions/'+(result.error?.code || 'unavailable')});
  return result.result;
}
function errorMessage(error) {
  const code = error?.code || '';
  if (code.includes('email-already-in-use')) return 'Регистрацию завершить не удалось. Попробуйте войти или восстановить пароль.';
  if (code.includes('invalid-email')) return 'Проверьте адрес почты.';
  if (code.includes('weak-password') || code.includes('password-does-not-meet-requirements')) return 'Используйте новый пароль длиной от 12 до 128 символов.';
  if (code.includes('too-many-requests') || code.includes('resource-exhausted')) return 'Слишком много запросов. Повторите позже.';
  if (code.includes('failed-precondition')) return 'Операция пока недоступна. Проверьте баланс и условия задания.';
  if (code.includes('permission-denied')) return 'Доступ не подтверждён. Проверьте почту и войдите повторно.';
  if (code.startsWith('auth/')) return 'Вход не выполнен. Проверьте почту и пароль или восстановите пароль.';
  return 'Нет подтверждения сервера. Проверьте соединение и повторите. Данные на устройстве сохранены.';
}
function changed() { window.dispatchEvent(new Event('gradeup-auth-changed')); }
async function request(action, payload = {}) {
  if (!enabled || !auth?.currentUser || (!auth.currentUser.emailVerified &&
      !(config.usernameAuthEnabled === true && auth.currentUser.uid.startsWith('clerk_'))) || !call) throw new Error('Verified Firebase session required');
  return (await call({ action, payload })).data;
}
async function refresh() {
  const uid = auth?.currentUser?.uid, generation = authGeneration;
  const updated = await request('getState');
  if (!uid || generation !== authGeneration || auth.currentUser?.uid !== uid || updated.uid !== uid) throw new Error('Authentication changed during request');
  state = updated;
  localStorage.setItem(`gradeup_uid_cache_${uid}`, JSON.stringify(state));
  changed(); return state;
}
async function ready() { if (pending) await pending; }
if (enabled) {
  if (!config.firebase?.projectId || !config.firebase?.apiKey) throw new Error('Firebase configuration required');
  if (config.emulator && (!['localhost', '127.0.0.1'].includes(location.hostname) || !config.firebase.projectId.startsWith('demo-'))) throw new Error('Emulators require localhost and a demo project');
  const app = initializeApp(config.firebase);
  auth = getAuth(app); db = getFirestore(app); const functions = getFunctions(app, config.region || 'europe-west1');
  if (config.emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080); connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  } else {
    if (!config.appCheckSiteKey) throw new Error('App Check configuration required');
    appCheck = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(config.appCheckSiteKey), isTokenAutoRefreshEnabled: true });
  }
  if (config.backendUrl) {
    if (config.backendUrl !== 'https://gradeup-api-staging.aslanihlasov244.workers.dev' || config.emulator) throw new Error('Unapproved backend URL');
    backendUrl = config.backendUrl;
    call = async data => ({data:await edge('/api',data)});
  } else call = httpsCallable(functions, 'gradeupApi', { limitedUseAppCheckTokens: true });
  onAuthStateChanged(auth, account => {
    const generation = ++authGeneration;
    user = account; state = null;
    pending = (async () => {
      if (account?.emailVerified || (config.usernameAuthEnabled === true && account?.uid.startsWith('clerk_'))) {
        try {
          const initial = await request('bootstrap');
          if (generation !== authGeneration || auth.currentUser?.uid !== account.uid) return;
          state = initial; await refresh();
        }
        catch (error) {
          if (generation !== authGeneration || auth.currentUser?.uid !== account.uid) return;
          if (['functions/unauthenticated', 'functions/permission-denied'].includes(error?.code)) {
            localStorage.removeItem(`gradeup_uid_cache_${account.uid}`);
            changed();
            return;
          }
          // A UID cache is display-only. Server calls still require a valid ID token and online verification.
          try { const cache = JSON.parse(localStorage.getItem(`gradeup_uid_cache_${account.uid}`)); state = cache?.uid === account.uid ? { ...cache, offlineCache: true } : null; } catch { state = null; }
        }
      }
      if (generation === authGeneration) changed();
    })();
  });
}
window.GradeUpSecurity = {
  enabled, get user() { return user; }, get state() { return state; }, ready, refresh, errorMessage,
  operationId: () => crypto.randomUUID(),
  async register(email, password) {
    if (config.registrationEnabled === false) throw Object.assign(new Error('Registration is closed during recovery'),{code:'auth/operation-not-allowed'});
    if (password.length < 12) throw Object.assign(new Error('Weak password'), {code:'auth/weak-password'});
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    try { await sendEmailVerification(credential.user); }
    finally { await signOut(auth); }
    return credential.user.uid;
  },
  async login(email, password) {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!credential.user.emailVerified) {
      try { await sendEmailVerification(credential.user); }
      finally { await signOut(auth); }
      throw Object.assign(new Error('Verify email'), { code: 'functions/permission-denied' });
    }
    await ready(); await refresh();
  },
  async reset(email) {
    try { await sendPasswordResetEmail(auth, email.trim()); }
    catch (error) { if (error?.code !== 'auth/user-not-found') throw error; }
  },
  async endOwnSessions() {
    await request('endOwnSessions', { operationId: crypto.randomUUID() });
    await this.logout();
  },
  async loginWithUsername(sessionToken) {
    if (config.usernameAuthEnabled !== true || !backendUrl || !appCheck) throw new Error('Username pilot is not configured');
    const response = await fetch(backendUrl + '/auth/username', { method:'POST',
      headers:{'Content-Type':'application/json','X-Firebase-AppCheck':(await getLimitedUseToken(appCheck)).token},
      body:JSON.stringify({sessionToken}) });
    const body = await response.json();
    if (!response.ok || typeof body.result?.customToken !== 'string') throw Object.assign(new Error('Provider sign-in failed'),{code:'auth/invalid-credential'});
    await signInWithCustomToken(auth, body.result.customToken);
    await ready(); await refresh();
  },
  async logout() { authGeneration++; state = null; user = null; changed(); if (auth) await signOut(auth); },
  async mutate(action, payload, operationId = crypto.randomUUID()) {
    const result = await request(action, { operationId, ...payload }); await refresh(); return result;
  },
  request,
  async mayOpenAdmin() { return auth?.currentUser?.emailVerified === true && (await auth.currentUser.getIdTokenResult()).claims.admin === true; },
  async publicProfiles() { if (backendUrl) return edge('/publicProfiles'); if (!db) return []; return (await getDocs(query(collection(db, 'publicProfiles'), limit(100)))).docs.map(doc => ({ ...doc.data(), key: doc.id })); },
  async reviews() { if (backendUrl) return edge('/reviews'); if (!db) return []; return (await getDocs(query(collection(db, 'reviews'), limit(100)))).docs.map(doc => doc.data()); },
  async reactions() {
    if (backendUrl) return edge('/reactions');
    const reviews = await this.reviews();
    return (await Promise.all(reviews.map(review => getDocs(query(collection(db, 'reviews', review.key, 'reactions'), limit(100)))))).flatMap(snapshot => snapshot.docs.map(doc => doc.data()));
  }
};
