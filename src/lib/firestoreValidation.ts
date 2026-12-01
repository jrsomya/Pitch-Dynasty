import { FieldValue, Timestamp } from 'firebase/firestore';

export class FirestoreValidationError extends Error {
  readonly collectionPath: string;
  readonly fieldPath: string;

  constructor(collectionPath: string, fieldPath: string, reason: string) {
    super(`Firestore validation error in ${collectionPath} (field "${fieldPath}"): ${reason}`);
    this.name = 'FirestoreValidationError';
    this.collectionPath = collectionPath;
    this.fieldPath = fieldPath;
  }
}

export function isFirestoreSentinel(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return false;
  if (value instanceof FieldValue || value instanceof Timestamp) return true;
  const proto = Object.getPrototypeOf(value);
  if (proto === null || proto === Object.prototype || Array.isArray(value)) return false;
  // Preserve Firestore SDK objects (FieldValue sentinels, DocumentReference, GeoPoint, etc.)
  return true;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function clampString(value: string, maxLen: number): string {
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

export function normalizeShortCode(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (cleaned.length >= 2) {
    return cleaned.slice(0, 3);
  }
  return fallback.toUpperCase().slice(0, 3);
}

/**
 * Validates required identity fields are present, non-empty strings.
 * Never silently coerces missing identity fields into empty strings.
 */
export function assertRequiredIdentityFields(
  collectionPath: string,
  payload: object,
  requiredIdentityFields: string[]
): void {
  const record = payload as Record<string, unknown>;
  for (const field of requiredIdentityFields) {
    const val = record[field];
    if (typeof val !== 'string' || val.trim().length === 0) {
      throw new FirestoreValidationError(
        collectionPath,
        field,
        'required identity field must be a non-empty string'
      );
    }
  }
}

/**
 * Recursively strips undefined object properties and undefined array entries while
 * preserving Firestore FieldValue sentinels (e.g., serverTimestamp()).
 * Rejects non-finite numbers (NaN/Infinity) and functions/symbols.
 */
export function sanitizeValueRecursive<T>(
  value: T,
  collectionPath: string,
  fieldPath = '<root>'
): T {
  if (value === undefined) {
    throw new FirestoreValidationError(collectionPath, fieldPath, 'root or required value is undefined');
  }
  if (value === null) {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new FirestoreValidationError(collectionPath, fieldPath, 'number must be finite');
    }
    return value;
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
    throw new FirestoreValidationError(
      collectionPath,
      fieldPath,
      `unsupported value type "${typeof value}"`
    );
  }
  if (isFirestoreSentinel(value)) {
    return value;
  }
  if (Array.isArray(value)) {
    const cleanArr: unknown[] = [];
    for (let i = 0; i < value.length; i += 1) {
      const item = value[i];
      if (item === undefined) {
        // Strip undefined array entries so Firestore never sees undefined inside lists
        continue;
      }
      cleanArr.push(sanitizeValueRecursive(item, collectionPath, `${fieldPath}[${i}]`));
    }
    return cleanArr as unknown as T;
  }
  if (isPlainObject(value)) {
    const cleanObj: Record<string, unknown> = {};
    for (const [key, propVal] of Object.entries(value)) {
      if (propVal === undefined) {
        // Omit optional properties whose values are undefined
        continue;
      }
      const nextPath = fieldPath === '<root>' ? key : `${fieldPath}.${key}`;
      cleanObj[key] = sanitizeValueRecursive(propVal, collectionPath, nextPath);
    }
    return cleanObj as T;
  }
  return value;
}

/**
 * Verifies no undefined properties or array entries remain anywhere inside a Firestore payload.
 */
export function assertNoUndefinedFields(
  value: unknown,
  collectionPath: string,
  fieldPath = '<root>'
): void {
  if (value === undefined) {
    throw new FirestoreValidationError(collectionPath, fieldPath, 'unsupported field value: undefined');
  }
  if (value === null || typeof value !== 'object' || isFirestoreSentinel(value)) {
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertNoUndefinedFields(value[i], collectionPath, `${fieldPath}[${i}]`);
    }
    return;
  }
  if (isPlainObject(value)) {
    for (const [key, propVal] of Object.entries(value)) {
      const nextPath = fieldPath === '<root>' ? key : `${fieldPath}.${key}`;
      if (propVal === undefined) {
        throw new FirestoreValidationError(collectionPath, nextPath, 'unsupported field value: undefined');
      }
      assertNoUndefinedFields(propVal, collectionPath, nextPath);
    }
  }
}

export function prepareFirestorePayload<T extends object>(
  collectionPath: string,
  payload: T,
  requiredIdentityFields: string[] = []
): T {
  assertRequiredIdentityFields(collectionPath, payload, requiredIdentityFields);
  const sanitized = sanitizeValueRecursive(payload, collectionPath);
  assertNoUndefinedFields(sanitized, collectionPath);
  return sanitized;
}
