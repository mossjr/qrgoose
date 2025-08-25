import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertQrCodeSchema, insertQrScanSchema } from "@shared/schema";
import { z } from "zod";
import QRCode from "qrcode";
import sharp from "sharp";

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
  enterprise: -1, // unlimited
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

      // Check if vanity URL is unique (if provided)
      if (validatedData.vanityUrl) {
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

      // Check if vanity URL is unique (if provided and different from current)
      if (updates.vanityUrl && updates.vanityUrl !== existingQrCode.vanityUrl) {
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

      // Use vanity URL if available, otherwise use short code
      const identifier = qrCode.vanityUrl || qrCode.shortCode;
      const qrUrl = `${process.env.HOST_URL}/qr/${identifier}`;
      
      if (format === 'svg') {
        const svgString = await new Promise<string>((resolve, reject) => {
          QRCode.toString(qrUrl, {
            type: 'svg',
            color: {
              dark: qrCode.foregroundColor || '#000000',
              light: qrCode.backgroundColor || '#FFFFFF',
            },
            width: 256,
          }, (err, string) => {
            if (err) reject(err);
            else resolve(string);
          });
        });
        
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Content-Disposition', `attachment; filename="${qrCode.name}.svg"`);
        res.send(svgString);
      } else {
        const buffer = await new Promise<Buffer>((resolve, reject) => {
          QRCode.toBuffer(qrUrl, {
            color: {
              dark: qrCode.foregroundColor || '#000000',
              light: qrCode.backgroundColor || '#FFFFFF',
            },
            width: 256,
          }, (err, buffer) => {
            if (err) reject(err);
            else resolve(buffer);
          });
        });

        let processedBuffer = buffer;
        let contentType = 'image/png';
        let extension = 'png';

        if (format === 'jpg' || format === 'jpeg') {
          processedBuffer = await sharp(buffer).jpeg().toBuffer();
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

  // Stripe subscription endpoints
  app.post('/api/create-subscription', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { tier, billing } = req.body; // tier: starter/professional/enterprise, billing: monthly/annual
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (user.stripeSubscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
        const latestInvoice = subscription.latest_invoice as Stripe.Invoice;
        const paymentIntent = latestInvoice?.payment_intent as Stripe.PaymentIntent;
        return res.json({
          subscriptionId: subscription.id,
          clientSecret: paymentIntent?.client_secret,
        });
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
      }

      // Price mapping (you'll need to create these in Stripe dashboard)
      const priceIds: Record<string, Record<string, string>> = {
        starter: {
          monthly: process.env.STRIPE_STARTER_MONTHLY_PRICE_ID || 'price_starter_monthly',
          annual: process.env.STRIPE_STARTER_ANNUAL_PRICE_ID || 'price_starter_annual',
        },
        professional: {
          monthly: process.env.STRIPE_PROFESSIONAL_MONTHLY_PRICE_ID || 'price_professional_monthly',
          annual: process.env.STRIPE_PROFESSIONAL_ANNUAL_PRICE_ID || 'price_professional_annual',
        },
        enterprise: {
          monthly: process.env.STRIPE_ENTERPRISE_MONTHLY_PRICE_ID || 'price_enterprise_monthly',
          annual: process.env.STRIPE_ENTERPRISE_ANNUAL_PRICE_ID || 'price_enterprise_annual',
        },
      };

      const priceId = priceIds[tier]?.[billing];
      if (!priceId) {
        return res.status(400).json({ message: 'Invalid subscription tier or billing period' });
      }

      const subscription = await stripe.subscriptions.create({
        customer: customerId,
        items: [{ price: priceId }],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
      });

      await storage.updateUserStripeInfo(userId, customerId, subscription.id);

      const latestInvoice = subscription.latest_invoice as Stripe.Invoice;
      const paymentIntent = latestInvoice?.payment_intent as Stripe.PaymentIntent;
      res.json({
        subscriptionId: subscription.id,
        clientSecret: paymentIntent?.client_secret,
      });
    } catch (error: any) {
      console.error("Error creating subscription:", error);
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
