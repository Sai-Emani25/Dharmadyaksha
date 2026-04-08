import { 
  collection, 
  doc, 
  setDoc, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  Timestamp,
  getDoc,
  updateDoc,
  arrayUnion,
  deleteDoc
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Room, Message, Evidence, LegalDocument } from '../types';

const ROOMS_COLLECTION = 'rooms';
const EVIDENCE_COLLECTION = 'evidence';
const DOCUMENTS_COLLECTION = 'documents';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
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
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const createRoom = async (name: string, participantEmails: string[]) => {
  if (!auth.currentUser) throw new Error("Must be logged in");

  const roomId = doc(collection(db, ROOMS_COLLECTION)).id;
  const room: Room = {
    id: roomId,
    name,
    participants: [auth.currentUser.uid, ...participantEmails],
    createdAt: Date.now(),
    status: 'active',
    caseStrength: 0,
    nextSteps: ['Discuss the case details with the Advocate'],
  };

  try {
    await setDoc(doc(db, ROOMS_COLLECTION, roomId), room);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ROOMS_COLLECTION);
  }
  return roomId;
};

export const updateRoomMetadata = async (roomId: string, metadata: Partial<Room>) => {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    await updateDoc(roomRef, metadata);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ROOMS_COLLECTION}/${roomId}`);
  }
};

export const sendMessage = async (roomId: string, content: string, role: 'user' | 'assistant' | 'system' = 'user', advisorMode?: any, metadata?: any) => {
  if (!auth.currentUser && role === 'user') throw new Error("Must be logged in");

  const path = `${ROOMS_COLLECTION}/${roomId}/messages`;
  const messageId = doc(collection(db, path)).id;
  const message: Message = {
    id: messageId,
    role,
    content,
    senderId: auth.currentUser?.uid || 'assistant',
    senderName: auth.currentUser?.displayName || 'DHARMADHYAKSHA',
    timestamp: Date.now(),
  };

  if (advisorMode) message.advisorMode = advisorMode;
  if (metadata) message.metadata = metadata;

  try {
    await setDoc(doc(db, path, messageId), message);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

export const addEvidence = async (roomId: string, evidence: Omit<Evidence, 'id' | 'roomId' | 'timestamp'>) => {
  const evidenceId = doc(collection(db, EVIDENCE_COLLECTION)).id;
  const newEvidence: Evidence = {
    ...evidence,
    id: evidenceId,
    roomId,
    timestamp: Date.now(),
  };

  // Remove undefined fields
  if (newEvidence.tags === undefined) delete newEvidence.tags;
  if (newEvidence.metadata === undefined) delete newEvidence.metadata;
  try {
    await setDoc(doc(db, EVIDENCE_COLLECTION, evidenceId), newEvidence);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, EVIDENCE_COLLECTION);
  }
  return evidenceId;
};

export const updateEvidence = async (evidenceId: string, updates: Partial<Evidence>) => {
  const evidenceRef = doc(db, EVIDENCE_COLLECTION, evidenceId);
  try {
    await updateDoc(evidenceRef, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${EVIDENCE_COLLECTION}/${evidenceId}`);
  }
};

export const subscribeToEvidence = (roomId: string, callback: (evidence: Evidence[]) => void) => {
  const q = query(
    collection(db, EVIDENCE_COLLECTION),
    where('roomId', '==', roomId),
    orderBy('timestamp', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const evidence = snapshot.docs.map(doc => doc.data() as Evidence);
    callback(evidence);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, EVIDENCE_COLLECTION);
  });
};

export const subscribeToMessages = (roomId: string, callback: (messages: Message[]) => void) => {
  const path = `${ROOMS_COLLECTION}/${roomId}/messages`;
  const q = query(
    collection(db, path),
    orderBy('timestamp', 'asc')
  );

  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs.map(doc => doc.data() as Message);
    callback(messages);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, path);
  });
};

export const deleteRoom = async (roomId: string) => {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    await deleteDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ROOMS_COLLECTION}/${roomId}`);
  }
};

export const subscribeToRooms = (callback: (rooms: Room[]) => void) => {
  if (!auth.currentUser) return () => {};

  const q = query(
    collection(db, ROOMS_COLLECTION),
    where('participants', 'array-contains', auth.currentUser.uid)
  );

  return onSnapshot(q, (snapshot) => {
    const rooms = snapshot.docs.map(doc => doc.data() as Room);
    callback(rooms);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, ROOMS_COLLECTION);
  });
};
