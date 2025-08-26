import {
  users,
  qrCodes,
  qrScans,
  type User,
  type UpsertUser,
  type QrCode,
  type InsertQrCode,
  type QrScan,
  type InsertQrScan,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, count, and, gte, sql } from "drizzle-orm";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUser(userId: string, updates: Partial<User>): Promise<User>;
  updateUserStripeInfo(userId: string, customerId: string, subscriptionId: string): Promise<User>;
  
  // QR Code operations
  createQrCode(qrCode: InsertQrCode & { userId: string }): Promise<QrCode>;
  getQrCodesByUserId(userId: string): Promise<QrCode[]>;
  getQrCodeById(id: string): Promise<QrCode | undefined>;
  getQrCodeByShortCode(shortCode: string): Promise<QrCode | undefined>;
  getQrCodeByVanityUrl(vanityUrl: string): Promise<QrCode | undefined>;
  checkVanityUrlExists(vanityUrl: string): Promise<boolean>;
  updateQrCode(id: string, updates: Partial<QrCode>): Promise<QrCode | undefined>;
  deleteQrCode(id: string): Promise<boolean>;
  getActiveQrCodesCount(userId: string): Promise<number>;
  
  // QR Scan operations
  recordQrScan(scan: InsertQrScan): Promise<QrScan>;
  getQrCodeAnalytics(qrCodeId: string): Promise<{
    totalScans: number;
    scansThisMonth: number;
    topCountries: Array<{ country: string; count: number }>;
    topDevices: Array<{ device: string; count: number }>;
    scansByDay: Array<{ date: string; count: number }>;
  }>;
  getUserAnalytics(userId: string): Promise<{
    totalQrCodes: number;
    totalScans: number;
    scansThisMonth: number;
  }>;
  getDailyAnalyticsBreakdown(userId: string): Promise<Array<{
    date: string;
    [qrCodeName: string]: string | number;
  }>>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUser(userId: string, updates: Partial<User>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async updateUserStripeInfo(userId: string, customerId: string, subscriptionId: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  // QR Code operations
  async createQrCode(qrCodeData: InsertQrCode & { userId: string; expiresAt?: Date | null }): Promise<QrCode> {
    // Generate unique 8-character alphanumeric short code
    let shortCode: string;
    let isUnique = false;
    
    while (!isUnique) {
      shortCode = this.generateShortCode();
      const existing = await db
        .select()
        .from(qrCodes)
        .where(eq(qrCodes.shortCode, shortCode))
        .limit(1);
      
      if (existing.length === 0) {
        isUnique = true;
      }
    }
    
    const [qrCode] = await db
      .insert(qrCodes)
      .values({ ...qrCodeData, shortCode: shortCode! })
      .returning();
    return qrCode;
  }

  private generateShortCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  async getQrCodesByUserId(userId: string): Promise<QrCode[]> {
    return await db
      .select()
      .from(qrCodes)
      .where(eq(qrCodes.userId, userId))
      .orderBy(desc(qrCodes.createdAt));
  }

  async getQrCodeById(id: string): Promise<QrCode | undefined> {
    const [qrCode] = await db
      .select()
      .from(qrCodes)
      .where(eq(qrCodes.id, id));
    return qrCode;
  }

  async getQrCodeByShortCode(shortCode: string): Promise<QrCode | undefined> {
    const [qrCode] = await db
      .select()
      .from(qrCodes)
      .where(eq(qrCodes.shortCode, shortCode));
    return qrCode;
  }

  async getQrCodeByVanityUrl(vanityUrl: string): Promise<QrCode | undefined> {
    const [qrCode] = await db
      .select()
      .from(qrCodes)
      .where(eq(qrCodes.vanityUrl, vanityUrl));
    return qrCode;
  }

  async checkVanityUrlExists(vanityUrl: string): Promise<boolean> {
    const [existing] = await db
      .select({ id: qrCodes.id })
      .from(qrCodes)
      .where(eq(qrCodes.vanityUrl, vanityUrl));
    return !!existing;
  }

  async updateQrCode(id: string, updates: Partial<QrCode>): Promise<QrCode | undefined> {
    const [qrCode] = await db
      .update(qrCodes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(qrCodes.id, id))
      .returning();
    return qrCode;
  }

  async deleteQrCode(id: string): Promise<boolean> {
    const result = await db
      .delete(qrCodes)
      .where(eq(qrCodes.id, id));
    return (result.rowCount || 0) > 0;
  }

  async getActiveQrCodesCount(userId: string): Promise<number> {
    const result = await db
      .select({ count: count() })
      .from(qrCodes)
      .where(
        and(
          eq(qrCodes.userId, userId),
          eq(qrCodes.isActive, true),
          // Check if not expired (null expiresAt or future date)
          sql`(expires_at IS NULL OR expires_at > NOW())`
        )
      );
    return result[0]?.count || 0;
  }

  // QR Scan operations
  async recordQrScan(scanData: InsertQrScan): Promise<QrScan> {
    const [scan] = await db
      .insert(qrScans)
      .values(scanData)
      .returning();
    return scan;
  }

  async getQrCodeAnalytics(qrCodeId: string): Promise<{
    totalScans: number;
    scansThisMonth: number;
    topCountries: Array<{ country: string; count: number }>;
    topDevices: Array<{ device: string; count: number }>;
    scansByDay: Array<{ date: string; count: number }>;
  }> {
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Total scans
    const totalScansResult = await db
      .select({ count: count() })
      .from(qrScans)
      .where(eq(qrScans.qrCodeId, qrCodeId));

    // Scans this month
    const monthlyScansResult = await db
      .select({ count: count() })
      .from(qrScans)
      .where(
        and(
          eq(qrScans.qrCodeId, qrCodeId),
          gte(qrScans.scannedAt, firstDayOfMonth)
        )
      );

    // Top countries
    const topCountries = await db
      .select({
        country: qrScans.country,
        count: count(),
      })
      .from(qrScans)
      .where(eq(qrScans.qrCodeId, qrCodeId))
      .groupBy(qrScans.country)
      .orderBy(desc(count()))
      .limit(5);

    // Top devices
    const topDevices = await db
      .select({
        device: qrScans.device,
        count: count(),
      })
      .from(qrScans)
      .where(eq(qrScans.qrCodeId, qrCodeId))
      .groupBy(qrScans.device)
      .orderBy(desc(count()))
      .limit(5);

    // Scans by day (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const scansByDay = await db
      .select({
        date: sql<string>`DATE(scanned_at)`,
        count: count(),
      })
      .from(qrScans)
      .where(
        and(
          eq(qrScans.qrCodeId, qrCodeId),
          gte(qrScans.scannedAt, thirtyDaysAgo)
        )
      )
      .groupBy(sql`DATE(scanned_at)`)
      .orderBy(sql`DATE(scanned_at)`);

    return {
      totalScans: totalScansResult[0]?.count || 0,
      scansThisMonth: monthlyScansResult[0]?.count || 0,
      topCountries: topCountries.map(c => ({ country: c.country || 'Unknown', count: c.count })),
      topDevices: topDevices.map(d => ({ device: d.device || 'Unknown', count: d.count })),
      scansByDay: scansByDay.map(s => ({ date: s.date, count: s.count })),
    };
  }

  async getUserAnalytics(userId: string): Promise<{
    totalQrCodes: number;
    totalScans: number;
    scansThisMonth: number;
  }> {
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Total QR codes
    const totalQrCodesResult = await db
      .select({ count: count() })
      .from(qrCodes)
      .where(eq(qrCodes.userId, userId));

    // Total scans across all user's QR codes
    const totalScansResult = await db
      .select({ count: count() })
      .from(qrScans)
      .innerJoin(qrCodes, eq(qrScans.qrCodeId, qrCodes.id))
      .where(eq(qrCodes.userId, userId));

    // Scans this month
    const monthlyScansResult = await db
      .select({ count: count() })
      .from(qrScans)
      .innerJoin(qrCodes, eq(qrScans.qrCodeId, qrCodes.id))
      .where(
        and(
          eq(qrCodes.userId, userId),
          gte(qrScans.scannedAt, firstDayOfMonth)
        )
      );

    return {
      totalQrCodes: totalQrCodesResult[0]?.count || 0,
      totalScans: totalScansResult[0]?.count || 0,
      scansThisMonth: monthlyScansResult[0]?.count || 0,
    };
  }

  async getDailyAnalyticsBreakdown(userId: string): Promise<Array<{
    date: string;
    [qrCodeName: string]: string | number;
  }>> {
    // Get scan data for last 30 days, grouped by day and QR code
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const scansByDayAndQrCode = await db
      .select({
        date: sql<string>`DATE(qr_scans.scanned_at)`,
        qrCodeId: qrScans.qrCodeId,
        qrCodeName: qrCodes.name,
        count: count(),
      })
      .from(qrScans)
      .innerJoin(qrCodes, eq(qrScans.qrCodeId, qrCodes.id))
      .where(
        and(
          eq(qrCodes.userId, userId),
          gte(qrScans.scannedAt, thirtyDaysAgo)
        )
      )
      .groupBy(sql`DATE(qr_scans.scanned_at)`, qrScans.qrCodeId, qrCodes.name)
      .orderBy(sql`DATE(qr_scans.scanned_at)`);

    // Transform data into chart format
    const chartData: { [date: string]: any } = {};
    
    // Initialize all dates in the last 30 days
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      chartData[dateStr] = { date: dateStr };
    }

    // Populate with scan data
    scansByDayAndQrCode.forEach(row => {
      if (!chartData[row.date]) {
        chartData[row.date] = { date: row.date };
      }
      chartData[row.date][row.qrCodeName] = row.count;
    });

    return Object.values(chartData);
  }
}

export const storage = new DatabaseStorage();
