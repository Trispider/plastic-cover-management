// src/firebase/initializeOwner.js
// Run this ONCE to create the owner account
// You can call this from browser console or create a setup page

import { auth, db } from './config';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';

export const initializeOwnerAccount = async (ownerData = {}) => {
  const {
    email = 'owner@plasticcover.com',
    password = 'owner123456',
    name = 'Admin Owner'
  } = ownerData;

  try {
    // Check if owner already exists
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    
    await updateProfile(userCredential.user, { displayName: name });

    await setDoc(doc(db, 'users', userCredential.user.uid), {
      name: name,
      email: email,
      phone: '',
      role: 'owner',
      status: 'active',
      createdAt: new Date()
    });

    // Initialize invoice counter
    const counterRef = doc(db, 'counters', 'invoiceNumber');
    const counterDoc = await getDoc(counterRef);
    if (!counterDoc.exists()) {
      await setDoc(counterRef, { current: 53 });
    }

    console.log('Owner account created successfully!');
    console.log('Email:', email);
    console.log('Password:', password);
    
    return { success: true, uid: userCredential.user.uid };
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') {
      console.log('Owner account already exists.');
      return { success: true, message: 'Already exists' };
    }
    console.error('Error creating owner account:', error);
    throw error;
  }
};