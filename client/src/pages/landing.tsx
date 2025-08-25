import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  QrCode, 
  ChartLine, 
  Download, 
  Check,
  Play,
  Menu,
  X
} from "lucide-react";
import { useState } from "react";

export default function Landing() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAnnual, setIsAnnual] = useState(true);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    element?.scrollIntoView({ behavior: 'smooth' });
    setIsMenuOpen(false);
  };

  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0 flex items-center">
                <img src="/qr-goose-logo.png" alt="QR Goose" className="h-8 w-8 mr-2" />
                <span className="text-xl font-bold text-neutral">QR Goose</span>
              </div>
              <div className="hidden md:block ml-10">
                <div className="flex items-baseline space-x-4">
                  <button 
                    onClick={() => scrollToSection('dashboard')}
                    className="text-primary px-3 py-2 rounded-md text-sm font-medium"
                    data-testid="nav-dashboard"
                  >
                    Dashboard
                  </button>
                  <button 
                    onClick={() => scrollToSection('pricing')}
                    className="text-gray-600 hover:text-primary px-3 py-2 rounded-md text-sm font-medium"
                    data-testid="nav-pricing"
                  >
                    Pricing
                  </button>
                  <button 
                    onClick={() => scrollToSection('features')}
                    className="text-gray-600 hover:text-primary px-3 py-2 rounded-md text-sm font-medium"
                    data-testid="nav-features"
                  >
                    Features
                  </button>
                </div>
              </div>
            </div>
            <div className="hidden md:flex items-center space-x-4">
              <Button 
                variant="ghost" 
                onClick={handleLogin}
                data-testid="button-login"
              >
                Login
              </Button>
              <Button 
                onClick={handleLogin}
                data-testid="button-get-started"
              >
                Get Started
              </Button>
            </div>
            <div className="md:hidden">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                data-testid="button-menu-toggle"
              >
                {isMenuOpen ? <X /> : <Menu />}
              </Button>
            </div>
          </div>
        </div>
        
        {/* Mobile menu */}
        {isMenuOpen && (
          <div className="md:hidden bg-white border-t border-gray-200">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
              <button 
                onClick={() => scrollToSection('dashboard')}
                className="block px-3 py-2 text-sm font-medium text-gray-600 hover:text-primary"
                data-testid="mobile-nav-dashboard"
              >
                Dashboard
              </button>
              <button 
                onClick={() => scrollToSection('pricing')}
                className="block px-3 py-2 text-sm font-medium text-gray-600 hover:text-primary"
                data-testid="mobile-nav-pricing"
              >
                Pricing
              </button>
              <button 
                onClick={() => scrollToSection('features')}
                className="block px-3 py-2 text-sm font-medium text-gray-600 hover:text-primary"
                data-testid="mobile-nav-features"
              >
                Features
              </button>
              <Button 
                variant="ghost" 
                className="w-full justify-start"
                onClick={handleLogin}
                data-testid="mobile-button-login"
              >
                Login
              </Button>
              <Button 
                className="w-full"
                onClick={handleLogin}
                data-testid="mobile-button-get-started"
              >
                Get Started
              </Button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-primary to-accent text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h1 className="text-4xl md:text-5xl font-bold mb-6">
                Create & Manage QR Codes Like a Pro
              </h1>
              <p className="text-xl mb-8 text-blue-100">
                Generate professional QR codes, track analytics, and manage your digital campaigns with our powerful SaaS platform.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button 
                  size="lg"
                  variant="secondary"
                  onClick={handleLogin}
                  data-testid="button-start-trial"
                >
                  Start Free Trial
                </Button>
                <Button 
                  size="lg"
                  variant="outline"
                  className="border-white text-white hover:bg-white hover:text-primary"
                  onClick={() => scrollToSection('dashboard')}
                  data-testid="button-view-demo"
                >
                  <Play className="mr-2 h-4 w-4" />
                  View Demo
                </Button>
              </div>
            </div>
            <div className="lg:text-right">
              <img 
                src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=600" 
                alt="Professional business dashboard analytics" 
                className="rounded-xl shadow-2xl w-full max-w-lg mx-auto lg:ml-auto"
                data-testid="img-hero"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-neutral mb-4">
              Powerful QR Code Management
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Everything you need to create, customize, and track your QR codes with professional-grade tools.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="text-center p-6 border-0 shadow-sm">
              <CardContent className="pt-6">
                <div className="w-16 h-16 bg-primary/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <QrCode className="text-primary text-2xl" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Multiple QR Styles</h3>
                <p className="text-gray-600">
                  Choose from various QR code designs and customize colors to match your brand.
                </p>
              </CardContent>
            </Card>
            <Card className="text-center p-6 border-0 shadow-sm">
              <CardContent className="pt-6">
                <div className="w-16 h-16 bg-secondary/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <ChartLine className="text-secondary text-2xl" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Real-time Analytics</h3>
                <p className="text-gray-600">
                  Track scans, locations, devices, and more with detailed analytics dashboard.
                </p>
              </CardContent>
            </Card>
            <Card className="text-center p-6 border-0 shadow-sm">
              <CardContent className="pt-6">
                <div className="w-16 h-16 bg-accent/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <Download className="text-accent text-2xl" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Export Options</h3>
                <p className="text-gray-600">
                  Download your QR codes in PNG, JPG, or SVG formats for any use case.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-neutral mb-4">
              Simple, Transparent Pricing
            </h2>
            <p className="text-xl text-gray-600 mb-8">
              Choose the plan that fits your needs. Upgrade or downgrade at any time.
            </p>
            <div className="flex items-center justify-center mb-8">
              <span className="text-sm font-medium">Monthly</span>
              <Button
                variant="ghost"
                size="sm"
                className="mx-3 h-6 w-11 rounded-full p-0"
                onClick={() => setIsAnnual(!isAnnual)}
                data-testid="button-pricing-toggle"
              >
                <div className={`h-4 w-4 rounded-full bg-white transition-transform ${isAnnual ? 'translate-x-6' : 'translate-x-1'}`} />
              </Button>
              <span className="text-sm font-medium">
                Annual <Badge variant="secondary" className="ml-1 text-xs">Save 20%</Badge>
              </span>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {/* Free Plan */}
            <Card>
              <CardContent className="p-6">
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-neutral mb-2">Free</h3>
                  <div className="text-3xl font-bold text-neutral mb-1">$0</div>
                  <p className="text-sm text-gray-600 mb-6">Perfect for testing</p>
                </div>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>3 QR codes</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>14-day expiration</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Basic analytics</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>PNG download</span>
                  </li>
                </ul>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={handleLogin}
                  data-testid="button-plan-free"
                >
                  Get Started
                </Button>
              </CardContent>
            </Card>

            {/* Starter Plan */}
            <Card>
              <CardContent className="p-6">
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-neutral mb-2">Starter</h3>
                  <div className="text-3xl font-bold text-neutral mb-1">
                    ${isAnnual ? '3.99' : '4.99'}
                  </div>
                  <p className="text-sm text-gray-600 mb-6">
                    per month {isAnnual && '(annual)'}
                  </p>
                </div>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>3 QR codes</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>No expiration</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Advanced analytics</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>All export formats</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Custom styles</span>
                  </li>
                </ul>
                <Button 
                  className="w-full"
                  onClick={handleLogin}
                  data-testid="button-plan-starter"
                >
                  Choose Plan
                </Button>
              </CardContent>
            </Card>

            {/* Professional Plan */}
            <Card className="relative border-2 border-primary">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-primary text-white">Popular</Badge>
              </div>
              <CardContent className="p-6">
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-neutral mb-2">Professional</h3>
                  <div className="text-3xl font-bold text-neutral mb-1">
                    ${isAnnual ? '6.99' : '8.49'}
                  </div>
                  <p className="text-sm text-gray-600 mb-6">
                    per month {isAnnual && '(annual)'}
                  </p>
                </div>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>10 QR codes</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>No expiration</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Advanced analytics</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>All export formats</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Custom styles</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Priority support</span>
                  </li>
                </ul>
                <Button 
                  className="w-full"
                  onClick={handleLogin}
                  data-testid="button-plan-professional"
                >
                  Choose Plan
                </Button>
              </CardContent>
            </Card>

            {/* Enterprise Plan */}
            <Card>
              <CardContent className="p-6">
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-neutral mb-2">Enterprise</h3>
                  <div className="text-3xl font-bold text-neutral mb-1">
                    ${isAnnual ? '11.99' : '13.99'}
                  </div>
                  <p className="text-sm text-gray-600 mb-6">
                    per month {isAnnual && '(annual)'}
                  </p>
                </div>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Unlimited QR codes</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>No expiration</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Advanced analytics</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>All export formats</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Custom styles</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>Priority support</span>
                  </li>
                  <li className="flex items-center text-sm">
                    <Check className="text-secondary mr-3 h-4 w-4" />
                    <span>API access</span>
                  </li>
                </ul>
                <Button 
                  className="w-full bg-accent hover:bg-accent/90"
                  onClick={handleLogin}
                  data-testid="button-plan-enterprise"
                >
                  Choose Plan
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Dashboard Preview */}
      <section id="dashboard" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-neutral mb-4">Powerful Dashboard</h2>
            <p className="text-xl text-gray-600">
              Manage all your QR codes from one intuitive interface
            </p>
          </div>
          
          <div className="bg-gray-50 rounded-xl p-8 shadow-lg">
            <img 
              src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=800" 
              alt="Dashboard analytics showing QR code management interface" 
              className="w-full rounded-lg shadow-sm"
              data-testid="img-dashboard-preview"
            />
          </div>
        </div>
      </section>

      {/* Analytics Section */}
      <section className="py-20 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-neutral mb-4">Detailed Analytics</h2>
            <p className="text-xl text-gray-600">
              Track performance and optimize your QR code campaigns
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-neutral mb-4">Scan Analytics</h3>
              <img 
                src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=400" 
                alt="Analytics dashboard showing scan data and charts" 
                className="w-full h-64 object-cover rounded-lg"
                data-testid="img-analytics-scans"
              />
            </Card>
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-neutral mb-4">Geographic Distribution</h3>
              <img 
                src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=400" 
                alt="World map showing geographic distribution of QR code scans" 
                className="w-full h-64 object-cover rounded-lg"
                data-testid="img-analytics-geography"
              />
            </Card>
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-neutral mb-4">Device Analytics</h3>
              <img 
                src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=400" 
                alt="Chart showing device breakdown for QR code scans" 
                className="w-full h-64 object-cover rounded-lg"
                data-testid="img-analytics-devices"
              />
            </Card>
            <Card className="p-6">
              <h3 className="text-lg font-semibold text-neutral mb-4">Time Analysis</h3>
              <img 
                src="https://images.unsplash.com/photo-1554224155-6726b3ff858f?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&h=400" 
                alt="Time-based analytics showing peak scanning hours and days" 
                className="w-full h-64 object-cover rounded-lg"
                data-testid="img-analytics-time"
              />
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-neutral text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center mb-4">
                <img src="/qr-goose-logo.png" alt="QR Goose" className="h-8 w-8 mr-2" />
                <span className="text-xl font-bold">QR Goose</span>
              </div>
              <p className="text-gray-400">
                Professional QR code management with a touch of elegance. Fly high with QR Goose!
              </p>
            </div>
            <div>
              <h4 className="text-lg font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-gray-400">
                <li><button onClick={() => scrollToSection('features')} className="hover:text-white">Features</button></li>
                <li><button onClick={() => scrollToSection('pricing')} className="hover:text-white">Pricing</button></li>
                <li><a href="#" className="hover:text-white">API Docs</a></li>
                <li><a href="#" className="hover:text-white">Integrations</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-lg font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">About</a></li>
                <li><a href="#" className="hover:text-white">Blog</a></li>
                <li><a href="#" className="hover:text-white">Careers</a></li>
                <li><a href="#" className="hover:text-white">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-lg font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">Help Center</a></li>
                <li><a href="#" className="hover:text-white">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-white">Terms of Service</a></li>
                <li><a href="#" className="hover:text-white">Status</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-700 mt-8 pt-8 text-center text-gray-400">
            <p>&copy; 2024 QRGen Pro. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
