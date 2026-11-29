export type SubscriptionStatus = 'free' | 'inactive' | 'active' | 'pending' | 'expired' | 'cancelled' | 'halted';
export type SubscriptionPlan = 'free' | 'pro' | 'monthly' | 'quarterly' | 'yearly' | 'lifetime' | string;

export interface SubscriptionPlanItem {
  id: string;
  planCode: string;
  name: string;
  price: number;
  currency: string;
  durationDays: number;
  periodLabel: string;
  description?: string;
  badge?: string;
  features: string[];
  isActive: boolean;
  sortOrder?: number;
  createdAt?: number | string;
}

export interface UserSubscription {
  status: SubscriptionStatus;
  plan: SubscriptionPlan;
  currentPeriodStart?: number;
  currentPeriodEnd?: number;
  lastPaymentId?: string;
  lastPaymentAmount?: number;
  updatedAt?: number;
}

export interface SubscriptionWhitelistItem {
  id: string;
  email: string;
  reason?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface SubscriptionPayment {
  id: string;
  userId: string;
  orderId: string;
  paymentId?: string;
  plan: SubscriptionPlan;
  amount: number;
  currency: string;
  status: 'INITIATED' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'QUEUED' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';
  utr?: string;
  method?: string;
  payerEmail?: string;
  adminNotes?: string;
  createdAt: number;
  updatedAt?: number;
}
