// src/firebase/services.js
import { db, auth, storage } from './config';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword as createUser, signOut as secondarySignOut, updateProfile } from 'firebase/auth';
import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDoc, getDocs, setDoc,
  query, where, orderBy, onSnapshot, serverTimestamp, increment, runTransaction,
  deleteField, arrayUnion, writeBatch
} from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

// ===================== AUTH =====================

export const loginUser = async (email, password, expectedRole) => {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const snap = await getDoc(doc(db, 'users', cred.user.uid));
  if (!snap.exists()) { await signOut(auth); throw new Error('User profile not found. Contact admin.'); }
  const data = snap.data();
  if (data.status === 'inactive') { await signOut(auth); throw new Error('Your account is deactivated. Contact admin.'); }
  if (expectedRole && data.role !== expectedRole) {
    await signOut(auth);
    throw new Error(`This account is registered as "${data.role}". Please select "${data.role}" role and try again.`);
  }
  return { uid: cred.user.uid, ...data };
};

export const logoutUser = () => signOut(auth);

export const createManagerAccount = async (managerData) => {
  const cfg = auth.app.options;
  const tempApp = initializeApp(cfg, `_mgr_${Date.now()}`);
  const tempAuth = getAuth(tempApp);
  try {
    const cred = await createUser(tempAuth, managerData.email, managerData.password);
    await updateProfile(cred.user, { displayName: managerData.name });
    await setDoc(doc(db, 'users', cred.user.uid), {
      name: managerData.name, email: managerData.email, phone: managerData.phone,
      role: 'manager', status: 'active', queriesCount: 0,
      createdAt: serverTimestamp(), createdBy: auth.currentUser?.uid || null
    });
    await secondarySignOut(tempAuth);
    await deleteApp(tempApp);
    return { uid: cred.user.uid };
  } catch (err) { try { await deleteApp(tempApp); } catch (_) {} throw err; }
};

// ===================== MANAGERS =====================

export const subscribeToManagers = (cb) => {
  const q = query(collection(db, 'users'), where('role', '==', 'manager'), orderBy('createdAt', 'desc'));
  return onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.()?.toISOString?.()?.split('T')[0] || '' }))));
};

export const toggleManagerStatus = async (id, cur) =>
  updateDoc(doc(db, 'users', id), { status: cur === 'active' ? 'inactive' : 'active' });

export const deleteManager = (id) => deleteDoc(doc(db, 'users', id));

// ===================== PRODUCTS =====================

export const subscribeToProducts = (cb) => {
  const q = query(collection(db, 'products'), orderBy('brandOrder', 'asc'));
  return onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
};

export const addProduct = (data) => addDoc(collection(db, 'products'), { ...data, createdAt: serverTimestamp() });
export const updateProduct = (id, data) => updateDoc(doc(db, 'products', id), data);
export const deleteProduct = (id) => deleteDoc(doc(db, 'products', id));

// ===================== SALES QUERIES =====================

export const createSalesQuery = async (queryData, userId, userName) => {
  const counterRef = doc(db, 'counters', 'invoiceCounter');
  const newDocRef = doc(collection(db, 'salesQueries'));
  let invoiceNumber;
  await runTransaction(db, async (transaction) => {
    invoiceNumber = await _assignInvoiceNumber(transaction, counterRef);
    transaction.set(newDocRef, {
      ...queryData, invoiceNumber, managerId: userId, managerName: userName,
      status: 'pending', approvedAmount: null, createdAt: serverTimestamp(),
      editHistory: [], approvalHistory: []
    });
  });
  await updateDoc(doc(db, 'users', userId), { queriesCount: increment(1) });
  return newDocRef.id;
};

/**
 * BUG FIX: Cascade-delete all linked partyPayments when a salesQuery is deleted.
 * Previously only the salesQuery doc was deleted, leaving orphaned partyPayments
 * that corrupted every amount total across SalePartyAccount and Reports.
 */
export const deleteSalesQuery = async (id) => {
  // 1. Get the invoice number before deleting
  const querySnap = await getDoc(doc(db, 'salesQueries', id));
  if (!querySnap.exists()) {
    // Already deleted — nothing to do
    return;
  }
  const { invoiceNumber } = querySnap.data();

  // 2. Find all linked partyPayments
  const batch = writeBatch(db);

  if (invoiceNumber) {
    const pmtQuery = query(
      collection(db, 'partyPayments'),
      where('invoiceNumber', '==', invoiceNumber)
    );
    const pmtSnap = await getDocs(pmtQuery);
    pmtSnap.docs.forEach(pmtDoc => {
      batch.delete(pmtDoc.ref);
    });
  }

  // 3. Delete the salesQuery itself
  batch.delete(doc(db, 'salesQueries', id));

  // 4. Commit both deletions atomically
  await batch.commit();
};

