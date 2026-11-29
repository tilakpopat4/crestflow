/**
 * GST configuration, state codes, rate slabs, and regulatory thresholds.
 * Items marked "VERIFY WITH CA" must be reviewed with a Chartered Accountant before relying on them for filings.
 */

export interface GstStateEntry {
  code: string;
  name: string;
}

export const GST_STATES: GstStateEntry[] = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
  { code: '97', name: 'Other Territory' },
  { code: '99', name: 'Centre Jurisdiction' },
];

export const VALID_GST_STATE_CODES = new Set(GST_STATES.map((s) => s.code));

// VERIFY WITH CA: Standard GST service rate slabs in India.
export const GST_RATE_SLABS = [0, 5, 12, 18, 28] as const;
export const DEFAULT_GST_RATE = 18; // VERIFY WITH CA

// VERIFY WITH CA: GSTR-1 B2C Large threshold (inter-state invoice value > ₹2,50,000).
export const GSTR1_B2C_LARGE_THRESHOLD_INR = 250000;

// VERIFY WITH CA: E-invoicing (IRN) turnover threshold (₹5 Crore).
export const EINVOICE_TURNOVER_THRESHOLD_INR = 50000000;

// VERIFY WITH CA: Mandatory composition dealer declaration on Bill of Supply.
export const COMPOSITION_DECLARATION_TEXT =
  'Composition taxable person, not eligible to collect tax on supplies.';

// VERIFY WITH CA: Export of services under LUT declaration (Rule 46 / Section 16 IGST Act).
export const LUT_EXPORT_DECLARATION_TEXT =
  'Supply meant for export of services under Letter of Undertaking (LUT) without payment of integrated tax (IGST).';

// VERIFY WITH CA: Place of supply code for exports ("97 - Other Territory").
export const EXPORT_PLACE_OF_SUPPLY_CODE = '97';

export function getGstStateByCode(code?: string | null): GstStateEntry | undefined {
  if (!code) return undefined;
  return GST_STATES.find((s) => s.code === code.trim());
}
