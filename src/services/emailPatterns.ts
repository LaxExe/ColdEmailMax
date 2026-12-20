import { EmailCandidate } from '../types';

export function extractDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const url = /^https?:\/\//i.test(trimmed) ? new URL(trimmed) : new URL(`https://${trimmed}`);
    return url.hostname.replace(/^www\./, '');
  } catch {
    return trimmed.replace(/^www\./, '').split('/')[0] || '';
  }
}

export function guessCompanyNameFromDomain(domain: string): string {
  const clean = extractDomain(domain);
  if (!clean) return '';
  const base = clean.split('.')[0] || clean;
  return base
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return {
    firstName: parts[0] || '',
    lastName: parts.length > 1 ? parts[parts.length - 1] : '',
  };
}

function cleanEmailToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function generateEmailCandidates(fullName: string, urlOrDomain: string): EmailCandidate[] {
  const domain = extractDomain(urlOrDomain);
  const { firstName, lastName } = splitFullName(fullName);
  const first = cleanEmailToken(firstName);
  const last = cleanEmailToken(lastName);

  if (!first || !domain || !domain.includes('.')) {
    return [];
  }

  if (!last) {
    return [
      { email: `${first}@${domain}`, pattern: 'first@domain', confidence: 'high' },
    ];
  }

  return [
    { email: `${first}@${domain}`, pattern: 'first@domain', confidence: 'high' },
    { email: `${first}.${last}@${domain}`, pattern: 'first.last@domain', confidence: 'high' },
    { email: `${first[0]}${last}@${domain}`, pattern: 'flast@domain', confidence: 'medium' },
    { email: `${first[0]}.${last}@${domain}`, pattern: 'f.last@domain', confidence: 'medium' },
    { email: `${first}${last[0]}@${domain}`, pattern: 'firstl@domain', confidence: 'low' },
  ];
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
