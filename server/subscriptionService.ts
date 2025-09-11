import Stripe from "stripe";
import type { User } from "@shared/schema";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-07-30.basil",
});

// Map price IDs to subscription tiers (more efficient than product IDs)
const STRIPE_PRICE_TO_TIER: Record<string, SubscriptionTier> = {
  'price_1S088NRKqCZjsJrIOskiBv7m': 'unlimited', // unlimited_yearly
  // Add other price IDs as needed
};

export type SubscriptionTier = 'free' | 'starter' | 'professional' | 'unlimited';

export interface UserSubscription {
  tier: SubscriptionTier;
  status: 'active' | 'inactive' | 'canceled' | 'expired';
  qrCodeLimit: number;
  canUseVanityUrls: boolean;
  hasExpiration: boolean; // true for free tier
  currentPeriodEnd?: Date;
}

// Get subscription details from Stripe
export async function getUserSubscription(user: User): Promise<UserSubscription> {
  // If no subscription ID, user is free tier
  if (!user.stripeSubscriptionId) {
    return {
      tier: 'free',
      status: 'active',
      qrCodeLimit: 3,
      canUseVanityUrls: false,
      hasExpiration: true, // Free tier QR codes expire after 14 days
    };
  }

  try {
    const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
    
    // Check if subscription is active
    if (subscription.status !== 'active' && subscription.status !== 'trialing') {
      return {
        tier: 'free',
        status: 'inactive',
        qrCodeLimit: 3,
        canUseVanityUrls: false,
        hasExpiration: true,
      };
    }

    // Get the price ID to determine tier
    const priceId = subscription.items.data[0]?.price?.id;
    const tier = getSubscriptionTierFromPrice(priceId);
    
    return {
      tier,
      status: 'active',
      qrCodeLimit: getQrCodeLimit(tier),
      canUseVanityUrls: canUseVanityUrls(tier),
      hasExpiration: false, // Paid tiers don't expire
      currentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
    };
  } catch (error) {
    console.error('Error retrieving subscription from Stripe:', error);
    // Default to free if we can't verify subscription
    return {
      tier: 'free',
      status: 'inactive',
      qrCodeLimit: 3,
      canUseVanityUrls: false,
      hasExpiration: true,
    };
  }
}

function getSubscriptionTierFromPrice(priceId: string | undefined): SubscriptionTier {
  if (!priceId) return 'free';
  return STRIPE_PRICE_TO_TIER[priceId] || 'free';
}

function getQrCodeLimit(tier: SubscriptionTier): number {
  switch (tier) {
    case 'free':
    case 'starter':
      return 3;
    case 'professional':
      return 10;
    case 'unlimited':
      return -1; // unlimited
    default:
      return 3;
  }
}

function canUseVanityUrls(tier: SubscriptionTier): boolean {
  return tier === 'professional' || tier === 'unlimited';
}

// Helper function to check if user can create more QR codes
export async function canUserCreateQrCode(user: User, currentQrCodeCount: number): Promise<{ canCreate: boolean; reason?: string }> {
  const subscription = await getUserSubscription(user);
  
  if (subscription.qrCodeLimit === -1) {
    return { canCreate: true }; // unlimited
  }
  
  if (currentQrCodeCount >= subscription.qrCodeLimit) {
    return { 
      canCreate: false, 
      reason: `You've reached your limit of ${subscription.qrCodeLimit} QR codes. Upgrade to create more.`
    };
  }
  
  return { canCreate: true };
}

// Helper function to determine QR code expiration
export function getQrCodeExpiration(subscriptionTier: SubscriptionTier): Date | null {
  if (subscriptionTier === 'free') {
    // Free tier QR codes expire after 14 days
    const expiration = new Date();
    expiration.setDate(expiration.getDate() + 14);
    return expiration;
  }
  
  // Paid tiers don't expire
  return null;
}