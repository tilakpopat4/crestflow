/**
 * GST-specific data models for CrestFlow accounts, clients, invoices, and snapshots.
 */

export type GstRegistrationType = 'unregistered' | 'regular' | 'composition';
export type GstDocumentType = 'tax_invoice' | 'bill_of_supply' | 'invoice' | 'credit_note' | 'debit_note' | 'export_invoice';
export type InvoiceLifecycleStatus = 'draft' | 'issued' | 'cancelled';
export type GstVerificationStatus = 'unverified' | 'self_verified_portal';

export interface GstAddress {
  line1: string;
  line2?: string;
  city: string;
  pincode: string;
}

export interface GstAuditEntry {
  changedAt: number;
  changedByUid: string;
  field: string;
  oldLast4Hash: string;
  newLast4Hash?: string;
  reason?: string;
}

export interface GstPartySnapshot {
  legalName: string;
  tradeName?: string;
  gstin?: string;
  pan?: string;
  lutNumber?: string;
  lutFinancialYear?: string;
  address?: GstAddress;
  stateCode?: string;
  stateName?: string;
  email?: string;
  phone?: string;
}

export interface GstTotalsPaise {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  preRoundTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  byRate: Array<{
    gstRate: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
  }>;
}
