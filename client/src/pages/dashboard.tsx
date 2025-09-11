import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { QrGenerator } from "@/components/qr-generator";
import { AnalyticsChart } from "@/components/analytics-chart";
import { 
  QrCode, 
  Plus, 
  Eye, 
  Download, 
  Edit, 
  Trash2, 
  Calendar,
  Users,
  TrendingUp,
  LogOut,
  Copy,
  User
} from "lucide-react";
import type { QrCode as QrCodeType, User as UserType } from "@shared/schema";

export default function Dashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingQrCode, setEditingQrCode] = useState<QrCodeType | null>(null);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [user, authLoading, toast]);

  // Fetch subscription data  
  const { data: subscription } = useQuery<{
    tier: 'free' | 'starter' | 'professional' | 'unlimited';
    status: string;
    qrCodeLimit: number;
    canUseVanityUrls: boolean;
    hasExpiration: boolean;
    currentPeriodEnd?: Date;
  }>({
    queryKey: ["/api/user/subscription"],
    enabled: !!user,
  });

  // Fetch QR codes
  const { data: qrCodes = [], isLoading: qrCodesLoading } = useQuery<QrCodeType[]>({
    queryKey: ["/api/qr-codes"],
    enabled: !!user,
    retry: false,
  });

  // Fetch analytics for all QR codes
  const qrCodeIds = qrCodes.map((qr: QrCodeType) => qr.id);
  const { data: allQrAnalytics = {} } = useQuery({
    queryKey: ["/api/qr-codes/analytics", qrCodeIds],
    queryFn: async () => {
      if (qrCodeIds.length === 0) return {};
      
      const analyticsPromises = qrCodeIds.map(async (id: string) => {
        try {
          const response = await fetch(`/api/analytics/qr-code/${id}`, {
            credentials: 'include',
          });
          if (response.ok) {
            const data = await response.json();
            return { [id]: data };
          }
        } catch (error) {
          console.error(`Failed to fetch analytics for QR code ${id}:`, error);
        }
        return { [id]: { totalScans: 0, scansThisMonth: 0 } };
      });
      
      const results = await Promise.all(analyticsPromises);
      return results.reduce((acc: any, curr: any) => ({ ...acc, ...curr }), {});
    },
    enabled: !!user && qrCodeIds.length > 0,
    retry: false,
  });

  // Fetch user analytics
  const { data: analytics, isLoading: analyticsLoading } = useQuery<{
    totalQrCodes: number;
    totalScans: number;
    scansThisMonth: number;
  }>({
    queryKey: ["/api/analytics/user"],
    enabled: !!user,
    retry: false,
  });

  // Fetch config for HOST_URL
  const { data: config } = useQuery<{ hostUrl: string }>({
    queryKey: ['/api/config'],
  });

  // Delete QR code mutation
  const deleteQrCodeMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/qr-codes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/qr-codes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/analytics/user"] });
      toast({
        title: "Success",
        description: "QR code deleted successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to delete QR code",
        variant: "destructive",
      });
    },
  });

  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  const handleDownload = async (qrCodeId: string, format: string, qrCodeName: string) => {
    try {
      const response = await fetch(`/api/qr-codes/${qrCodeId}/generate?format=${format}`, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to download QR code');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `${qrCodeName}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Success",
        description: `QR code downloaded as ${format.toUpperCase()}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download QR code",
        variant: "destructive",
      });
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Success",
        description: "URL copied to clipboard!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy URL",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (qrCode: QrCodeType) => {
    if (!qrCode.isActive) {
      return <Badge variant="destructive">Inactive</Badge>;
    }
    if (qrCode.expiresAt && new Date() > new Date(qrCode.expiresAt)) {
      return <Badge variant="destructive">Expired</Badge>;
    }
    return <Badge variant="default" className="bg-secondary">Active</Badge>;
  };

  const getSubscriptionLimitText = () => {
    if (!user) return "";
    
    // Use subscription data from Stripe (source of truth)
    const tier = subscription?.tier || 'free';
    const limit = subscription?.qrCodeLimit || 3;
    const used = analytics?.totalQrCodes || 0;
    
    if (limit === -1) return `${used} QR codes`;
    return `${used}/${limit} QR codes`;
  };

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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <img src="/qr-goose-logo.png" alt="QR Goose" className="h-8 w-8 mr-2" />
              <span className="text-xl font-bold text-neutral">QR Goose</span>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                {(user as UserType)?.profileImageUrl && (
                  <img
                    src={(user as UserType)?.profileImageUrl!}
                    alt="Profile"
                    className="w-8 h-8 rounded-full object-cover"
                    data-testid="img-profile"
                  />
                )}
                <span className="text-sm font-medium text-gray-700" data-testid="text-username">
                  {(user as UserType)?.firstName || (user as UserType)?.email}
                </span>
                <Badge variant="outline" data-testid="badge-subscription">
                  {subscription?.tier?.toUpperCase() || 'FREE'}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.location.href = '/profile'}
                data-testid="button-profile"
              >
                <User className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                data-testid="button-logout"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dashboard Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-neutral mb-2">QR Code Dashboard</h1>
            <p className="text-gray-600">Manage and track your QR codes</p>
          </div>
          <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
            setIsCreateDialogOpen(open);
            if (!open) {
              // Reset editing state when dialog closes
              setTimeout(() => setEditingQrCode(null), 100);
            }
          }}>
            <DialogTrigger asChild>
              <Button 
                data-testid="button-create-qr"
                onClick={() => setEditingQrCode(null)}
              >
                <Plus className="mr-2 h-4 w-4" />
                Create New QR Code
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingQrCode ? 'Edit QR Code' : 'Create New QR Code'}</DialogTitle>
              </DialogHeader>
              <QrGenerator 
                editingQrCode={editingQrCode}
                onSuccess={() => {
                  setIsCreateDialogOpen(false);
                  // Reset editing state when dialog closes
                  setTimeout(() => setEditingQrCode(null), 100);
                  queryClient.invalidateQueries({ queryKey: ["/api/qr-codes"] });
                  queryClient.invalidateQueries({ queryKey: ["/api/analytics/user"] });
                }}
                onCancel={() => {
                  setIsCreateDialogOpen(false);
                  // Reset editing state when canceling
                  setTimeout(() => setEditingQrCode(null), 100);
                }}
              />
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total QR Codes</p>
                  {analyticsLoading ? (
                    <Skeleton className="h-8 w-16 mt-1" />
                  ) : (
                    <p className="text-3xl font-bold text-neutral" data-testid="stat-total-qr-codes">
                      {analytics?.totalQrCodes || 0}
                    </p>
                  )}
                </div>
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                  <QrCode className="text-primary h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Scans</p>
                  {analyticsLoading ? (
                    <Skeleton className="h-8 w-16 mt-1" />
                  ) : (
                    <p className="text-3xl font-bold text-neutral" data-testid="stat-total-scans">
                      {analytics?.totalScans || 0}
                    </p>
                  )}
                </div>
                <div className="w-12 h-12 bg-secondary/10 rounded-lg flex items-center justify-center">
                  <TrendingUp className="text-secondary h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">This Month</p>
                  {analyticsLoading ? (
                    <Skeleton className="h-8 w-16 mt-1" />
                  ) : (
                    <p className="text-3xl font-bold text-neutral" data-testid="stat-monthly-scans">
                      {analytics?.scansThisMonth || 0}
                    </p>
                  )}
                </div>
                <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center">
                  <Calendar className="text-accent h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Plan Usage</p>
                  <p className="text-3xl font-bold text-neutral" data-testid="stat-plan-usage">
                    {getSubscriptionLimitText()}
                  </p>
                </div>
                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                  <Users className="text-orange-500 h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Analytics Chart */}
        <div className="mb-8">
          <AnalyticsChart />
        </div>

        {/* QR Codes Table */}
        <Card>
          <CardHeader>
            <CardTitle>Your QR Codes</CardTitle>
          </CardHeader>
          <CardContent>
            {qrCodesLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center space-x-4">
                    <Skeleton className="h-12 w-12 rounded" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (qrCodes as QrCodeType[]).length === 0 ? (
              <div className="text-center py-12">
                <QrCode className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No QR codes yet</h3>
                <p className="text-gray-600 mb-4">Get started by creating your first QR code</p>
                <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-create-first-qr">
                  <Plus className="mr-2 h-4 w-4" />
                  Create Your First QR Code
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>QR Code</TableHead>
                      <TableHead>URL</TableHead>
                      <TableHead>Stats</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(qrCodes as QrCodeType[]).map((qrCode: QrCodeType) => (
                      <TableRow key={qrCode.id} data-testid={`row-qr-code-${qrCode.id}`}>
                        <TableCell>
                          <div className="flex items-center space-x-3">
                            <img 
                              src={`/api/qr-codes/${qrCode.id}/generate?format=png`}
                              alt={`QR Code for ${qrCode.name}`}
                              className="w-12 h-12 border border-gray-200 rounded object-cover"
                              data-testid={`img-qr-code-${qrCode.id}`}
                            />
                            <div>
                              <button 
                                className="font-medium text-gray-900 hover:text-blue-600 text-left transition-colors cursor-pointer" 
                                onClick={() => {
                                  setEditingQrCode(qrCode);
                                  setIsCreateDialogOpen(true);
                                }}
                                data-testid={`text-qr-name-${qrCode.id}`}
                              >
                                {qrCode.name}
                              </button>
                              <div className="text-sm text-gray-500">#{qrCode.id.slice(0, 8)}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="space-y-1">
                            <a 
                              href={qrCode.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="truncate font-medium text-blue-600 hover:text-blue-800 hover:underline block" 
                              title={qrCode.url} 
                              data-testid={`text-qr-url-${qrCode.id}`}
                            >
                              {qrCode.url}
                            </a>
                            <div className="text-xs text-gray-600 font-mono truncate" title={`${config?.hostUrl ? new URL(config.hostUrl).host : window.location.host}/qr/${qrCode.vanityUrl || qrCode.shortCode}`}>
                              {config?.hostUrl ? new URL(config.hostUrl).host : window.location.host}/qr/{qrCode.vanityUrl || qrCode.shortCode}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="text-sm font-medium" data-testid={`text-qr-total-scans-${qrCode.id}`}>
                              {allQrAnalytics[qrCode.id]?.totalScans || 0} scans
                            </div>
                            <div className="text-xs text-gray-500" data-testid={`text-qr-monthly-scans-${qrCode.id}`}>
                              {allQrAnalytics[qrCode.id]?.scansThisMonth || 0} this month
                            </div>
                          </div>
                        </TableCell>
                        <TableCell data-testid={`text-qr-created-${qrCode.id}`}>
                          {qrCode.createdAt ? new Date(qrCode.createdAt).toLocaleDateString() : 'N/A'}
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(qrCode)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => window.open(`/qr/${qrCode.vanityUrl || qrCode.shortCode}`, '_blank')}
                              data-testid={`button-view-${qrCode.id}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingQrCode(qrCode);
                                setIsCreateDialogOpen(true);
                              }}
                              data-testid={`button-edit-${qrCode.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const link = document.createElement('a');
                                link.href = `/api/qr-codes/${qrCode.id}/download-zip`;
                                link.download = `${qrCode.name}_all_formats.zip`;
                                link.click();
                              }}
                              data-testid={`button-download-zip-${qrCode.id}`}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(`${window.location.origin}/qr/${qrCode.vanityUrl || qrCode.shortCode}`)}
                              data-testid={`button-copy-url-${qrCode.id}`}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteQrCodeMutation.mutate(qrCode.id)}
                              disabled={deleteQrCodeMutation.isPending}
                              data-testid={`button-delete-${qrCode.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
