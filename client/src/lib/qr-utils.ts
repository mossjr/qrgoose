export function getQrCodeUrl(qrCodeId: string, baseUrl?: string): string {
  const base = baseUrl || window.location.origin;
  return `${base}/qr/${qrCodeId}`;
}

export function downloadQrCode(qrCodeId: string, format: 'png' | 'jpg' | 'svg', filename: string) {
  const url = `/api/qr-codes/${qrCodeId}/generate?format=${format}`;
  
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.${format}`;
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function validateUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function formatScanCount(count: number): string {
  if (count < 1000) return count.toString();
  if (count < 1000000) return `${(count / 1000).toFixed(1)}K`;
  return `${(count / 1000000).toFixed(1)}M`;
}

export function getSubscriptionLimits(tier: string): { qrCodes: number; unlimited: boolean } {
  const limits = {
    free: { qrCodes: 3, unlimited: false },
    starter: { qrCodes: 3, unlimited: false },
    professional: { qrCodes: 10, unlimited: false },
    enterprise: { qrCodes: -1, unlimited: true },
  };
  
  return limits[tier as keyof typeof limits] || limits.free;
}

export function isQrCodeExpired(expiresAt: string | null): boolean {
  if (!expiresAt) return false;
  return new Date() > new Date(expiresAt);
}

export function getDaysUntilExpiration(expiresAt: string | null): number | null {
  if (!expiresAt) return null;
  
  const now = new Date();
  const expiry = new Date(expiresAt);
  const diffTime = expiry.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return Math.max(0, diffDays);
}