export const subscribeToSalesQueries = (cb, filterByManager = null) => {
  const q = filterByManager
    ? query(collection(db, 'salesQueries'), where('managerId', '==', filterByManager), orderBy('createdAt', 'desc'))
    : query(collection(db, 'salesQueries'), orderBy('createdAt', 'desc'));
  return onSnapshot(q, snap => cb(snap.docs.map(d => ({
    id: d.id, ...d.data(),
    createdAt: d.data().createdAt?.toDate?.()?.toISOString?.()?.split('T')[0] || '',
    lastEditedAt: d.data().lastEditedAt?.toDate?.()?.toISOString?.()?.split('T')[0] || null,
  }))));
};

export const updateSalesQueryPricing = async (queryId, data) => {
  // Save this approval into approvalHistory so SalePartyAccount can show per-approval rows
  const approvalEntry = {
    approvedAmount: data.totalAmount,
    approvedAt: new Date().toISOString().split('T')[0],
    items: data.items,
  };
  await updateDoc(doc(db, 'salesQueries', queryId), {
    status: 'approved',
    items: data.items,
    approvedAmount: data.totalAmount,
    approvedAt: serverTimestamp(),
    approvalHistory: arrayUnion(approvalEntry),
  });
};

export const rejectSalesQuery = async (queryId, reason) => {
  await updateDoc(doc(db, 'salesQueries', queryId), {
    status: 'rejected', rejectionReason: reason || '', rejectedAt: serverTimestamp()
  });
};

/**
 * BUG FIX: Reset approvalHistory on resubmit.
 * Previously approvalHistory kept accumulating old approval entries even after
 * the query was re-edited and re-submitted as pending, causing stale revision
 * rows to appear in the ledger with wrong delta amounts.
 */
export const resubmitSalesQuery = async (queryId, updatedData, userId, userName) => {
  const snap = await getDoc(doc(db, 'salesQueries', queryId));
  const current = snap.exists() ? snap.data() : {};
  const previousApprovedAmount = current.approvedAmount || null;
  const previousItems = (current.items || []).filter(i => (parseFloat(i.bags) || 0) > 0);

  // Build edit summary
  const prevMap = {};
  previousItems.forEach(i => { prevMap[`${i.brand}__${i.size}`] = i; });

  const added = [];
  const removed = [];
  const changed = [];

  // Items in new but not in prev → added
  updatedData.items.forEach(i => {
    const key = `${i.brand}__${i.size}`;
    if (!prevMap[key]) {
      added.push({ size: i.size, brand: i.brand, bags: i.bags, weight: i.weight });
    }
  });

  // Items in prev but not in new → removed
  const newMap = {};
  updatedData.items.forEach(i => { newMap[`${i.brand}__${i.size}`] = i; });
  previousItems.forEach(i => {
    const key = `${i.brand}__${i.size}`;
    if (!newMap[key]) {
      removed.push({ size: i.size, brand: i.brand, bags: i.bags, weight: i.weight });
    }
  });

  // Items in both but bags changed
  updatedData.items.forEach(i => {
    const key = `${i.brand}__${i.size}`;
    const prev = prevMap[key];
    if (prev && (parseFloat(prev.bags) !== parseFloat(i.bags) || parseFloat(prev.weight) !== parseFloat(i.weight))) {
      changed.push({
        size: i.size, brand: i.brand,
        prevBags: prev.bags, newBags: i.bags,
        prevWeight: prev.weight, newWeight: i.weight,
      });
    }
  });

  const editEntry = {
    editedBy: userName,
    editedById: userId,
    editedAt: new Date().toISOString().split('T')[0],
    added,
    removed,
    changed,
    prevTotalBags: current.totalBags || 0,
    newTotalBags: updatedData.totalBags,
    prevTotalWeight: current.totalWeight || 0,
    newTotalWeight: updatedData.totalWeight,
    previousApprovedAmount,
  };

  await updateDoc(doc(db, 'salesQueries', queryId), {
    partyName: updatedData.partyName,
    customerPhone: updatedData.customerPhone,
    location: updatedData.location || '',
    items: updatedData.items,
    totalBags: updatedData.totalBags,
    totalWeight: updatedData.totalWeight,
    status: 'pending',
    approvedAmount: deleteField(),
    approvedAt: deleteField(),
    rejectionReason: deleteField(),
    rejectedAt: deleteField(),
    pdfUrl: deleteField(),
    pdfGeneratedAt: deleteField(),
    lastEditedBy: userName,
    lastEditedById: userId,
    lastEditedAt: serverTimestamp(),
    resubmittedAt: serverTimestamp(),
    previousApprovedAmount,
    editHistory: arrayUnion(editEntry),
    // BUG FIX: Reset approvalHistory so stale revision rows don't appear
    // in the ledger after re-edit. A fresh approval will start a new history.
    approvalHistory: [],
  });
};

