import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export function AnalyticsChart() {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ["/api/analytics/user"],
    retry: false,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Analytics Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  // Mock data for chart since we don't have daily breakdown in basic analytics
  const chartData = [
    { date: '2024-01-01', scans: 12 },
    { date: '2024-01-02', scans: 19 },
    { date: '2024-01-03', scans: 3 },
    { date: '2024-01-04', scans: 5 },
    { date: '2024-01-05', scans: 2 },
    { date: '2024-01-06', scans: 8 },
    { date: '2024-01-07', scans: 15 },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scans Overview</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="date" 
                tickFormatter={(value) => new Date(value).toLocaleDateString()}
              />
              <YAxis />
              <Tooltip 
                labelFormatter={(value) => new Date(value).toLocaleDateString()}
                formatter={(value) => [value, 'Scans']}
              />
              <Bar dataKey="scans" fill="hsl(var(--primary))" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
