import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Crown } from "lucide-react";

interface Plan {
  name: string;
  tier: string;
  monthlyPrice: number;
  annualPrice: number;
  features: string[];
  popular?: boolean;
}

interface SubscriptionPlansProps {
  onSelectPlan: (tier: string, billing: 'monthly' | 'annual') => void;
  currentTier?: string;
  isLoading?: boolean;
}

export function SubscriptionPlans({ onSelectPlan, currentTier, isLoading }: SubscriptionPlansProps) {
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('annual');

  const plans: Plan[] = [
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

  return (
    <div className="space-y-8">
      {/* Billing Toggle */}
      <div className="flex items-center justify-center">
        <span className="text-sm font-medium">Monthly</span>
        <div className="relative mx-3">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-11 rounded-full p-0 bg-gray-200 hover:bg-gray-300 transition-colors"
            onClick={() => setBillingPeriod(billingPeriod === 'annual' ? 'monthly' : 'annual')}
            data-testid="button-billing-toggle"
          >
            <div className={`absolute h-5 w-5 rounded-full bg-primary shadow-sm transition-transform duration-200 ${
              billingPeriod === 'annual' ? 'translate-x-[1.375rem]' : 'translate-x-0.5'
            }`} />
          </Button>
        </div>
        <span className="text-sm font-medium">
          Annual <Badge variant="secondary" className="ml-1 text-xs">Save 20%</Badge>
        </span>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
              <CardTitle className="text-xl">{plan.name}</CardTitle>
              <div className="text-3xl font-bold text-neutral">
                ${billingPeriod === 'annual' ? plan.annualPrice : plan.monthlyPrice}
              </div>
              <p className="text-sm text-gray-600">
                per month {billingPeriod === 'annual' && '(billed annually)'}
              </p>
            </CardHeader>

            <CardContent>
              <ul className="space-y-2 mb-6">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-center text-sm">
                    <Check className="text-secondary mr-2 h-4 w-4 flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button
                className={`w-full ${plan.popular ? '' : 'variant-outline'}`}
                onClick={() => onSelectPlan(plan.tier, billingPeriod)}
                disabled={isLoading || currentTier === plan.tier}
                data-testid={`button-select-${plan.tier}`}
              >
                {isLoading ? 'Loading...' : 
                 currentTier === plan.tier ? 'Current Plan' : 
                 `Choose ${plan.name}`}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
