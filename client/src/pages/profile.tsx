import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Crown, Users, Zap, Star, CheckCircle, ArrowUpRight } from "lucide-react";
import { SubscriptionPlans } from "@/components/subscription-plans";
import { useState } from "react";

interface UserSubscription {
  tier: 'free' | 'starter' | 'professional' | 'unlimited';
  status: 'active' | 'inactive' | 'cancelled';
  currentPeriodEnd?: string;
  qrCodeCount: number;
  qrCodeLimit: number;
}

export default function Profile() {
  const { user, isLoading: authLoading } = useAuth();
  const [showPlans, setShowPlans] = useState(false);

  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ["/api/user/subscription"],
    enabled: !!user,
  });

  const { data: analytics } = useQuery({
    queryKey: ["/api/analytics/user"],
    enabled: !!user,
  });

  if (authLoading || subLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Please log in</h1>
          <Button onClick={() => window.location.href = '/api/login'}>
            Log In
          </Button>
        </div>
      </div>
    );
  }

  const mockSubscription: UserSubscription = subscription || {
    tier: 'free',
    status: 'active',
    qrCodeCount: analytics?.totalQrCodes || 0,
    qrCodeLimit: 3,
  };

  const tierInfo = {
    free: {
      name: 'Free',
      icon: <Users className="h-5 w-5" />,
      color: 'bg-gray-100 text-gray-800',
      description: 'Perfect for getting started',
    },
    starter: {
      name: 'Starter',
      icon: <Star className="h-5 w-5" />,
      color: 'bg-blue-100 text-blue-800',
      description: 'Great for personal projects',
    },
    professional: {
      name: 'Professional',
      icon: <Zap className="h-5 w-5" />,
      color: 'bg-purple-100 text-purple-800',
      description: 'Perfect for businesses',
    },
    unlimited: {
      name: 'Unlimited',
      icon: <Crown className="h-5 w-5" />,
      color: 'bg-gradient-to-r from-yellow-400 to-orange-500 text-white',
      description: 'For power users',
    },
  };

  const currentTier = tierInfo[mockSubscription.tier];
  const usagePercent = mockSubscription.qrCodeLimit > 0 
    ? Math.min((mockSubscription.qrCodeCount / mockSubscription.qrCodeLimit) * 100, 100)
    : 0;

  const getInitials = (email: string) => {
    return email.split('@')[0].substring(0, 2).toUpperCase();
  };

  if (showPlans) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <Button 
              variant="outline" 
              onClick={() => setShowPlans(false)}
              className="mb-4"
            >
              ← Back to Profile
            </Button>
            <h1 className="text-3xl font-bold text-gray-900">Choose Your Plan</h1>
            <p className="text-gray-600 mt-2">Upgrade your subscription to unlock more features</p>
          </div>
          <SubscriptionPlans 
            onSelectPlan={(tier, billing) => {
              // Redirect to subscription page with selected plan
              window.location.href = `/subscription?tier=${tier}&billing=${billing}`;
            }}
            currentTier={mockSubscription.tier}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="space-y-8">
          {/* Profile Header */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <Avatar className="h-16 w-16">
                  {user.profileImageUrl ? (
                    <AvatarImage src={user.profileImageUrl} alt="Profile" />
                  ) : (
                    <AvatarFallback className="text-lg font-semibold">
                      {getInitials(user.email || 'User')}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div className="flex-1">
                  <h1 className="text-2xl font-bold text-gray-900">
                    {user.firstName && user.lastName 
                      ? `${user.firstName} ${user.lastName}`
                      : user.email?.split('@')[0] || 'User'
                    }
                  </h1>
                  <p className="text-gray-600">{user.email}</p>
                  <div className="flex items-center space-x-2 mt-2">
                    <Badge className={currentTier.color}>
                      {currentTier.icon}
                      <span className="ml-1">{currentTier.name}</span>
                    </Badge>
                    <span className="text-sm text-gray-500">{currentTier.description}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Subscription Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Zap className="h-5 w-5" />
                <span>Subscription Status</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold">{currentTier.name} Plan</h3>
                  <p className="text-gray-600">{currentTier.description}</p>
                  {mockSubscription.currentPeriodEnd && (
                    <p className="text-sm text-gray-500 mt-1">
                      {mockSubscription.status === 'active' ? 'Renews' : 'Expires'} on{' '}
                      {new Date(mockSubscription.currentPeriodEnd).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <Badge 
                    variant={mockSubscription.status === 'active' ? 'default' : 'secondary'}
                    className="mb-2"
                  >
                    {mockSubscription.status === 'active' ? (
                      <>
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Active
                      </>
                    ) : (
                      mockSubscription.status
                    )}
                  </Badge>
                  {mockSubscription.tier !== 'unlimited' && (
                    <Button 
                      onClick={() => setShowPlans(true)}
                      className="block"
                      data-testid="button-upgrade"
                    >
                      Upgrade Plan
                      <ArrowUpRight className="h-4 w-4 ml-1" />
                    </Button>
                  )}
                </div>
              </div>

              <Separator />

              {/* Usage Stats */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">QR Codes Used</span>
                    <span className="text-sm text-gray-600">
                      {mockSubscription.qrCodeCount} / {mockSubscription.qrCodeLimit === -1 ? '∞' : mockSubscription.qrCodeLimit}
                    </span>
                  </div>
                  {mockSubscription.qrCodeLimit > 0 && (
                    <Progress 
                      value={usagePercent} 
                      className="h-2"
                      data-testid="usage-progress"
                    />
                  )}
                  {usagePercent > 80 && mockSubscription.tier !== 'unlimited' && (
                    <p className="text-sm text-amber-600 mt-2">
                      ⚠️ You're approaching your QR code limit. Consider upgrading for more codes.
                    </p>
                  )}
                </div>

                {analytics && (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900" data-testid="stat-total-scans">
                        {analytics.totalScans || 0}
                      </div>
                      <div className="text-sm text-gray-600">Total Scans</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900" data-testid="stat-monthly-scans">
                        {analytics.scansThisMonth || 0}
                      </div>
                      <div className="text-sm text-gray-600">This Month</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900" data-testid="stat-qr-codes">
                        {analytics.totalQrCodes || 0}
                      </div>
                      <div className="text-sm text-gray-600">QR Codes</div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Plan Features */}
          <Card>
            <CardHeader>
              <CardTitle>Current Plan Features</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm">
                      {mockSubscription.qrCodeLimit === -1 
                        ? 'Unlimited QR codes' 
                        : `Up to ${mockSubscription.qrCodeLimit} QR codes`
                      }
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm">Analytics & tracking</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm">Multiple download formats</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    {['professional', 'unlimited'].includes(mockSubscription.tier) ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border-2 border-gray-300" />
                    )}
                    <span className={`text-sm ${['professional', 'unlimited'].includes(mockSubscription.tier) ? '' : 'text-gray-400'}`}>
                      Custom vanity URLs
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {mockSubscription.tier === 'unlimited' ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border-2 border-gray-300" />
                    )}
                    <span className={`text-sm ${mockSubscription.tier === 'unlimited' ? '' : 'text-gray-400'}`}>
                      Priority support
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {mockSubscription.tier === 'unlimited' ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border-2 border-gray-300" />
                    )}
                    <span className={`text-sm ${mockSubscription.tier === 'unlimited' ? '' : 'text-gray-400'}`}>
                      Advanced customization
                    </span>
                  </div>
                </div>
              </div>
              
              {mockSubscription.tier !== 'unlimited' && (
                <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-gray-900">Want more features?</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        Upgrade to unlock vanity URLs, unlimited QR codes, and priority support.
                      </p>
                    </div>
                    <Button 
                      onClick={() => setShowPlans(true)}
                      data-testid="button-view-plans"
                    >
                      View Plans
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}