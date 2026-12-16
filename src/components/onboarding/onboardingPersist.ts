import { doc, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../../firebase';
import { generateUUID } from '../../lib/utils';
import type { UserProfile } from '../../types';

interface PersistOnboardingParams {
  user: User;
  profile?: UserProfile | null;
  displayName: string;
  resolvedTitle: string;
  cleanUpi: string;
  paymentApps?: string[];
  paypalHandle?: string;
  clientName: string;
  clientEmail: string;
  clientRate: string;
}

/**
 * Persists user profile and optional first client document during live workspace onboarding.
 */
export async function persistOnboardingSetup({
  user,
  profile,
  displayName,
  resolvedTitle,
  cleanUpi,
  paymentApps,
  paypalHandle,
  clientName,
  clientEmail,
  clientRate,
}: PersistOnboardingParams): Promise<void> {
  await setDoc(
    doc(db, 'profiles', user.uid),
    {
      userId: user.uid,
      name: displayName.trim(),
      professionalTitle: resolvedTitle,
      servicesDescription: profile?.servicesDescription || `${resolvedTitle} Services`,
      phone: profile?.phone || '',
      upiId: cleanUpi,
      ...(paymentApps && paymentApps.length > 0 ? { paymentApps } : {}),
      ...(paypalHandle?.trim() ? { paypalHandle: paypalHandle.trim() } : {}),
      email: user.email || '',
      updatedAt: Date.now(),
    },
    { merge: true },
  );

  if (clientName.trim()) {
    const clientId = generateUUID();
    await setDoc(doc(db, 'clients', clientId), {
      id: clientId,
      userId: user.uid,
      name: clientName.trim(),
      phone: '',
      email: clientEmail.trim().toLowerCase(),
      currency: 'INR',
      paymentBasis: 'per_reel',
      defaultRate: Number(clientRate) || 0,
      createdAt: Date.now(),
    });
  }
}
