import { Env } from '../types';
import { getFirestoreDoc, setFirestoreDoc } from '../firestore';
import { requireEntitlement } from '../entitlements';
import { jsonResponse } from './subscription';
import { getGstStateByCode } from '../../src/config/gstConfig';
import { validateGstProfileForSave } from '../../src/shared/gstValidation';
import { GstAuditEntry } from '../../src/types/gst';

function maskLast4(val?: string): string {
  const clean = (val || '').trim();
  if (!clean) return 'none';
  return clean.length <= 4 ? '***' : `***${clean.slice(-4)}`;
}

function appendAuditIfChanged(
  trail: GstAuditEntry[],
  uid: string,
  field: GstAuditEntry['field'],
  prevVal: string | undefined,
  nextVal: string | undefined,
  maskValues: boolean,
  now: number,
) {
  const prevClean = (prevVal || '').trim();
  const nextClean = (nextVal || '').trim();
  if (prevClean === nextClean || (!prevClean && !nextClean)) return;
  trail.push({
    changedAt: now,
    changedByUid: uid,
    field,
    oldLast4Hash: maskValues ? maskLast4(prevClean) : (prevClean || 'none'),
    newLast4Hash: maskValues ? maskLast4(nextClean) : (nextClean || 'none'),
  });
}

/**
 * POST /api/gst/profile
 * Strictly enforces Indian CGST registration rules (mod-36 GSTIN, PAN entity code,
 * 6-digit PIN, Rule 96A active LUT FY, statutory declaration, and post-issuance audit trail).
 */
export async function handleSaveGstProfile(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => null)) as Record<string, any> | null;
  if (!body) return jsonResponse({ error: 'Invalid JSON payload' }, 400, request, env);

  const regType = body.gstRegistrationType || 'unregistered';
  const check = validateGstProfileForSave({
    gstRegistrationType: regType,
    gstin: body.gstin,
    legalName: body.legalName,
    registeredAddress: body.registeredAddress,
    stateCode: body.stateCode,
    defaultGstRate: body.defaultGstRate,
    invoicePrefix: body.invoicePrefix,
    lutNumber: body.lutNumber,
    lutFinancialYear: body.lutFinancialYear,
    gstDeclarationAccepted: body.gstDeclarationAccepted === true,
  });

  if (!check.valid) {
    return jsonResponse({ error: check.error || 'Invalid GST profile' }, 400, request, env);
  }

  const path = `profiles/${gate.user.uid}/private/settings`;
  const existing = (await getFirestoreDoc(gate.creds, path)) || {};
  const nextLegalName = regType === 'unregistered' ? '' : String(body.legalName || '').trim();

  const hadRegistered = Boolean(
    existing.gstin && existing.gstRegistrationType && existing.gstRegistrationType !== 'unregistered',
  );
  const identityChanged =
    hadRegistered &&
    (existing.gstin !== check.normalizedGstin ||
      existing.gstRegistrationType !== regType ||
      String(existing.legalName || '').trim() !== nextLegalName);

  if (identityChanged && body.confirmIdentityChange !== true) {
    return jsonResponse(
      {
        error:
          'Explicit confirmation is required to change your registered GSTIN, scheme, or legal name. Previously issued invoices remain locked.',
      },
      400,
      request,
      env,
    );
  }

  const now = Date.now();
  const auditTrail: GstAuditEntry[] = Array.isArray(existing.gstAuditTrail) ? [...existing.gstAuditTrail] : [];
  appendAuditIfChanged(auditTrail, gate.user.uid, 'gstin', existing.gstin, check.normalizedGstin, true, now);
  appendAuditIfChanged(auditTrail, gate.user.uid, 'gstRegistrationType', existing.gstRegistrationType, regType, false, now);
  appendAuditIfChanged(auditTrail, gate.user.uid, 'legalName', existing.legalName, nextLegalName, true, now);
  appendAuditIfChanged(auditTrail, gate.user.uid, 'lutNumber', existing.lutNumber, check.normalizedLut, true, now);

  const stateEntry = getGstStateByCode(check.resolvedStateCode);
  const isRegistered = regType !== 'unregistered';
  const portalCheckedAt =
    typeof body.gstPortalCheckedAt === 'number' && Number.isFinite(body.gstPortalCheckedAt) && body.gstPortalCheckedAt > 0
      ? body.gstPortalCheckedAt
      : existing.gstPortalCheckedAt || null;

  const updated: Record<string, any> = {
    ...existing,
    gstRegistrationType: regType,
    gstin: check.normalizedGstin,
    gstEntityType: check.entityTypeLabel,
    legalName: nextLegalName,
    tradeName: isRegistered ? String(body.tradeName || '').trim() : '',
    registeredAddress: isRegistered
      ? {
          line1: String(body.registeredAddress?.line1 || '').trim(),
          line2: String(body.registeredAddress?.line2 || '').trim(),
          city: String(body.registeredAddress?.city || '').trim(),
          pincode: String(body.registeredAddress?.pincode || '').trim(),
        }
      : { line1: '', line2: '', city: '', pincode: '' },
    stateCode: check.resolvedStateCode,
    stateName: stateEntry?.name || '',
    pan: check.pan,
    defaultGstRate: check.effectiveDefaultRate,
    invoicePrefix: check.normalizedPrefix,
    turnoverOver5CrConfirmed: regType === 'regular' ? Boolean(body.turnoverOver5CrConfirmed) : false,
    lutNumber: check.normalizedLut,
    lutFinancialYear: check.normalizedLutFy,
    showGstinOnPublicProfile: isRegistered ? Boolean(body.showGstinOnPublicProfile) : false,
    gstVerificationStatus: isRegistered ? 'self_verified_portal' : 'unverified',
    gstDeclarationAccepted: isRegistered,
    gstDeclarationAcceptedAt: isRegistered
      ? (!identityChanged && existing.gstDeclarationAcceptedAt ? existing.gstDeclarationAcceptedAt : now)
      : null,
    gstPortalCheckedAt: isRegistered ? portalCheckedAt : null,
    gstAuditTrail: auditTrail.slice(-25),
    updatedAt: now,
  };

  await setFirestoreDoc(gate.creds, path, updated);
  return jsonResponse({ success: true, gstProfile: updated }, 200, request, env);
}
