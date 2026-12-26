import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateEmail,
  updatePassword,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCOdOwizeU3fW9sYn51It5NYavb0wX93og',
  authDomain: 'flavor-havean.firebaseapp.com',
  projectId: 'flavor-havean',
  storageBucket: 'flavor-havean.firebasestorage.app',
  messagingSenderId: '917200191054',
  appId: '1:917200191054:web:d76a597f330988bbe2cd1f',
  measurementId: 'G-73VNKW0QQ1',
};

export const ADMIN_EMAIL = 'amd968674@gmail.com';
export const ADMIN_AUTH_DOMAIN = 'flavorheaven.app';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function toEnglishDigits(raw: string): string {
  const bn = '০১২৩৪৫৬৭৮৯';
  return raw.replace(/[০-৯]/g, (ch) => String(bn.indexOf(ch)));
}

export function normalizeBdPhone(raw: string): string {
  const digits = toEnglishDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  const normalized = normalizeBdPhone(raw);
  return /^01[3-9][0-9]{8}$/.test(normalized);
}

export function phoneToAdminEmail(rawPhone: string): string {
  const normalized = normalizeBdPhone(rawPhone);
  return `admin_${normalized}@${ADMIN_AUTH_DOMAIN}`;
}

export function isAdminAuthEmail(user: User | null): boolean {
  if (!user?.email) return false;
  return /^admin_01[3-9][0-9]{8}@flavorheaven\.app$/i.test(user.email);
}

export function isVerifiedAdminEmail(user: User | null): boolean {
  if (!user) return false;
  if (isAdminAuthEmail(user)) return true;
  return Boolean(
    user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export type AdminClaimStatus = 'claimed' | 'unclaimed' | 'error';

export async function getAdminClaimStatus(): Promise<AdminClaimStatus> {
  try {
    const snap = await getDocFromServer(doc(db, 'adminAuth', 'status'));
    return snap.exists() && snap.data()?.claimed === true
      ? 'claimed'
      : 'unclaimed';
  } catch {
    try {
      const cached = await getDoc(doc(db, 'adminAuth', 'status'));
      if (cached.exists() && cached.data()?.claimed === true) {
        return 'claimed';
      }
      return 'error';
    } catch {
      return 'error';
    }
  }
}

export async function isAdminClaimed(): Promise<boolean> {
  const status = await getAdminClaimStatus();
  return status === 'claimed';
}

export async function verifyUserIsOwnerAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (
    user.emailVerified &&
    user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  if (!isAdminAuthEmail(user)) return false;
  try {
    const snap = await getDoc(doc(db, 'adminAuth', 'owner'));
    return snap.exists() && snap.data()?.adminUid === user.uid;
  } catch {
    return false;
  }
}

async function claimOwnerDocs(user: User, email: string): Promise<void> {
  // Commit owner + status atomically first so Firestore rules see `adminAuth/owner`
  // before we write the secondary `admins/{uid}` registry doc.
  const batch = writeBatch(db);
  batch.set(doc(db, 'adminAuth', 'owner'), {
    adminUid: user.uid,
    adminEmail: email,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'adminAuth', 'status'), {
    claimed: true,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  try {
    await setDoc(doc(db, 'admins', user.uid), {
      email,
      role: 'admin',
      createdAt: serverTimestamp(),
    });
  } catch {
    // `adminAuth/owner` already grants full Admin access via isAdmin()
  }
}

export async function signInAdminWithPhone(
  phone: string,
  password: string
): Promise<User> {
  const email = phoneToAdminEmail(phone);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const isOwner = await verifyUserIsOwnerAdmin(cred.user);
  if (isOwner) {
    return cred.user;
  }
  // Recovery: if Auth user was created on an earlier attempt before owner claim committed
  const alreadyClaimed = await isAdminClaimed();
  if (!alreadyClaimed && isAdminAuthEmail(cred.user)) {
    try {
      await claimOwnerDocs(cred.user, email);
      return cred.user;
    } catch (err) {
      await signOut(auth);
      throw err;
    }
  }
  await signOut(auth);
  throw new Error('NOT_OWNER_ADMIN');
}

export async function setupFirstAdminWithPhone(
  phone: string,
  password: string
): Promise<User> {
  const email = phoneToAdminEmail(phone);
  let user: User;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    user = cred.user;
  } catch (err) {
    const code = err instanceof Error ? err.message : String(err);
    // Recovery: if an earlier attempt created the Auth account before Firestore rules succeeded
    if (code.includes('auth/email-already-in-use')) {
      const claimed = await isAdminClaimed();
      if (!claimed) {
        const signInCred = await signInWithEmailAndPassword(auth, email, password);
        user = signInCred.user;
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }
  try {
    await claimOwnerDocs(user, email);
    return user;
  } catch (err) {
    await signOut(auth);
    throw err;
  }
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('NOT_SIGNED_IN');
  }
  const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
  await reauthenticateWithCredential(currentUser, cred);
  await updatePassword(currentUser, newPassword);
}

export async function changeAdminPhone(
  currentPassword: string,
  newPhone: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('NOT_SIGNED_IN');
  }
  const newEmail = phoneToAdminEmail(newPhone);
  if (newEmail.toLowerCase() === currentUser.email.toLowerCase()) {
    throw new Error('SAME_PHONE');
  }
  const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
  await reauthenticateWithCredential(currentUser, cred);
  await updateEmail(currentUser, newEmail);
}

export async function ensureCustomerSession(): Promise<User> {
  if (auth.currentUser) {
    return auth.currentUser;
  }
  const result = await signInAnonymously(auth);
  return result.user;
}

export interface SavedCustomerInfo {
  customerName: string;
  customerPhone: string;
  houseFlat: string;
  roadBlock: string;
  areaThana: string;
  cityDistrict: string;
  landmark: string;
}

const SAVED_CUSTOMER_KEY = 'fh_saved_customer_v1';

export function loadSavedCustomerInfo(): SavedCustomerInfo | null {
  try {
    const raw = localStorage.getItem(SAVED_CUSTOMER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCustomerInfo>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      customerName: typeof parsed.customerName === 'string' ? parsed.customerName : '',
      customerPhone: typeof parsed.customerPhone === 'string' ? parsed.customerPhone : '',
      houseFlat: typeof parsed.houseFlat === 'string' ? parsed.houseFlat : '',
      roadBlock: typeof parsed.roadBlock === 'string' ? parsed.roadBlock : '',
      areaThana: typeof parsed.areaThana === 'string' ? parsed.areaThana : '',
      cityDistrict: typeof parsed.cityDistrict === 'string' && parsed.cityDistrict.trim() ? parsed.cityDistrict : 'ঢাকা',
      landmark: typeof parsed.landmark === 'string' ? parsed.landmark : '',
    };
  } catch {
    return null;
  }
}

export function saveCustomerInfo(info: SavedCustomerInfo): void {
  try {
    localStorage.setItem(SAVED_CUSTOMER_KEY, JSON.stringify(info));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedCustomerInfo(): void {
  try {
    localStorage.removeItem(SAVED_CUSTOMER_KEY);
  } catch {
    // ignore
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
