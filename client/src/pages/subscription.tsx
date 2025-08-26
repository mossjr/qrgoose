import { useStripe, Elements, PaymentElement, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useEffect, useState } from 'react';
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { User } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Check, Crown } from "lucide-react";
import { Link } from "wouter";

if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required Stripe key: VITE_STRIPE_PUBLIC_KEY');
}
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

const SubscribeForm = ({ tier, billing, onSuccess }: { 
  tier: string; 
  billing: string;
  onSuccess: () => void;
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsLoading(true);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: window.location.origin + '/dashboard',
      },
    });

    if (error) {
      toast({
        title: "Payment Failed",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Payment Successful",
        description: "You are now subscribed!",
      });
      onSuccess();
    }

    setIsLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PaymentElement />
      <Button 
        type="submit" 
        className="w-full" 
        disabled={!stripe || isLoading}
        data-testid="button-submit-payment"
      >
        {isLoading ? 'Processing...' : `Subscribe to ${tier}`}
      </Button>
    </form>
  );
};

export default function Subscription() {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [clientSecret, setClientSecret] = useState("");
  const [selectedTier, setSelectedTier] = useState<string | null>(null);
  const [selectedBilling, setSelectedBilling] = useState<'monthly' | 'annual'>('annual');
  const [isCreatingSubscription, setIsCreatingSubscription] = useState(false);

  // Fetch subscription data
  const { data: subscription, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['/api/user/subscription'],
    enabled: !!user,
  });

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      toast({
        title: "Unauthorized",
        description: "Please log in to manage your subscription",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [user, authLoading, toast]);

  const createCheckoutSession = async (tier: string, billing: string) => {
    setIsCreatingSubscription(true);
    try {
      console.log('Creating checkout session for:', { tier, billing });
      const response = await apiRequest("POST", "/api/create-checkout-session", { tier, billing });
      const data = await response.json();
      
      console.log('Checkout session response:', data);
      
      // Redirect to Stripe hosted checkout
      if (data.checkoutUrl) {
        console.log('Redirecting to checkout URL:', data.checkoutUrl);
        window.location.href = data.checkoutUrl;
      } else {
        console.error('No checkout URL in response:', data);
        throw new Error("No checkout URL received");
      }
    } catch (error: any) {
      console.error('Checkout session error:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create checkout session",
        variant: "destructive",
      });
      setIsCreatingSubscription(false);
    }
  };

  const plans = [
    {
      name: 'Starter',
      tier: 'starter',
      monthlyPrice: 4.99,
      annualPrice: 3.99,
      features: [
        '3 QR codes',
        'No expiration',
        'Advanced analytics',
        'All export formats',
        'Custom styles'
      ]
    },
    {
      name: 'Professional',
      tier: 'professional',
      monthlyPrice: 8.49,
      annualPrice: 6.99,
      features: [
        '10 QR codes',
        'Vanity URLs',
        'No expiration',
        'Advanced analytics',
        'All export formats',
        'Custom styles',
        'Priority support'
      ],
      popular: true
    },
    {
      name: 'Unlimited',
      tier: 'unlimited',
      monthlyPrice: 13.99,
      annualPrice: 11.99,
      features: [
        'Unlimited QR codes',
        'Vanity URLs',
        'No expiration',
        'Advanced analytics',
        'All export formats',
        'Custom styles',
        'Priority support'
      ]
    }
  ];

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (clientSecret && selectedTier) {
    return (
      <div className="min-h-screen bg-background py-12">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <Button 
              variant="ghost" 
              onClick={() => {
                setClientSecret('');
                setSelectedTier(null);
              }}
              data-testid="button-back"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Plans
            </Button>
          </div>
          
          <Card className="max-w-lg mx-auto">
            <CardHeader>
              <CardTitle className="text-center">
                Complete Your {selectedTier} Subscription
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Elements stripe={stripePromise} options={{ clientSecret }}>
                <SubscribeForm 
                  tier={selectedTier}
                  billing={selectedBilling}
                  onSuccess={() => window.location.href = '/dashboard'}
                />
              </Elements>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Link href="/dashboard">
            <Button variant="ghost" data-testid="button-back-dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>

        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-neutral mb-4">Choose Your Plan</h1>
          <p className="text-xl text-gray-600 mb-8">
            Upgrade your QR code management experience
          </p>
          
          {/* Current Plan */}
          {subscription?.tier && subscription.tier !== 'free' && (
            <div className="mb-8">
              <Badge variant="secondary" className="text-lg px-4 py-2">
                Current Plan: {subscription.tier.toUpperCase()}
              </Badge>
            </div>
          )}

          {/* Billing Toggle */}
          <div className="flex items-center justify-center mb-8">
            <span className="text-sm font-medium">Monthly</span>
            <Button
              variant="ghost"
              size="sm"
              className="mx-3 h-6 w-11 rounded-full p-0 bg-primary"
              onClick={() => setSelectedBilling(selectedBilling === 'annual' ? 'monthly' : 'annual')}
              data-testid="button-billing-toggle"
            >
              <div className={`h-4 w-4 rounded-full bg-white transition-transform ${
                selectedBilling === 'annual' ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </Button>
            <span className="text-sm font-medium">
              Annual <Badge variant="secondary" className="ml-1 text-xs">Save 20%</Badge>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {plans.map((plan) => (
            <Card 
              key={plan.tier} 
              className={`relative ${plan.popular ? 'border-2 border-primary shadow-lg' : ''}`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <Badge className="bg-primary text-white">
                    <Crown className="mr-1 h-3 w-3" />
                    Popular
                  </Badge>
                </div>
              )}
              
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <div className="text-4xl font-bold text-neutral">
                  ${selectedBilling === 'annual' ? plan.annualPrice : plan.monthlyPrice}
                </div>
                <p className="text-gray-600">
                  per month {selectedBilling === 'annual' && '(billed annually)'}
                </p>
              </CardHeader>

              <CardContent>
                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-center text-sm">
                      <Check className="text-secondary mr-3 h-4 w-4 flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  className={`w-full ${plan.popular ? '' : 'variant-outline'}`}
                  onClick={() => createCheckoutSession(plan.tier, selectedBilling)}
                  disabled={isCreatingSubscription || subscription?.tier === plan.tier}
                  data-testid={`button-subscribe-${plan.tier}`}
                >
                  {isCreatingSubscription ? (
                    <div className="flex items-center">
                      <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                      Creating...
                    </div>
                  ) : subscription?.tier === plan.tier ? (
                    'Current Plan'
                  ) : (
                    `Choose ${plan.name}`
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* FAQ or Additional Info */}
        <div className="mt-16 text-center">
          <h2 className="text-2xl font-bold text-neutral mb-4">Need Help?</h2>
          <p className="text-gray-600 mb-4">
            Have questions about our plans? We're here to help.
          </p>
          <Button variant="outline" data-testid="button-contact-support">
            Contact Support
          </Button>
        </div>
      </div>
    </div>
  );
}
