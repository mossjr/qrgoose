import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useState, useMemo } from "react";

export function AnalyticsChart() {
  const { data: chartData = [], isLoading } = useQuery({
    queryKey: ["/api/analytics/daily-breakdown"],
    retry: false,
  });

  // Generate colors for different QR codes
  const qrCodeColors = [
    "hsl(var(--primary))",
    "#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEAA7", "#DDA0DD", "#98D8C8", "#F7DC6F", "#BB8FCE"
  ];

  // Get unique QR code names from data
  const qrCodeNames = useMemo(() => {
    const names = new Set<string>();
    chartData.forEach((item: any) => {
      Object.keys(item).forEach(key => {
        if (key !== 'date' && typeof item[key] === 'number') {
          names.add(key);
        }
      });
    });
    return Array.from(names);
  }, [chartData]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Scans Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  const customTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-medium mb-2">{new Date(label).toLocaleDateString()}</p>
          {payload
            .filter((entry: any) => entry.value > 0)
            .map((entry: any, index: number) => (
              <p key={index} style={{ color: entry.color }} className="text-sm">
                <span className="font-medium">{entry.dataKey}:</span> {entry.value} scans
              </p>
            ))}
        </div>
      );
    }
    return null;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scans Overview</CardTitle>
        <p className="text-sm text-gray-600">Daily scans for the last 30 days, broken down by QR code</p>
      </CardHeader>
      <CardContent>
        {qrCodeNames.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-gray-500">
            No scan data available yet
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric' 
                  })}
                />
                <YAxis />
                <Tooltip content={customTooltip} />
                {qrCodeNames.map((qrCodeName, index) => (
                  <Bar 
                    key={qrCodeName}
                    dataKey={qrCodeName} 
                    stackId="scans"
                    fill={qrCodeColors[index % qrCodeColors.length]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
