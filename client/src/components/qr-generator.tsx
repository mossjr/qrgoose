import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { QrCode } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  url: z.string().url("Must be a valid URL"),
  style: z.string().default("classic"),
  foregroundColor: z.string().default("#000000"),
  backgroundColor: z.string().default("#FFFFFF"),
});

type FormData = z.infer<typeof formSchema>;

interface QrGeneratorProps {
  onSuccess?: () => void;
}

export function QrGenerator({ onSuccess }: QrGeneratorProps) {
  const { toast } = useToast();
  const [selectedStyle, setSelectedStyle] = useState("classic");

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      url: "",
      style: "classic",
      foregroundColor: "#000000",
      backgroundColor: "#FFFFFF",
    },
  });

  const createQrCodeMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/qr-codes", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "QR code created successfully!",
      });
      form.reset();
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
      
      const message = error.message || "Failed to create QR code";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    createQrCodeMutation.mutate({
      ...data,
      style: selectedStyle,
    });
  };

  const styles = [
    { id: "classic", name: "Classic", preview: "⬛" },
    { id: "rounded", name: "Rounded", preview: "⬜" },
    { id: "artistic", name: "Artistic", preview: "🎨" },
  ];

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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

          <div>
            <Label className="text-sm font-medium">QR Code Style</Label>
            <div className="grid grid-cols-3 gap-4 mt-2">
              {styles.map((style) => (
                <Card 
                  key={style.id}
                  className={`cursor-pointer transition-colors ${
                    selectedStyle === style.id ? 'border-primary bg-primary/5' : 'border-gray-200'
                  }`}
                  onClick={() => {
                    setSelectedStyle(style.id);
                    form.setValue('style', style.id);
                  }}
                  data-testid={`style-option-${style.id}`}
                >
                  <CardContent className="p-4 text-center">
                    <div className="text-2xl mb-2">{style.preview}</div>
                    <p className="text-xs">{style.name}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="foregroundColor"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Foreground Color</FormLabel>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      {...field}
                      className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
                      data-testid="input-foreground-color"
                    />
                    <FormControl>
                      <Input 
                        {...field}
                        className="flex-1"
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
                  <FormLabel>Background Color</FormLabel>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      {...field}
                      className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
                      data-testid="input-background-color"
                    />
                    <FormControl>
                      <Input 
                        {...field}
                        className="flex-1"
                        data-testid="input-background-color-text"
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* QR Code Preview */}
          <Card className="bg-gray-50">
            <CardContent className="p-6">
              <h4 className="text-sm font-medium text-gray-700 mb-4">QR Code Preview</h4>
              <div className="flex justify-center">
                <div 
                  className="w-48 h-48 border rounded-lg flex items-center justify-center"
                  style={{ 
                    backgroundColor: form.watch('backgroundColor'),
                    color: form.watch('foregroundColor')
                  }}
                >
                  <QrCode size={120} />
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end space-x-3">
            <Button 
              type="button" 
              variant="outline"
              onClick={() => form.reset()}
              data-testid="button-cancel"
            >
              Cancel
            </Button>
            <Button 
              type="submit"
              disabled={createQrCodeMutation.isPending}
              data-testid="button-create-qr-code"
            >
              {createQrCodeMutation.isPending ? "Creating..." : "Create QR Code"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
