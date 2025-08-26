import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { QrCode } from "lucide-react";
import type { QrCode as QrCodeType } from "@shared/schema";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  url: z.string().url("Must be a valid URL"),
  vanityUrl: z.string().min(3, "Vanity URL must be at least 3 characters").max(50, "Vanity URL must be at most 50 characters").regex(/^[a-zA-Z0-9-_]+$/, "Vanity URL can only contain letters, numbers, hyphens, and underscores").optional().or(z.literal("")),
  style: z.string().default("classic"),
  foregroundColor: z.string().default("#000000"),
  backgroundColor: z.string().default("#FFFFFF"),
});

type FormData = z.infer<typeof formSchema>;

interface QrGeneratorProps {
  onSuccess?: () => void;
  onCancel?: () => void;
  editingQrCode?: QrCodeType | null;
}

export function QrGenerator({ onSuccess, onCancel, editingQrCode }: QrGeneratorProps) {
  const { toast } = useToast();
  const [selectedStyle, setSelectedStyle] = useState("classic");
  const [draftQrCode, setDraftQrCode] = useState<QrCodeType | null>(null);
  const [previewKey, setPreviewKey] = useState(0); // Force reload of QR code image

  // Query for app configuration (including HOST_URL)
  const { data: config } = useQuery<{ hostUrl: string }>({
    queryKey: ['/api/config'],
  });

  // Query for user subscription features
  const { data: user } = useQuery<{ subscriptionTier: string }>({
    queryKey: ['/api/auth/user'],
  });

  // Query for QR code analytics when editing
  const { data: qrAnalytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ['/api/analytics/qr-code', editingQrCode?.id],
    enabled: !!editingQrCode?.id,
    retry: false,
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      url: "",
      vanityUrl: "",
      style: "classic",
      foregroundColor: "#000000",
      backgroundColor: "#FFFFFF",
    },
  });

  // Create draft QR code immediately when component mounts
  const createDraftMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/qr-codes/draft");
      return response.json();
    },
    onSuccess: (qrCode: QrCodeType) => {
      setDraftQrCode(qrCode);
      // Update form with draft data
      form.setValue("name", qrCode.name);
      form.setValue("vanityUrl", qrCode.vanityUrl || "");
      form.setValue("style", qrCode.style || "classic");
      form.setValue("foregroundColor", qrCode.foregroundColor || "#000000");
      form.setValue("backgroundColor", qrCode.backgroundColor || "#FFFFFF");
      setSelectedStyle(qrCode.style || "classic");
    },
    onError: (error: any) => {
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
      
      const message = error.message || "Failed to create QR code";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  // Create draft on mount or use existing QR code for editing
  useEffect(() => {
    if (editingQrCode) {
      // We're editing an existing QR code
      setDraftQrCode(editingQrCode);
      form.setValue("name", editingQrCode.name);
      form.setValue("url", editingQrCode.url);
      form.setValue("vanityUrl", editingQrCode.vanityUrl || "");
      form.setValue("style", editingQrCode.style || "classic");
      form.setValue("foregroundColor", editingQrCode.foregroundColor || "#000000");
      form.setValue("backgroundColor", editingQrCode.backgroundColor || "#FFFFFF");
      setSelectedStyle(editingQrCode.style || "classic");
    } else if (!draftQrCode) {
      // Only create new draft if we don't have one and we're not editing
      createDraftMutation.mutate();
    }
  }, [editingQrCode]);

  // Update existing QR code
  const updateQrCodeMutation = useMutation({
    mutationFn: async (data: FormData) => {
      if (!draftQrCode) throw new Error("No draft QR code to update");
      const response = await apiRequest("PATCH", `/api/qr-codes/${draftQrCode.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "QR code saved successfully!",
      });
      onSuccess?.();
    },
    onError: (error: any) => {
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
      
      const message = error.message || "Failed to save QR code";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  // Update preview when style changes (debounced to reduce API calls)
  const handleStyleChange = (newStyle: string) => {
    setSelectedStyle(newStyle);
    form.setValue("style", newStyle);
    // Reduced debounce for more responsive updates
    setTimeout(() => setPreviewKey(prev => prev + 1), 150);
  };

  // Update preview when colors change (debounced to reduce API calls)
  const handleColorChange = (field: "foregroundColor" | "backgroundColor", color: string) => {
    form.setValue(field, color);
    // Reduced debounce for more responsive updates
    setTimeout(() => setPreviewKey(prev => prev + 1), 150);
  };

  const onSubmit = (data: FormData) => {
    if (!draftQrCode) {
      toast({
        title: "Error",
        description: "No QR code to save",
        variant: "destructive",
      });
      return;
    }
    updateQrCodeMutation.mutate(data);
  };

  const styles = [
    { 
      id: "classic", 
      name: "Classic", 
      preview: (
        <div className="w-8 h-8 bg-gray-800 grid grid-cols-3 gap-0.5">
          {[...Array(9)].map((_, i) => (
            <div key={i} className="bg-gray-800 w-full h-full"></div>
          ))}
        </div>
      ),
      description: "Sharp corners, traditional look"
    },
    { 
      id: "rounded", 
      name: "Rounded", 
      preview: (
        <div className="w-8 h-8 bg-gray-800 grid grid-cols-3 gap-0.5 rounded-lg">
          {[...Array(9)].map((_, i) => (
            <div key={i} className="bg-gray-800 w-full h-full rounded-sm"></div>
          ))}
        </div>
      ),
      description: "Soft rounded corners, modern feel"
    },
  ];

  return (
    <div className="space-y-6">
      {/* Analytics Section for Editing - Compact */}
      {editingQrCode && (
        <div className="bg-gray-50 rounded-lg p-3">
          <h3 className="text-base font-medium text-gray-900 mb-2">Performance Stats</h3>
          {analyticsLoading ? (
            <div className="grid grid-cols-4 gap-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white rounded p-2">
                  <div className="h-3 bg-gray-200 rounded animate-pulse mb-1"></div>
                  <div className="h-4 bg-gray-200 rounded animate-pulse"></div>
                </div>
              ))}
            </div>
          ) : qrAnalytics ? (
            <div className="grid grid-cols-4 gap-3">
              <div className="bg-white rounded p-2">
                <div className="text-xs text-gray-600">Total</div>
                <div className="text-lg font-bold text-gray-900" data-testid="analytics-total-scans">
                  {qrAnalytics.totalScans || 0}
                </div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-xs text-gray-600">Monthly</div>
                <div className="text-lg font-bold text-blue-600" data-testid="analytics-monthly-scans">
                  {qrAnalytics.scansThisMonth || 0}
                </div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-xs text-gray-600">Country</div>
                <div className="text-sm font-semibold text-gray-900 truncate" data-testid="analytics-top-country">
                  {qrAnalytics.topCountries?.[0]?.country || 'N/A'}
                </div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-xs text-gray-600">Device</div>
                <div className="text-sm font-semibold text-gray-900 truncate" data-testid="analytics-top-device">
                  {qrAnalytics.topDevices?.[0]?.device || 'N/A'}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-gray-500 text-center py-2 text-sm">
              No analytics data available yet
            </div>
          )}
        </div>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>QR Code Name</FormLabel>
                <FormControl>
                  <Input 
                    placeholder="My Website QR Code" 
                    {...field}
                    data-testid="input-qr-name"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="url"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Destination URL</FormLabel>
                <FormControl>
                  <Input 
                    type="url"
                    placeholder="https://example.com" 
                    {...field}
                    data-testid="input-qr-url"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="vanityUrl"
            render={({ field }) => {
              const isFreeTier = user?.subscriptionTier === 'free';
              const canUseVanityUrls = !isFreeTier;
              
              return (
                <FormItem>
                  <FormLabel>
                    Custom URL (Optional)
                    {isFreeTier && (
                      <span className="text-xs text-orange-600 ml-2">
                        Available for Professional and Unlimited subscribers
                      </span>
                    )}
                  </FormLabel>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-500 whitespace-nowrap">
                      {config?.hostUrl ? new URL(config.hostUrl).host : window.location.host}/qr/
                    </span>
                    <FormControl>
                      <Input 
                        placeholder="my-company"
                        {...field}
                        onChange={(e) => {
                          const value = e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '');
                          field.onChange(value);
                          setPreviewKey(prev => prev + 1);
                        }}
                        disabled={!canUseVanityUrls}
                        className={!canUseVanityUrls ? "bg-gray-100 text-gray-400" : ""}
                        data-testid="input-vanity-url"
                      />
                    </FormControl>
                  </div>
                  <p className="text-xs text-gray-500">
                    {isFreeTier 
                      ? "Upgrade to Professional or Unlimited to use custom URLs."
                      : "Leave empty to use auto-generated code. Only letters, numbers, hyphens, and underscores."
                    }
                  </p>
                  <FormMessage />
                </FormItem>
              );
            }}
          />

          <div className="grid md:grid-cols-2 gap-6">
            {/* Left Column: Form Fields */}
            <div className="space-y-4">
              
              {/* QR Code Style Selection */}
              <div>
                <Label className="text-sm font-medium">QR Code Style</Label>
                <div className="grid grid-cols-2 gap-3 mt-2">
                  {styles.map((style) => (
                    <Card 
                      key={style.id}
                      className={`cursor-pointer transition-all hover:shadow-md ${
                        selectedStyle === style.id ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => handleStyleChange(style.id)}
                      data-testid={`style-option-${style.id}`}
                    >
                      <CardContent className="p-3 text-center">
                        <div className="flex justify-center mb-2">{style.preview}</div>
                        <p className="text-xs font-medium">{style.name}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Color Scheme Section - Compact */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Color Scheme</Label>
                
                {/* Preset Color Combinations - Compact */}
                <div className="space-y-2">
                  <p className="text-xs text-gray-600">Quick Presets</p>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { name: "Classic", fg: "#000000", bg: "#FFFFFF" },
                      { name: "Ocean", fg: "#1e40af", bg: "#f0f9ff" },
                      { name: "Forest", fg: "#166534", bg: "#f0fdf4" },
                      { name: "Sunset", fg: "#dc2626", bg: "#fef2f2" },
                      { name: "Purple", fg: "#7c3aed", bg: "#faf5ff" },
                      { name: "Gold", fg: "#d97706", bg: "#fffbeb" },
                      { name: "Dark", fg: "#ffffff", bg: "#111827" },
                      { name: "Rose", fg: "#e11d48", bg: "#fff1f2" },
                    ].map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          form.setValue("foregroundColor", preset.fg);
                          form.setValue("backgroundColor", preset.bg);
                          handleColorChange("foregroundColor", preset.fg);
                          handleColorChange("backgroundColor", preset.bg);
                        }}
                        className="flex flex-col items-center p-1.5 border border-gray-200 rounded-lg hover:border-gray-300 transition-colors"
                        data-testid={`preset-${preset.name.toLowerCase()}`}
                      >
                        <div className="w-6 h-6 rounded border border-gray-300 mb-1 relative overflow-hidden">
                          <div 
                            className="w-full h-full"
                            style={{ backgroundColor: preset.bg }}
                          >
                            <div 
                              className="w-2/3 h-2/3 m-auto mt-0.5"
                              style={{ backgroundColor: preset.fg }}
                            ></div>
                          </div>
                        </div>
                        <span className="text-xs">{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Color Inputs - Compact */}
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="foregroundColor"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">Foreground</FormLabel>
                        <div className="flex items-center space-x-2">
                          <input
                            type="color"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              handleColorChange("foregroundColor", e.target.value);
                            }}
                            className="w-8 h-8 border border-gray-300 rounded cursor-pointer"
                            data-testid="input-foreground-color"
                          />
                          <FormControl>
                            <Input 
                              {...field}
                              className="flex-1 text-xs"
                              onChange={(e) => {
                                field.onChange(e);
                                handleColorChange("foregroundColor", e.target.value);
                              }}
                              data-testid="input-foreground-color-text"
                            />
                          </FormControl>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="backgroundColor"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">Background</FormLabel>
                        <div className="flex items-center space-x-2">
                          <input
                            type="color"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              handleColorChange("backgroundColor", e.target.value);
                            }}
                            className="w-8 h-8 border border-gray-300 rounded cursor-pointer"
                            data-testid="input-background-color"
                          />
                          <FormControl>
                            <Input 
                              {...field}
                              className="flex-1 text-xs"
                              onChange={(e) => {
                                field.onChange(e);
                                handleColorChange("backgroundColor", e.target.value);
                              }}
                              data-testid="input-background-color-text"
                            />
                          </FormControl>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>

            {/* Right Column: QR Code Preview */}
            <div className="space-y-3">
              {draftQrCode && (
                <>
                  <Label>Live Preview</Label>
                  <div className="flex flex-col items-center space-y-3">
                    <div className="border border-gray-200 rounded-lg p-4 bg-transparent" style={{
                      backgroundImage: `repeating-conic-gradient(#f3f4f6 0% 25%, transparent 0% 50%) 50% / 20px 20px`
                    }}>
                      <img 
                        key={previewKey}
                        src={`/api/qr-codes/${draftQrCode.id}/generate?format=png&t=${previewKey}&style=${form.getValues("style")}&fg=${encodeURIComponent(form.getValues("foregroundColor"))}&bg=${encodeURIComponent(form.getValues("backgroundColor"))}`}
                        alt="QR Code Preview"
                        className="w-40 h-40 object-contain"
                        data-testid="qr-preview"
                      />
                    </div>
                    <div className="text-xs text-gray-600 font-mono bg-gray-50 px-2 py-1 rounded text-center">
                      {config?.hostUrl ? new URL(config.hostUrl).host : window.location.host}/qr/{form.getValues("vanityUrl") || draftQrCode.shortCode}
                    </div>
                  </div>
                  
                  {/* Download Options */}
                  {editingQrCode && (
                    <div className="space-y-3">
                      <Label className="text-sm font-medium">Download Options</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = `/api/qr-codes/${editingQrCode.id}/generate?format=svg&style=${form.getValues("style")}&fg=${encodeURIComponent(form.getValues("foregroundColor"))}&bg=${encodeURIComponent(form.getValues("backgroundColor"))}`;
                            link.download = `${editingQrCode.name}.svg`;
                            link.click();
                          }}
                          data-testid="download-svg"
                        >
                          SVG
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = `/api/qr-codes/${editingQrCode.id}/generate?format=png&style=${form.getValues("style")}&fg=${encodeURIComponent(form.getValues("foregroundColor"))}&bg=${encodeURIComponent(form.getValues("backgroundColor"))}`;
                            link.download = `${editingQrCode.name}.png`;
                            link.click();
                          }}
                          data-testid="download-png"
                        >
                          PNG
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = `/api/qr-codes/${editingQrCode.id}/generate?format=jpg&style=${form.getValues("style")}&fg=${encodeURIComponent(form.getValues("foregroundColor"))}&bg=${encodeURIComponent(form.getValues("backgroundColor"))}`;
                            link.download = `${editingQrCode.name}.jpg`;
                            link.click();
                          }}
                          data-testid="download-jpg"
                        >
                          JPG
                        </Button>
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = `/api/qr-codes/${editingQrCode.id}/download-zip?style=${form.getValues("style")}&fg=${encodeURIComponent(form.getValues("foregroundColor"))}&bg=${encodeURIComponent(form.getValues("backgroundColor"))}`;
                            link.download = `${editingQrCode.name}_all_formats.zip`;
                            link.click();
                          }}
                          data-testid="download-zip"
                        >
                          ZIP All
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>


          {/* Loading state or additional preview */}
          {createDraftMutation.isPending && (
            <div className="text-center py-4">
              <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
              <p className="text-sm text-gray-600 mt-2">Generating QR code...</p>
            </div>
          )}

          <div className="flex justify-end space-x-3">
            <Button 
              type="button" 
              variant="outline"
              onClick={() => {
                if (onCancel) {
                  onCancel();
                } else {
                  form.reset();
                }
              }}
              data-testid="button-cancel"
            >
              Cancel
            </Button>
            <Button 
              type="submit"
              disabled={updateQrCodeMutation.isPending || !draftQrCode}
              data-testid="button-save-qr-code"
            >
              {updateQrCodeMutation.isPending ? "Saving..." : "Save QR Code"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
