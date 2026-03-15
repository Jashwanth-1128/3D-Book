import { db, auth } from './firebase';
import { collection, doc, getDoc, setDoc, updateDoc, deleteDoc, query, onSnapshot } from 'firebase/firestore';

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface BookmarkPin {
  id: string;
  page: number;
  x: number;
  y: number;
  color: string;
}

export interface Highlight {
  id: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface StickyNote {
  id: string;
  page: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

export interface Book {
  id: string;
  title: string;
  currentPage: number;
  totalPages: number;
  lastOpened: number;
  fileData?: string; // base64
  coverUrl?: string;
  status?: 'reading' | 'read';
  pins?: BookmarkPin[];
  highlights?: Highlight[];
  stickyNotes?: StickyNote[];
}

export const getBook = async (id: string): Promise<Book | null> => {
  const user = auth.currentUser;
  if (!user) return null;
  const path = `users/${user.uid}/books/${id}`;
  try {
    const docRef = doc(db, 'users', user.uid, 'books', id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as Book;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
};

export const saveBook = async (book: Book): Promise<void> => {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}/books/${book.id}`;
  try {
    const docRef = doc(db, 'users', user.uid, 'books', book.id);
    await setDoc(docRef, book, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

export const updateBookProgress = async (id: string, currentPage: number, lastOpened: number): Promise<void> => {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}/books/${id}`;
  try {
    const docRef = doc(db, 'users', user.uid, 'books', id);
    await updateDoc(docRef, { currentPage, lastOpened });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteBook = async (id: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}/books/${id}`;
  try {
    const docRef = doc(db, 'users', user.uid, 'books', id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

export const subscribeToBooks = (callback: (books: Book[]) => void) => {
  const user = auth.currentUser;
  if (!user) return () => {};
  const path = `users/${user.uid}/books`;
  const q = query(collection(db, 'users', user.uid, 'books'));
  return onSnapshot(q, (snapshot) => {
    const books: Book[] = [];
    snapshot.forEach((doc) => {
      books.push({ id: doc.id, ...doc.data() } as Book);
    });
    callback(books);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, path);
  });
};
