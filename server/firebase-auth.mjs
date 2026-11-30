import { hashToken } from './auth.mjs';

const endpoint = 'https://identitytoolkit.googleapis.com/v1/';
const invalidSignIn = new Set(['INVALID_LOGIN_CREDENTIALS', 'INVALID_PASSWORD', 'EMAIL_NOT_FOUND', 'USER_DISABLED', 'INVALID_ID_TOKEN', 'TOKEN_EXPIRED']);

export class FirebaseAuthError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function createFirebaseAuth({ projectId, apiKey, fetcher = fetch }) {
  if (!projectId || !apiKey) throw new Error('Set both FIREBASE_PROJECT_ID and FIREBASE_WEB_API_KEY to enable Firebase Authentication.');

  async function call(operation, body, ignoredErrors = []) {
    const url = new URL(`./accounts:${operation}`, endpoint);
    url.searchParams.set('key', apiKey);
    let response;
    let data;
    try {
      response = await fetcher(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'en' }, body: JSON.stringify(body),
        signal: AbortSignal.timeout(4500), redirect: 'error',
      });
      data = await response.json();
    } catch {
      throw new FirebaseAuthError(503, 'The account service is temporarily unavailable. Try again shortly.', 'AUTH_UNAVAILABLE');
    }
    if (response.ok) return data;
    const providerCode = typeof data?.error?.message === 'string' ? data.error.message.split(' : ', 1)[0] : '';
    if (ignoredErrors.includes(providerCode)) return null;
    if (invalidSignIn.has(providerCode)) throw new FirebaseAuthError(401, 'Incorrect email or password.', 'INVALID_CREDENTIALS');
    if (response.status === 429 || ['TOO_MANY_ATTEMPTS_TRY_LATER', 'QUOTA_EXCEEDED'].includes(providerCode)) {
      throw new FirebaseAuthError(429, 'Too many requests. Please try again later.', 'RATE_LIMITED');
    }
    if (providerCode === 'WEAK_PASSWORD' || providerCode === 'PASSWORD_DOES_NOT_MEET_REQUIREMENTS') {
      throw new FirebaseAuthError(400, 'Choose a stronger password.', 'WEAK_PASSWORD');
    }
    if (providerCode === 'INVALID_EMAIL') throw new FirebaseAuthError(400, 'Enter a valid email address.', 'INVALID_EMAIL');
    throw new FirebaseAuthError(503, 'The account service is temporarily unavailable. Try again shortly.', 'AUTH_UNAVAILABLE');
  }

  function checkProject(idToken) {
    // This token comes directly from Firebase over HTTPS. The claim check catches a key from the wrong project.
    let claims;
    try { claims = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8')); } catch { /* handled below */ }
    if (claims?.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}`) {
      throw new FirebaseAuthError(503, 'The account service is temporarily unavailable.', 'AUTH_UNAVAILABLE');
    }
    return claims;
  }

  async function signIn(email, password) {
    const { idToken, localId } = await call('signInWithPassword', { email, password, returnSecureToken: true });
    const claims = checkProject(idToken);
    if (!localId || localId !== claims.sub || typeof claims.email !== 'string' || claims.email.toLowerCase() !== email) {
      throw new FirebaseAuthError(401, 'Incorrect email or password.', 'INVALID_CREDENTIALS');
    }
    const accountKey = hashToken(`${projectId}:${localId}`);
    return { id: `firebase:${accountKey}`, username: `spartan_${accountKey.slice(0, 16)}`, idToken,
      emailVerified: claims.email_verified === true, displayName: claims.name };
  }

  const sendVerification = idToken => call('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken });

  return {
    signIn,
    async register(email, password, displayName) {
      const created = await call('signUp', { email, password, displayName, returnSecureToken: true }, ['EMAIL_EXISTS']);
      const message = 'If this is a new account, check your email for a verification link. After verifying, sign in.';
      if (!created) return { message };
      checkProject(created.idToken);
      try {
        await sendVerification(created.idToken);
        return { message };
      } catch (error) {
        if (!(error instanceof FirebaseAuthError)) throw error;
        return { message: 'Your account was created. To request the verification email again, sign in with the same email and password.' };
      }
    },
    async requestVerification(email, password) {
      const account = await signIn(email, password);
      if (account.emailVerified) return { message: 'Your email is already verified. You can sign in.' };
      await sendVerification(account.idToken);
      return { message: 'Check your email for a verification link, then sign in.' };
    },
    async requestReset(email) {
      await call('sendOobCode', { requestType: 'PASSWORD_RESET', email }, ['EMAIL_NOT_FOUND', 'USER_NOT_FOUND']);
      return { message: 'If an account uses this email, a password reset link will be sent.' };
    },
    async closeAccount(email, password, expectedId) {
      const account = await signIn(email, password);
      if (account.id !== expectedId) throw new FirebaseAuthError(401, 'Incorrect email or password.', 'INVALID_CREDENTIALS');
      await call('delete', { idToken: account.idToken });
    },
  };
}

export function firebaseAuthFromEnv() {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const apiKey = process.env.FIREBASE_WEB_API_KEY?.trim();
  return projectId || apiKey ? createFirebaseAuth({ projectId, apiKey }) : null;
}
