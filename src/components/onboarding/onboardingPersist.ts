import { doc, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../../firebase';
import { generateUUID } from '../../lib/utils';
import type { UserProfile } from '../../types';

export interface OnboardingPayoutDetails {
  paypalHandle: string;
  cardPaymentLink: string;
  wiseHandle: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
}

interface PersistOnboardingParams {
  user: User;
  profile?: UserProfile | null;
  displayName: string;
  resolvedTitle: string;
  cleanUpi: string;
  paymentApps?: string[];
  payoutDetails?: Partial<OnboardingPayoutDetails>;
  clientName: string;
  clientEmail: string;
  clientRate: string;
}

/**
 * Persists user profile, payout links, optional private bank settings, and first client during onboarding.
 */
export async function persistOnboardingSetup({
  user,
  profile,
  displayName,
  resolvedTitle,
  cleanUpi,
  paymentApps,
  payoutDetails,
  clientName,
  clientEmail,
  clientRate,
}: PersistOnboardingParams): Promise<void> {
  const cleanPaypal = payoutDetails?.paypalHandle?.trim() || '';
  const cleanCardLink = payoutDetails?.cardPaymentLink?.trim() || '';
  const cleanWise = payoutDetails?.wiseHandle?.trim() || '';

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
      ...(cleanPaypal ? { paypalHandle: cleanPaypal } : {}),
      ...(cleanCardLink ? { cardPaymentLink: cleanCardLink } : {}),
      ...(cleanWise ? { wiseHandle: cleanWise } : {}),
      email: user.email || '',
      updatedAt: Date.now(),
    },
    { merge: true },
  );

  const cleanBank = payoutDetails?.bankName?.trim() || '';
  const cleanAcc = payoutDetails?.accountNumber?.trim() || '';
  const cleanIfsc = payoutDetails?.ifscCode?.trim().toUpperCase() || '';
  if (cleanBank || cleanAcc || cleanIfsc) {
    await setDoc(
      doc(db, 'profiles', user.uid, 'private', 'settings'),
      {
        ...(cleanBank ? { bankName: cleanBank } : {}),
        ...(cleanAcc ? { accountNumber: cleanAcc } : {}),
        ...(cleanIfsc ? { ifscCode: cleanIfsc } : {}),
        updatedAt: Date.now(),
      },
      { merge: true },
    );
  }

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
