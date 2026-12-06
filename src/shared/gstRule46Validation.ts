import { VALID_GST_STATE_CODES } from '../config/gstConfig';
import { isValidSacCode } from '../config/sacCodes';
import { Client, GstAddress, GstDocumentType, UserProfilePrivate } from '../types';
import {
  isValidGstRateSlab,
  validateGstin,
  validateIndianPincode,
  validateLutArn,
} from './gstValidation';

export interface Rule46MissingField {
  field: string;
  label: string;
  targetId?: string;
}

/**
 * Validates mandatory CGST Rules 46, 48, 49, 96A, Notification 78/2020 & Section 10/25/32/34
 * before issuing a GST Tax Invoice, Bill of Supply, Export Invoice, or Credit/Debit Note.
 */
export function validateRule46ForIssue(params: {
  gstProfile?: UserProfilePrivate | null;
  client?: Client | null;
  placeOfSupplyStateCode?: string;
  lines: Array<{ title: string; sacCode?: string; quantity: number; rate: number; gstRate?: number }>;
  isGstDocument: boolean;
  documentType?: GstDocumentType;
  strictCompliance?: boolean;
  issueTimeMs?: number;
  originalInvoiceNumber?: string;
  noteReason?: string;
}): Rule46MissingField[] {
  const missing: Rule46MissingField[] = [];
  const { gstProfile, client, placeOfSupplyStateCode, lines, isGstDocument, documentType, strictCompliance, issueTimeMs } = params;

  if (!client) missing.push({ field: 'client', label: 'Select a client', targetId: 'invoice-client-select' });
  if (lines.length === 0 || lines.some((l) => !l.title.trim() || l.quantity <= 0 || l.rate < 0)) {
    missing.push({ field: 'lines', label: 'Add at least one line item with description, quantity > 0, and valid rate', targetId: 'invoice-lines-table' });
  }
  if (!isGstDocument) return missing;

  const regType = gstProfile?.gstRegistrationType || 'unregistered';
  if (regType === 'unregistered' && (documentType === 'tax_invoice' || documentType === 'export_invoice')) {
    missing.push({ field: 'supplier.regType', label: 'Unregistered persons cannot issue Tax Invoices or collect GST (Section 32 CGST Act)', targetId: 'gst-settings-link' });
  }

  let supplierGstinNorm = '';
  if (regType !== 'unregistered') {
    const supCheck = validateGstin(gstProfile?.gstin, gstProfile?.stateCode);
    if (!supCheck.valid) {
      missing.push({ field: 'supplier.gstin', label: supCheck.error || 'Valid supplier GSTIN in Settings', targetId: 'gst-settings-link' });
    } else {
      supplierGstinNorm = supCheck.normalized;
    }
    if (!gstProfile?.legalName?.trim()) {
      missing.push({ field: 'supplier.legalName', label: 'Supplier legal name in Settings', targetId: 'gst-settings-link' });
    }
    const addr: Partial<GstAddress> = gstProfile?.registeredAddress || {};
    if (!addr.line1?.trim() || !addr.city?.trim() || !validateIndianPincode(addr.pincode).valid) {
      missing.push({ field: 'supplier.address', label: 'Supplier registered address with valid 6-digit PIN code in Settings', targetId: 'gst-settings-link' });
    }
    if (!gstProfile?.stateCode || !VALID_GST_STATE_CODES.has(gstProfile.stateCode)) {
      missing.push({ field: 'supplier.state', label: 'Supplier state in Settings', targetId: 'gst-settings-link' });
    }
    if (strictCompliance && gstProfile?.gstDeclarationAccepted !== true) {
      missing.push({ field: 'supplier.declaration', label: 'Complete the GST portal verification & legal declaration in Settings first', targetId: 'gst-settings-link' });
    }
  }

  if (documentType === 'credit_note' || documentType === 'debit_note') {
    if (!params.originalInvoiceNumber?.trim() || !params.noteReason?.trim()) {
      missing.push({ field: 'note.reference', label: 'Credit/Debit Notes require the original invoice number and reason (Section 34 CGST Act)' });
    }
  }

  if (client) {
    const isNonInr = (client.currency || 'INR').toUpperCase() !== 'INR';
    if (regType === 'composition') {
      if (documentType === 'tax_invoice' || documentType === 'export_invoice') {
        missing.push({ field: 'composition.docType', label: 'Composition dealers must issue a Bill of Supply and cannot collect GST (Section 10)' });
      }
      if (isNonInr) {
        missing.push({ field: 'composition.export', label: 'Composition Scheme dealers cannot issue zero-rated Export Invoices under LUT (Section 10)' });
      }
      if (placeOfSupplyStateCode && gstProfile?.stateCode && placeOfSupplyStateCode !== gstProfile.stateCode) {
        missing.push({
          field: 'composition.interState',
          label: 'Composition Scheme prohibits inter-state outward supplies (Section 10(2)(c) CGST Act). Place of Supply must match your state.',
          targetId: 'invoice-pos-select',
        });
      }
    } else if (isNonInr) {
      if (!gstProfile?.lutNumber?.trim()) {
        missing.push({
          field: 'client.currency',
          label: 'Add your active LUT ARN in Settings to issue zero-rated Export Invoices for non-INR clients',
          targetId: 'gst-settings-link',
        });
      } else {
        const lutCheck = validateLutArn({
          lutNumber: gstProfile.lutNumber,
          supplierStateCode: gstProfile.stateCode,
          lutFinancialYear: gstProfile.lutFinancialYear,
          referenceTimeMs: issueTimeMs,
          requireFinancialYear: Boolean(strictCompliance || gstProfile.lutFinancialYear),
        });
        if (!lutCheck.valid) {
          missing.push({ field: 'supplier.lut', label: lutCheck.error!, targetId: 'gst-settings-link' });
        }
      }
    }

    if (!placeOfSupplyStateCode || !VALID_GST_STATE_CODES.has(placeOfSupplyStateCode)) {
      missing.push({ field: 'placeOfSupply', label: 'Place of supply state', targetId: 'invoice-pos-select' });
    }

    const clientGstinClean = client.gstin?.trim().toUpperCase() || '';
    if (clientGstinClean) {
      const clientCheck = validateGstin(clientGstinClean, client.stateCode || undefined);
      if (!clientCheck.valid) {
        missing.push({ field: 'client.gstin', label: clientCheck.error || 'Client GSTIN is invalid', targetId: 'invoice-client-select' });
      } else if (supplierGstinNorm && clientCheck.normalized === supplierGstinNorm) {
        missing.push({ field: 'client.gstin.self', label: 'Cannot issue a GST invoice to your own GSTIN (Section 25(4) CGST Act)', targetId: 'invoice-client-select' });
      }
    }

    const requireSac = regType === 'regular' && (Boolean(clientGstinClean) || Boolean(gstProfile?.turnoverOver5CrConfirmed));
    if (lines.some((l) => l.sacCode && !isValidSacCode(l.sacCode))) {
      missing.push({ field: 'lines.sacCode', label: 'SAC code must be 6 digits', targetId: 'invoice-lines-table' });
    } else if (requireSac && strictCompliance && lines.some((l) => !isValidSacCode(l.sacCode))) {
      missing.push({
        field: 'lines.sacCode.required',
        label: gstProfile?.turnoverOver5CrConfirmed
          ? '6-digit SAC code is mandatory on all invoices for turnover > ₹5 Cr (Notification 78/2020)'
          : '6-digit SAC code is mandatory on B2B Tax Invoices (Notification 78/2020)',
        targetId: 'invoice-lines-table',
      });
    }

    if (regType === 'regular' && lines.some((l) => l.gstRate !== undefined && !isValidGstRateSlab(l.gstRate))) {
      missing.push({ field: 'lines.gstRate', label: 'Line GST rate must be an official slab (0%, 5%, 12%, 18%, or 28%)', targetId: 'invoice-lines-table' });
    }
  }

  return missing;
}
