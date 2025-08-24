# Overview

QRGen Pro is a modern full-stack web application for creating, managing, and tracking QR codes with advanced analytics and subscription tiers. Built as a Software-as-a-Service (SaaS) platform, it allows users to generate custom QR codes, track their usage through detailed analytics, and manage subscriptions through Stripe integration. The application features a React frontend with shadcn/ui components, an Express.js backend, PostgreSQL database with Drizzle ORM, and Replit authentication.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **UI Library**: shadcn/ui components with Radix UI primitives and Tailwind CSS for styling
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Routing**: Wouter for client-side routing with conditional rendering based on authentication status
- **Form Handling**: React Hook Form with Zod validation for type-safe form management
- **Styling**: Tailwind CSS with custom CSS variables for theming and responsive design

## Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **API Design**: RESTful API endpoints with JSON responses
- **Authentication**: Replit OpenID Connect integration with session-based auth using express-session
- **Database ORM**: Drizzle ORM for type-safe database operations
- **File Structure**: Modular architecture with separate route handlers, storage layer, and database configuration

## Data Storage Solutions
- **Primary Database**: PostgreSQL using Neon serverless database
- **Session Storage**: PostgreSQL-backed session store using connect-pg-simple
- **ORM**: Drizzle with PostgreSQL dialect for schema management and migrations
- **Database Schema**: Includes users, QR codes, QR scans, and sessions tables with proper relationships and indexes

## Authentication and Authorization
- **Primary Auth**: Replit OpenID Connect (OIDC) with automatic user provisioning
- **Session Management**: Server-side sessions stored in PostgreSQL with HTTP-only cookies
- **Authorization**: Role-based access control with subscription tier limits
- **Security**: CSRF protection, secure cookies, and proper session invalidation

## External Dependencies

### Payment Processing
- **Stripe**: Complete payment processing with subscription management
- **Stripe Elements**: Frontend payment form components with Stripe.js integration
- **Webhook Support**: Stripe webhook handling for subscription status updates

### Database and Infrastructure
- **Neon Database**: Serverless PostgreSQL database with connection pooling
- **WebSocket Support**: Neon serverless with WebSocket constructor for real-time connections

### Development and Build Tools
- **Vite**: Frontend build tool with React plugin and development server
- **Drizzle Kit**: Database migration and schema management tools
- **ESBuild**: Server-side bundling for production builds
- **TypeScript**: Full TypeScript support across frontend and backend

### UI and Styling
- **Radix UI**: Headless UI components for accessibility and functionality
- **Tailwind CSS**: Utility-first CSS framework with custom configuration
- **Lucide React**: Icon library for consistent iconography
- **Recharts**: Chart library for analytics visualizations

### Utility Libraries
- **Zod**: Schema validation for forms and API endpoints
- **QRCode**: QR code generation library with multiple output formats
- **Sharp**: Image processing for QR code customization
- **Memoizee**: Function memoization for performance optimization