// ===================== PDF STORAGE =====================

export const uploadInvoicePDF = async (pdfBlob, invoiceNumber) => {
  const fileName = `invoices/Invoice_${invoiceNumber}_${Date.now()}.pdf`;
  const storageRef = ref(storage, fileName);
  await uploadBytes(storageRef, pdfBlob);
  return await getDownloadURL(storageRef);
};

export const savePdfUrlToQuery = async (queryId, pdfUrl) => {
  await updateDoc(doc(db, 'salesQueries', queryId), { pdfUrl, pdfGeneratedAt: serverTimestamp() });
};

// ===================== PURCHASES =====================

export const subscribeToPurchases = (cb) => {
  const q = query(collection(db, 'purchases'), orderBy('createdAt', 'desc'));
  return onSnapshot(q, snap => cb(snap.docs.map(d => ({
    id: d.id, ...d.data(),
    date: d.data().date || d.data().createdAt?.toDate?.()?.toISOString?.()?.split('T')[0] || ''
  }))));
};

export const addPurchase = (data) => addDoc(collection(db, 'purchases'), { ...data, createdAt: serverTimestamp() });
export const deletePurchase = (id) => deleteDoc(doc(db, 'purchases', id));

// ===================== INVOICE COUNTER =====================

export const getNextInvoiceNumber = async () => {
  const counterRef = doc(db, 'counters', 'invoiceCounter');
  const snap = await getDoc(counterRef);
  const current = snap.exists() ? (snap.data().count || 0) : 0;
  return String(current + 1).padStart(2, '0');
};

const _assignInvoiceNumber = async (transaction, counterRef) => {
  const counterDoc = await transaction.get(counterRef);
  const current = counterDoc.exists() ? (counterDoc.data().count || 0) : 0;
  const next = current + 1;
  transaction.set(counterRef, { count: next }, { merge: true });
  return String(next).padStart(2, '0');
};

// ===================== ANALYTICS =====================

export const getAnalyticsData = async () => {
  const [salesSnap, purchSnap, mgrSnap] = await Promise.all([
    getDocs(collection(db, 'salesQueries')),
    getDocs(collection(db, 'purchases')),
    getDocs(query(collection(db, 'users'), where('role', '==', 'manager')))
  ]);
  const sales = salesSnap.docs.map(d => ({ ...d.data(), _date: d.data().createdAt?.toDate?.() }));
  const purchases = purchSnap.docs.map(d => d.data());
  const managers = mgrSnap.docs.map(d => d.data());
  const approved = sales.filter(q => q.status === 'approved');
  const totalSales = approved.reduce((s, q) => s + (q.approvedAmount || 0), 0);
  const totalSalesKg = approved.reduce((s, q) => s + (parseFloat(q.totalWeight) || 0), 0);
  const pendingQueries = sales.filter(q => q.status === 'pending').length;
  const totalPurchase = purchases.reduce((s, p) => s + (p.amount || 0), 0);
  const totalPurchaseKg = purchases.reduce((s, p) => s + (p.qty || 0), 0);
  const activeManagers = managers.filter(m => m.status === 'active').length;
  const now = new Date();
  const monthlySales = [];
  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);
    const label = start.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
    const value = approved.filter(q => q._date && q._date >= start && q._date <= end).reduce((s, q) => s + (q.approvedAmount || 0), 0);
    monthlySales.push({ label, value });
  }
  const max = Math.max(...monthlySales.map(m => m.value), 1);
  monthlySales.forEach(m => { m.percentage = Math.round((m.value / max) * 100); });
  return { totalSales, totalSalesKg, pendingQueries, totalPurchase, totalPurchaseKg, activeManagers, totalManagers: managers.length, monthlySales };
};