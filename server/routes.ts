import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertQrCodeSchema, insertQrScanSchema } from "@shared/schema";
import { z } from "zod";
import QRCode from "qrcode";
import sharp from "sharp";
import AdmZip from "adm-zip";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-07-30.basil",
});

const SUBSCRIPTION_LIMITS = {
  free: 3,
  starter: 3,
  professional: 10,
  unlimited: -1, // unlimited
};

const STRIPE_PRODUCTS = {
  starter: process.env.PRODUCT_STARTER_ID,
  professional: process.env.PRODUCT_PROFESSIONAL_ID,
  unlimited: process.env.PRODUCT_UNLIMITED_ID,
};

const TIER_FEATURES = {
  free: { vanityUrls: false },
  starter: { vanityUrls: false },
  professional: { vanityUrls: true },
  unlimited: { vanityUrls: true },
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // QR Code redirect endpoint (public) - using short codes or vanity URLs
  app.get('/qr/:identifier', async (req, res) => {
    try {
      // Try to find by vanity URL first, then by short code
      let qrCode = await storage.getQrCodeByVanityUrl(req.params.identifier);
      if (!qrCode) {
        qrCode = await storage.getQrCodeByShortCode(req.params.identifier);
      }
      
      if (!qrCode || !qrCode.isActive) {
        return res.status(404).json({ message: "QR code not found" });
      }

      // Check if expired (for free tier)
      if (qrCode.expiresAt && new Date() > qrCode.expiresAt) {
        await storage.updateQrCode(qrCode.id, { isActive: false });
        return res.status(410).json({ message: "QR code has expired" });
      }

      // Record the scan
      const userAgent = req.headers['user-agent'] || '';
      const device = /Mobile|Android|iPhone|iPad/.test(userAgent) ? 'mobile' : 
                   /Tablet/.test(userAgent) ? 'tablet' : 'desktop';
      
      await storage.recordQrScan({
        qrCodeId: qrCode.id,
        ipAddress: req.ip,
        userAgent,
        device,
        referrer: req.headers.referer,
      });

      // Redirect to the target URL
      res.redirect(qrCode.url);
    } catch (error) {
      console.error("Error processing QR scan:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Helper function to check if user can use vanity URLs
  async function canUseVanityUrls(userId: string): Promise<boolean> {
    const user = await storage.getUser(userId);
    if (!user || !user.stripeSubscriptionId) {
      return TIER_FEATURES[user?.subscriptionTier as keyof typeof TIER_FEATURES]?.vanityUrls || false;
    }

    try {
      const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
      const productId = subscription.items.data[0]?.price?.product;
      
      // Check if this is a Professional or Unlimited product
      return productId === STRIPE_PRODUCTS.professional || productId === STRIPE_PRODUCTS.unlimited;
    } catch (error) {
      console.error("Error checking subscription:", error);
      return false;
    }
  }

  // Create draft QR code with short URL immediately
  app.post('/api/qr-codes/draft', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check subscription limits
      const activeCount = await storage.getActiveQrCodesCount(userId);
      const limit = SUBSCRIPTION_LIMITS[user.subscriptionTier as keyof typeof SUBSCRIPTION_LIMITS];
      
      if (limit !== -1 && activeCount >= limit) {
        return res.status(403).json({ 
          message: `You have reached your plan limit of ${limit} QR codes. Please upgrade your subscription.` 
        });
      }

      // Set expiration for free tier
      let expiresAt = null;
      if (user.subscriptionTier === 'free') {
        expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 14); // 14 days from now
      }

      // Create draft QR code with placeholder URL
      const qrCode = await storage.createQrCode({
        name: "Untitled QR Code",
        url: "https://example.com", // Placeholder URL
        style: "classic",
        foregroundColor: "#000000",
        backgroundColor: "#FFFFFF",
        vanityUrl: undefined, // No vanity URL for drafts
        userId,
        expiresAt,
      });

      res.status(201).json(qrCode);
    } catch (error) {
      console.error("Error creating draft QR code:", error);
      res.status(500).json({ message: "Failed to create draft QR code" });
    }
  });

  // Check if vanity URL is available
  app.get('/api/qr-codes/check-vanity/:vanityUrl', isAuthenticated, async (req, res) => {
    try {
      const exists = await storage.checkVanityUrlExists(req.params.vanityUrl);
      res.json({ available: !exists });
    } catch (error) {
      console.error("Error checking vanity URL:", error);
      res.status(500).json({ message: "Failed to check vanity URL" });
    }
  });

  // QR Code CRUD endpoints
  app.get('/api/qr-codes', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const qrCodes = await storage.getQrCodesByUserId(userId);
      res.json(qrCodes);
    } catch (error) {
      console.error("Error fetching QR codes:", error);
      res.status(500).json({ message: "Failed to fetch QR codes" });
    }
  });

  app.post('/api/qr-codes', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check subscription limits
      const activeCount = await storage.getActiveQrCodesCount(userId);
      const limit = SUBSCRIPTION_LIMITS[user.subscriptionTier as keyof typeof SUBSCRIPTION_LIMITS];
      
      if (limit !== -1 && activeCount >= limit) {
        return res.status(403).json({ 
          message: `You have reached your plan limit of ${limit} QR codes. Please upgrade your subscription.` 
        });
      }

      const validatedData = insertQrCodeSchema.parse(req.body);

      // Check if user can use vanity URLs and if vanity URL is unique
      if (validatedData.vanityUrl) {
        const canUseVanity = await canUseVanityUrls(userId);
        if (!canUseVanity) {
          return res.status(403).json({ message: "Vanity URLs are only available with Professional and Unlimited plans." });
        }
        
        const vanityExists = await storage.checkVanityUrlExists(validatedData.vanityUrl);
        if (vanityExists) {
          return res.status(400).json({ message: "This custom URL is already taken. Please choose a different one." });
        }
      }
      
      // Set expiration for free tier
      let expiresAt = null;
      if (user.subscriptionTier === 'free') {
        expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 14); // 14 days from now
      }

      const qrCode = await storage.createQrCode({
        ...validatedData,
        userId,
        expiresAt,
      });

      res.status(201).json(qrCode);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating QR code:", error);
      res.status(500).json({ message: "Failed to create QR code" });
    }
  });

  app.patch('/api/qr-codes/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const qrCodeId = req.params.id;
      
      const existingQrCode = await storage.getQrCodeById(qrCodeId);
      if (!existingQrCode || existingQrCode.userId !== userId) {
        return res.status(404).json({ message: "QR code not found" });
      }

      const updates = req.body;
      delete updates.id;
      delete updates.userId;
      delete updates.createdAt;

      // Check if user can use vanity URLs and if vanity URL is unique
      if (updates.vanityUrl && updates.vanityUrl !== existingQrCode.vanityUrl) {
        const canUseVanity = await canUseVanityUrls(userId);
        if (!canUseVanity) {
          return res.status(403).json({ message: "Vanity URLs are only available with Professional and Unlimited plans." });
        }
        
        const vanityExists = await storage.checkVanityUrlExists(updates.vanityUrl);
        if (vanityExists) {
          return res.status(400).json({ message: "This custom URL is already taken. Please choose a different one." });
        }
      }

      const updatedQrCode = await storage.updateQrCode(qrCodeId, updates);
      res.json(updatedQrCode);
    } catch (error) {
      console.error("Error updating QR code:", error);
      res.status(500).json({ message: "Failed to update QR code" });
    }
  });

  app.delete('/api/qr-codes/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const qrCodeId = req.params.id;
      
      const existingQrCode = await storage.getQrCodeById(qrCodeId);
      if (!existingQrCode || existingQrCode.userId !== userId) {
        return res.status(404).json({ message: "QR code not found" });
      }

      await storage.deleteQrCode(qrCodeId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting QR code:", error);
      res.status(500).json({ message: "Failed to delete QR code" });
    }
  });

  // QR Code generation and download endpoints
  app.get('/api/qr-codes/:id/generate', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const qrCodeId = req.params.id;
      const format = req.query.format || 'png'; // png, jpg, svg
      
      const qrCode = await storage.getQrCodeById(qrCodeId);
      if (!qrCode || qrCode.userId !== userId) {
        return res.status(404).json({ message: "QR code not found" });
      }

      // Use query parameters for live preview, fall back to saved values
      const foregroundColor = req.query.fg || qrCode.foregroundColor || '#000000';
      const backgroundColor = req.query.bg || qrCode.backgroundColor || '#FFFFFF';
      const style = req.query.style || qrCode.style || 'classic';

      // Use vanity URL if available, otherwise use short code
      const identifier = qrCode.vanityUrl || qrCode.shortCode;
      const qrUrl = `${process.env.HOST_URL}/qr/${identifier}`;
      
      // Configure QR code options based on style
      const getQrOptions = (style: string) => {
        const baseOptions = {
          color: {
            dark: foregroundColor,
            light: backgroundColor,
          },
          width: 256,
          margin: 1,
        };

        switch (style) {
          case 'rounded':
            return {
              ...baseOptions,
              // For rounded style, we'll modify the error correction level and margin
              errorCorrectionLevel: 'M' as const,
              margin: 2,
            };
          default: // classic
            return {
              ...baseOptions,
              errorCorrectionLevel: 'M' as const,
              margin: 1,
            };
        }
      };

      const qrOptions = getQrOptions(style);
      
      if (format === 'svg') {
        let svgString = await new Promise<string>((resolve, reject) => {
          QRCode.toString(qrUrl, {
            ...qrOptions,
            type: 'svg',
          }, (err, string) => {
            if (err) reject(err);
            else resolve(string);
          });
        });

        // Apply style modifications to SVG
        if (style === 'rounded') {
          // Add rounded corners to each square in the SVG
          svgString = svgString.replace(/<rect/g, '<rect rx="2" ry="2"');
        }
        
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Content-Disposition', `attachment; filename="${qrCode.name}.svg"`);
        res.send(svgString);
      } else {
        const buffer = await new Promise<Buffer>((resolve, reject) => {
          QRCode.toBuffer(qrUrl, qrOptions, (err, buffer) => {
            if (err) reject(err);
            else resolve(buffer);
          });
        });

        let processedBuffer = buffer;

        // Apply style modifications to PNG/JPG using Sharp
        if (style === 'rounded') {
          // Create rounded corners effect
          const roundedCorners = Buffer.from(`
            <svg width="256" height="256">
              <rect width="256" height="256" fill="white" rx="20" ry="20"/>
            </svg>
          `);
          
          processedBuffer = await sharp(buffer)
            .composite([{
              input: roundedCorners,
              blend: 'dest-in'
            }])
            .png()
            .toBuffer();
        }

        let contentType = 'image/png';
        let extension = 'png';

        if (format === 'jpg' || format === 'jpeg') {
          processedBuffer = await sharp(processedBuffer).jpeg().toBuffer();
          contentType = 'image/jpeg';
          extension = 'jpg';
        }

        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${qrCode.name}.${extension}"`);
        res.send(processedBuffer);
      }
    } catch (error) {
      console.error("Error generating QR code:", error);
      res.status(500).json({ message: "Failed to generate QR code" });
    }
  });

  // ZIP download endpoint for all formats
  app.get('/api/qr-codes/:id/download-zip', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const qrCodeId = req.params.id;
      
      const qrCode = await storage.getQrCodeById(qrCodeId);
      if (!qrCode || qrCode.userId !== userId) {
        return res.status(404).json({ message: "QR code not found" });
      }

      // Use query parameters for live preview, fall back to saved values
      const foregroundColor = req.query.fg || qrCode.foregroundColor || '#000000';
      const backgroundColor = req.query.bg || qrCode.backgroundColor || '#FFFFFF';
      const style = req.query.style || qrCode.style || 'classic';

      // Use vanity URL if available, otherwise use short code
      const identifier = qrCode.vanityUrl || qrCode.shortCode;
      const qrUrl = `${process.env.HOST_URL}/qr/${identifier}`;
      
      // Configure QR code options based on style
      const getQrOptions = (style: string) => {
        const baseOptions = {
          color: {
            dark: foregroundColor,
            light: backgroundColor,
          },
          width: 256,
          margin: 1,
        };

        switch (style) {
          case 'rounded':
            return {
              ...baseOptions,
              errorCorrectionLevel: 'M' as const,
              margin: 2,
            };
          default: // classic
            return {
              ...baseOptions,
              errorCorrectionLevel: 'M' as const,
              margin: 1,
            };
        }
      };

      const qrOptions = getQrOptions(style);
      
      // Generate all three formats
      const [svgString, pngBuffer, jpgBuffer] = await Promise.all([
        // SVG
        new Promise<string>((resolve, reject) => {
          QRCode.toString(qrUrl, {
            ...qrOptions,
            type: 'svg',
          }, (err, string) => {
            if (err) reject(err);
            else {
              let modifiedString = string;
              if (style === 'rounded') {
                modifiedString = modifiedString.replace(/<rect/g, '<rect rx="2" ry="2"');
              }
              resolve(modifiedString);
            }
          });
        }),
        // PNG
        new Promise<Buffer>(async (resolve, reject) => {
          QRCode.toBuffer(qrUrl, qrOptions, async (err, buffer) => {
            if (err) reject(err);
            else {
              let processedBuffer = buffer;
              if (style === 'rounded') {
                const roundedCorners = Buffer.from(`
                  <svg width="256" height="256">
                    <rect width="256" height="256" fill="white" rx="20" ry="20"/>
                  </svg>
                `);
                
                processedBuffer = await sharp(buffer)
                  .composite([{
                    input: roundedCorners,
                    blend: 'dest-in'
                  }])
                  .png()
                  .toBuffer();
              }
              resolve(processedBuffer);
            }
          });
        }),
        // JPG
        new Promise<Buffer>(async (resolve, reject) => {
          QRCode.toBuffer(qrUrl, qrOptions, async (err, buffer) => {
            if (err) reject(err);
            else {
              let processedBuffer = buffer;
              if (style === 'rounded') {
                const roundedCorners = Buffer.from(`
                  <svg width="256" height="256">
                    <rect width="256" height="256" fill="white" rx="20" ry="20"/>
                  </svg>
                `);
                
                processedBuffer = await sharp(buffer)
                  .composite([{
                    input: roundedCorners,
                    blend: 'dest-in'
                  }])
                  .png()
                  .toBuffer();
              }
              const jpgBuffer = await sharp(processedBuffer).jpeg().toBuffer();
              resolve(jpgBuffer);
            }
          });
        })
      ]);

      // Create a ZIP file
      const zip = new AdmZip();
      
      zip.addFile(`${qrCode.name}.svg`, Buffer.from(svgString));
      zip.addFile(`${qrCode.name}.png`, pngBuffer);
      zip.addFile(`${qrCode.name}.jpg`, jpgBuffer);
      
      const zipBuffer = zip.toBuffer();
      
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${qrCode.name}_all_formats.zip"`);
      res.send(zipBuffer);
    } catch (error) {
      console.error("Error generating ZIP file:", error);
      res.status(500).json({ message: "Failed to generate ZIP file" });
    }
  });

  // Configuration endpoint for frontend
  app.get('/api/config', (req, res) => {
    res.json({
      hostUrl: process.env.HOST_URL
    });
  });

  // Analytics endpoints
  app.get('/api/analytics/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analytics = await storage.getUserAnalytics(userId);
      res.json(analytics);
    } catch (error) {
      console.error("Error fetching user analytics:", error);
      res.status(500).json({ message: "Failed to fetch analytics" });
    }
  });

  // Daily analytics breakdown by QR code for chart
  app.get('/api/analytics/daily-breakdown', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const analytics = await storage.getDailyAnalyticsBreakdown(userId);
      res.json(analytics);
    } catch (error) {
      console.error("Error fetching daily analytics breakdown:", error);
      res.status(500).json({ message: "Failed to fetch daily analytics" });
    }
  });

  app.get('/api/analytics/qr-code/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const qrCodeId = req.params.id;
      
      const qrCode = await storage.getQrCodeById(qrCodeId);
      if (!qrCode || qrCode.userId !== userId) {
        return res.status(404).json({ message: "QR code not found" });
      }

      const analytics = await storage.getQrCodeAnalytics(qrCodeId);
      res.json(analytics);
    } catch (error) {
      console.error("Error fetching QR code analytics:", error);
      res.status(500).json({ message: "Failed to fetch analytics" });
    }
  });

  // Get user subscription endpoint
  app.get('/api/user/subscription', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Get user's QR code count
      const qrCodes = await storage.getQrCodesByUserId(userId);
      const qrCodeCount = qrCodes.length;

      // Determine subscription tier and limits
      const tier = user.subscriptionTier || 'free';
      const qrCodeLimit = SUBSCRIPTION_LIMITS[tier as keyof typeof SUBSCRIPTION_LIMITS];

      const subscription = {
        tier,
        status: user.stripeSubscriptionId ? 'active' : 'inactive',
        qrCodeCount,
        qrCodeLimit,
        currentPeriodEnd: null, // Will be populated from Stripe subscription data when needed
      };

      res.json(subscription);
    } catch (error) {
      console.error("Error fetching user subscription:", error);
      res.status(500).json({ message: "Failed to fetch subscription" });
    }
  });

  // Stripe subscription endpoints
  // Stripe checkout session endpoints (direct Stripe hosted checkout)
  app.post('/api/create-checkout-session', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { tier, billing } = req.body; // tier: starter/professional/unlimited, billing: monthly/annual
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // If user already has a subscription, we still want to allow them to change tiers
      // by creating a new checkout session. The webhook will handle updating the subscription.
      if (user.stripeSubscriptionId) {
        console.log('User has existing subscription:', user.stripeSubscriptionId);
        const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
        const currentProductId = subscription.items.data[0]?.price?.product as string;
        const requestedProductId = STRIPE_PRODUCTS[tier as keyof typeof STRIPE_PRODUCTS];
        
        // If user is requesting the same tier they already have, redirect them
        if (currentProductId === requestedProductId) {
          return res.status(400).json({ 
            message: 'You are already subscribed to this plan',
            currentSubscription: true
          });
        }
        
        console.log('Creating checkout session for subscription change');
      }

      if (!user.email) {
        return res.status(400).json({ message: 'No user email on file' });
      }

      // Create Stripe customer if needed
      let customerId = user.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        });
        customerId = customer.id;
        // Update user with customer ID if needed
        if (!user.stripeCustomerId) {
          await storage.updateUser(userId, { stripeCustomerId: customerId });
        }
      }

      // Use Stripe Product IDs - Stripe will handle pricing automatically
      const productIds: Record<string, string> = {
        starter: STRIPE_PRODUCTS.starter!,
        professional: STRIPE_PRODUCTS.professional!,
        unlimited: STRIPE_PRODUCTS.unlimited!,
      };

      const productId = productIds[tier];
      if (!productId) {
        return res.status(400).json({ message: 'Invalid subscription tier' });
      }

      // Get available prices for this product
      const prices = await stripe.prices.list({
        product: productId,
        active: true,
      });
      
      const priceId = prices.data.find(price => {
        const isMonthly = price.recurring?.interval === 'month';
        const isAnnual = price.recurring?.interval === 'year';
        return billing === 'monthly' ? isMonthly : isAnnual;
      })?.id;

      if (!priceId) {
        return res.status(400).json({ message: 'No valid price found for this billing period' });
      }

      // Create Stripe Checkout Session (hosted checkout page)
      console.log('Creating Stripe checkout session with:', {
        customerId,
        priceId,
        tier,
        billing,
        userId
      });

      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ['card'],
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${req.protocol}://${req.get('host')}/dashboard?success=true`,
        cancel_url: `${req.protocol}://${req.get('host')}/subscription?canceled=true`,
        metadata: {
          userId: userId,
          tier: tier,
        },
      });

      console.log('Stripe checkout session created:', {
        sessionId: session.id,
        url: session.url,
        hasUrl: !!session.url
      });

      const responseData = {
        checkoutUrl: session.url,
        sessionId: session.id
      };
      
      console.log('Sending response:', responseData);

      res.json(responseData);
    } catch (error: any) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // Stripe webhook endpoint
  app.post('/api/stripe/webhook', async (req, res) => {
    try {
      const sig = req.headers['stripe-signature'];
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

      if (!webhookSecret || !sig) {
        return res.status(400).send('Missing webhook signature');
      }

      const event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);

      switch (event.type) {
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
          // Update user subscription status based on Stripe webhook
          // You'll need to implement this based on your needs
          break;
        }
        case 'invoice.payment_succeeded': {
          const invoice = event.data.object as Stripe.Invoice;
          // Handle successful payment
          break;
        }
        case 'invoice.payment_failed': {
          const invoice = event.data.object as Stripe.Invoice;
          // Handle failed payment
          break;
        }
      }

      res.json({ received: true });
    } catch (error: any) {
      console.error('Stripe webhook error:', error);
      res.status(400).send(`Webhook Error: ${error.message}`);
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
