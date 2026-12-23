import { useCallback, useEffect, useState } from 'react';
import {
  CartesianGrid,
  Cell,
  Label,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BadgeDollarSign,
  BellRing,
  Building2,
  CircleCheck,
  Clock3,
  Landmark,
  Loader2,
  RefreshCw,
  TicketCheck,
  TrendingDown,
  TrendingUp,
  UserRound,
  Wrench,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'src/components/ui/card';
import { Progress } from 'src/components/ui/progress';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from 'src/components/ui/chart';
import { fetchDashboardSummary, type DashboardSummary } from '../api/dashboardService';

const money = (value: number) =>
  new Intl.NumberFormat('ar-EG-u-nu-latn', {
    style: 'currency',
    currency: 'EGP',
    minimumFractionDigits: 2,
  }).format(Number(value || 0));

const number = (value: number) => new Intl.NumberFormat('en-US').format(Number(value || 0));

const monthOverMonth = (current: number, previous: number) => {
  if (previous <= 0) {
    return current > 0
      ? { direction: 'up' as const, label: 'بيانات جديدة هذا الشهر' }
      : { direction: 'neutral' as const, label: 'لا توجد بيانات مقارنة' };
  }
  const percentage = ((current - previous) / previous) * 100;
  if (Math.abs(percentage) < 0.05)
    return { direction: 'neutral' as const, label: 'دون تغيير عن الشهر السابق' };
  return {
    direction: percentage > 0 ? ('up' as const) : ('down' as const),
    label: `${percentage > 0 ? '↑' : '↓'} ${Math.abs(percentage).toLocaleString('en-US', { maximumFractionDigits: 1 })}% عن الشهر السابق`,
  };
};

const duration = (minutes: number) => {
  const totalMinutes = Math.max(0, Math.round(Number(minutes || 0)));
  if (!totalMinutes) return '—';
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  if (!hours) return `${number(remainingMinutes)} دقيقة`;
  if (!remainingMinutes) return `${number(hours)} ساعة`;
  return `${number(hours)} ساعة و${number(remainingMinutes)} دقيقة`;
};

const message = (error: any) =>
  error?.response?.data?.message || 'تعذر تحميل مؤشرات الإدارة العليا.';
const monthLabel = (value: string) => {
  const monthKey = /^\d{4}-\d{2}/.exec(String(value || ''))?.[0];
  if (!monthKey) return '—';
  const date = new Date(`${monthKey}-01T00:00:00`);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'short', year: 'numeric' }).format(date);
};

const collectionStatusLabel: Record<string, string> = {
  COLLECTED: 'تم التحصيل',
  TRANSFERRED: 'تم التوريد',
  SETTLED: 'تمت التسوية',
  REFUND_PENDING: 'بانتظار رد المبلغ',
  REFUNDED: 'تم رد المبلغ',
};
const donutColors = ['#2563eb', '#059669', '#7c3aed', '#d97706', '#dc2626', '#0891b2'];

const monthlyChartConfig = {
  invoiced: { label: 'الفواتير', color: '#2563eb' },
  collected: { label: 'التحصيلات', color: '#059669' },
} satisfies ChartConfig;

const donutChartConfig = {
  amount: { label: 'قيمة التحصيلات' },
} satisfies ChartConfig;

function CollectionsDonut({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: Array<{ label: string; amount: number; collection_count: number }>;
}) {
  const safeRows = rows.filter((row) => Number(row.amount) > 0);
  const total = safeRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const chartData = safeRows.map((row, index) => ({
    ...row,
    fill: donutColors[index % donutColors.length],
  }));
  return (
    <Card className="gap-4 p-5">
      <CardHeader className="p-0">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {safeRows.length ? (
          <ChartContainer config={donutChartConfig} className="h-[310px] w-full">
            <PieChart>
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(value, _name, item) =>
                      `${money(Number(value))} — ${number(Number(item.payload?.collection_count || 0))} إيصال`
                    }
                  />
                }
              />
              <Pie
                data={chartData}
                dataKey="amount"
                nameKey="label"
                innerRadius={78}
                outerRadius={112}
                paddingAngle={3}
                stroke="transparent"
              >
                {chartData.map((row) => (
                  <Cell key={row.label} fill={row.fill} />
                ))}
                <Label
                  value={money(total)}
                  position="center"
                  className="fill-foreground text-sm font-bold"
                />
              </Pie>
              <Legend
                verticalAlign="bottom"
                iconType="circle"
                formatter={(value) => <span className="text-muted-foreground">{value}</span>}
              />
            </PieChart>
          </ChartContainer>
        ) : (
          <div className="flex h-[310px] items-center justify-center text-sm text-muted-foreground">
            لا توجد تحصيلات لعرضها.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TechnicianPerformance({
  rows,
}: {
  rows: DashboardSummary['technician_ticket_performance'];
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = search.trim().toLocaleLowerCase();
  const filteredRows = rows.filter((row) => String(row.user_name || '').toLocaleLowerCase().includes(query));
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * 10, currentPage * 10);
  return (
    <Card className="gap-4 p-5">
      <CardHeader className="p-0">
        <CardTitle className="flex items-center gap-2">
          <UserRound className="h-5 w-5 text-primary" />
          أداء ممثلي الدعم الفني
        </CardTitle>
        <CardDescription>
          التذاكر المحلولة ومتوسط وقت الحل من إجمالي التذاكر المُسندة لكل ممثل.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-0">
        <Input
          aria-label="البحث باسم ممثل الدعم الفني"
          placeholder="ابحث باسم ممثل الدعم الفني"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          className="h-10 w-full"
        />
        {pageRows.length ? (
          pageRows.map((row) => {
            const assigned = Number(row.assigned_ticket_count || 0);
            const resolved = Number(row.resolved_ticket_count || 0);
            const completionRate = assigned ? Math.round((resolved / assigned) * 100) : 0;
            const progressVariant =
              completionRate >= 80 ? 'success' : completionRate >= 50 ? 'warning' : 'error';
            return (
              <div key={row.user_id} className="rounded-xl border bg-muted/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                      {String(row.user_name || '—')
                        .trim()
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">{row.user_name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        متوسط وقت الحل: {duration(Number(row.average_resolution_minutes || 0))}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-left">
                    <p className="text-lg font-bold tabular-nums text-foreground">
                      {number(resolved)} / {number(assigned)}
                    </p>
                    <p className="text-xs text-muted-foreground">تذكرة محلولة</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3" dir="ltr">
                  <Progress value={completionRate} variant={progressVariant} className="h-2" />
                  <span className="w-10 text-right text-xs font-bold tabular-nums text-muted-foreground">
                    {number(completionRate)}%
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            {rows.length ? 'لا يوجد ممثل مطابق للبحث.' : 'لا توجد تذاكر مسندة إلى ممثلي الدعم الفني حتى الآن.'}
          </div>
        )}
        {filteredRows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
            <span className="text-muted-foreground">عرض {number((currentPage - 1) * 10 + 1)}–{number(Math.min(currentPage * 10, filteredRows.length))} من {number(filteredRows.length)} ممثل</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>السابق</Button>
              <span className="text-xs text-muted-foreground">صفحة {number(currentPage)} من {number(totalPages)}</span>
              <Button type="button" variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>التالي</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function TopManagementDashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSummary(await fetchDashboardSummary());
      setUpdatedAt(new Date());
    } catch (error) {
      toast.error(message(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeContractsTrend = summary
    ? monthOverMonth(
        Number(summary.activated_contracts),
        Number(summary.activated_contracts_last_month),
      )
    : null;
  const collectionsTrend = summary
    ? monthOverMonth(
        Number(summary.total_collected_this_month),
        Number(summary.total_collected_last_month),
      )
    : null;
  const cards = summary
    ? [
        {
          title: 'التعاقدات الجديدة',
          value: number(summary.new_contracts_this_month),
          detail: 'العقود الجديدة التي أُنشئت خلال الشهر الحالي.',
          trend: monthOverMonth(
            Number(summary.new_contracts_this_month || 0),
            Number(summary.new_contracts_last_month || 0),
          ),
          icon: Building2,
          accent: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
        },
        {
          title: 'إعادة تفعيل العقود',
          value: number(summary.reactivations_this_month),
          detail: 'عمليات إعادة التفعيل المُرسلة للمراجعة خلال الشهر الحالي.',
          trend: monthOverMonth(
            Number(summary.reactivations_this_month || 0),
            Number(summary.reactivations_last_month || 0),
          ),
          icon: RefreshCw,
          accent: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
        },
        {
          title: 'العقود المفعّلة',
          value: number(summary.activated_contracts),
          detail: 'إجمالي العقود التي وصلت إلى حالة التفعيل.',
          trend: activeContractsTrend,
          icon: Building2,
          accent: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
        },
        {
          title: 'إجمالي التحصيلات',
          value: money(summary.total_collected_this_month),
          detail: 'التحصيلات المسجلة خلال الشهر الحالي باستثناء المبالغ المرتجعة.',
          trend: collectionsTrend,
          icon: BadgeDollarSign,
          accent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
        },
        {
          title: 'متوسط وقت حل التذاكر',
          value: duration(summary.average_ticket_resolution_minutes),
          detail: `${number(Number(summary.resolved_tickets_this_month || 0))} تذكرة تم حلها خلال الشهر الحالي.`,
          icon: Clock3,
          accent: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300',
        },
      ]
    : [];
  const monthlyPerformance = summary?.monthly_billed_vs_collected || [];
  const paymentMethodCollections = summary?.collections_by_payment_method || [];
  const statusCollections = (summary?.collections_by_status || []).map((row) => ({
    ...row,
    label: collectionStatusLabel[row.status] || row.status,
  }));
  const technicianTicketPerformance = summary?.technician_ticket_performance || [];
  const monthlyChartData = monthlyPerformance.map((row) => ({
    month: monthLabel(row.month_key || row.month_start),
    invoiced: Number(row.invoiced_amount || 0),
    collected: Number(row.collected_amount || 0),
  }));
  const compactMoney = (value: number) =>
    new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  const overdueThresholdMinutes = Number(summary?.alerts.overdue_threshold_minutes || 0);
  const overdueThresholdLabel =
    overdueThresholdMinutes === 2
      ? 'دقيقتين (وضع اختبار)'
      : overdueThresholdMinutes === 60
        ? 'ساعة واحدة'
        : overdueThresholdMinutes % 60 === 0
          ? `${number(overdueThresholdMinutes / 60)} ساعة`
          : `${number(overdueThresholdMinutes)} دقيقة`;
  const alerts = summary
    ? [
        {
          id: 'unremitted-collections',
          title: 'تحصيلات متأخرة في التوريد',
          description: `${money(Number(summary.alerts.unremitted_collections_amount || 0))} لم يتم توريدها للحسابات`,
          icon: Landmark,
          accent: 'bg-lighterror text-error',
          border: 'border-error/20',
          active: Number(summary.alerts.overdue_remittance_count || 0) > 0,
        },
        {
          id: 'overdue-installations',
          title: 'تعاقدات متأخرة في التركيب',
          description: `${number(Number(summary.alerts.overdue_installation_count || 0))} عميلاً تجاوزوا المدة المحددة للتركيب.`,
          icon: Wrench,
          accent: 'bg-lightwarning text-warning',
          border: 'border-warning/25',
          active: Number(summary.alerts.overdue_installation_count || 0) > 0,
        },
        {
          id: 'overdue-tickets',
          title: 'تذاكر دعم فني متأخرة',
          description: `${number(Number(summary.alerts.overdue_ticket_count || 0))} تذاكر تجاوزت ${overdueThresholdLabel} دون حل منذ استلام الفني للتذكرة.`,
          icon: TicketCheck,
          accent: 'bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
          border: 'border-violet-200 dark:border-violet-900',
          active: Number(summary.alerts.overdue_ticket_count || 0) > 0,
        },
      ].filter((alert) => alert.active)
    : [];

  return (
    <div dir="rtl" className="space-y-6 text-right">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Top Management</p>
          <h1 className="mt-1 text-2xl font-bold">لوحة الإدارة العليا</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            ملخص تنفيذي موحّد للأداء المالي والتشغيلي حتى الآن.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث البيانات
        </Button>
      </div>

      {loading && !summary ? (
        <Card>
          <CardContent className="flex min-h-56 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </CardContent>
        </Card>
      ) : summary ? (
        <>
          <Card className="gap-0 overflow-hidden border-amber-200/80 p-0 shadow-sm dark:border-amber-900/70">
            <CardHeader className="flex-row items-center gap-3 space-y-0 border-b bg-amber-50/60 px-5 py-4 dark:bg-amber-950/20">
              <span className="rounded-xl bg-amber-100 p-2 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                <BellRing className="h-5 w-5" />
              </span>
              <div>
                <CardTitle className="text-base font-bold">تنبيهات الإدارة</CardTitle>
                <CardDescription className="mt-1">
                  المؤشرات التي تحتاج متابعة مباشرة.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {alerts.length ? (
                <div className="divide-y">
                  {alerts.map((alert) => {
                    const Icon = alert.icon;
                    return (
                      <div key={alert.id} className={`px-5 py-4 ${alert.border}`}>
                        <div className="flex min-w-0 items-start gap-3">
                          <span className={`mt-0.5 rounded-xl p-2.5 ${alert.accent}`}>
                            <Icon className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <h2 className="font-bold text-foreground">{alert.title}</h2>
                            <p className="mt-1 text-sm leading-6 text-muted-foreground">
                              {alert.description}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-3 px-5 py-6 text-sm text-muted-foreground">
                  <span className="rounded-xl bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CircleCheck className="h-5 w-5" />
                  </span>
                  لا توجد تنبيهات تتطلب متابعة حاليًا.
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.title} className="gap-4 p-5 shadow-sm">
                  <CardHeader className="flex-row items-start justify-between space-y-0 p-0">
                    <div>
                      <CardTitle className="text-base">{card.title}</CardTitle>
                      <CardDescription className="mt-2 min-h-10 leading-5">
                        {card.detail}
                      </CardDescription>
                    </div>
                    <span className={`rounded-xl p-2.5 ${card.accent}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                  </CardHeader>
                  <CardContent className="p-0 text-2xl font-bold tracking-tight">
                    {card.value}
                  </CardContent>
                  {card.trend && (
                    <p
                      className={`flex items-center gap-1 text-xs font-semibold ${
                        card.trend.direction === 'up'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : card.trend.direction === 'down'
                            ? 'text-destructive'
                            : 'text-muted-foreground'
                      }`}
                    >
                      {card.trend.direction === 'up' ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : card.trend.direction === 'down' ? (
                        <TrendingDown className="h-3.5 w-3.5" />
                      ) : null}
                      {card.trend.label}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <CollectionsDonut
              title="التحصيلات حسب طريقة الدفع"
              description="توزيع القيمة المحصلة بين وسائل الدفع المسجلة."
              rows={paymentMethodCollections}
            />
            <CollectionsDonut
              title="التحصيلات حسب الحالة"
              description="توزيع القيمة المحصلة حسب مرحلة التحصيل والتوريد والتسوية."
              rows={statusCollections}
            />
          </div>

          <TechnicianPerformance rows={technicianTicketPerformance} />

          {/* <Card className="gap-3 p-5">
            <CardHeader className="p-0">
              <CardTitle>أساس الحساب</CardTitle>
              <CardDescription>
                تُحتسب الفواتير المالية بحالات: صادرة، جزئية، مدفوعة، ومتأخرة. تُستبعد المسودات
                والملغاة، وتُحتسب التحصيلات غير المحذوفة فقط.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 p-0 sm:grid-cols-2">
              <div className="rounded-lg bg-muted/60 p-4">
                <p className="text-sm text-muted-foreground">إجمالي الفواتير المالية</p>
                <p className="mt-1 text-lg font-semibold">{money(summary.total_invoiced)}</p>
              </div>
              <div className="rounded-lg bg-muted/60 p-4">
                <p className="text-sm text-muted-foreground">إجمالي التحصيلات حتى الآن</p>
                <p className="mt-1 text-lg font-semibold">{money(summary.total_collected)}</p>
              </div>
            </CardContent>
          </Card> */}
          <Card className="gap-4 p-5">
            <CardHeader className="p-0">
              <CardTitle>الفواتير مقابل التحصيلات شهريًا</CardTitle>
              <CardDescription>
                آخر 12 شهرًا — تُنسب الفواتير لتاريخ إصدارها والتحصيلات لتاريخ تسجيلها.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <ChartContainer config={monthlyChartConfig} className="h-[360px] w-full">
                <LineChart
                  accessibilityLayer
                  data={monthlyChartData}
                  margin={{ top: 16, right: 18, bottom: 8, left: 6 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    minTickGap={24}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    width={68}
                    tickFormatter={compactMoney}
                  />
                  <ChartTooltip
                    content={<ChartTooltipContent formatter={(value) => money(Number(value))} />}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    iconType="circle"
                    formatter={(value) => (
                      <span className="text-muted-foreground">
                        {monthlyChartConfig[String(value) as keyof typeof monthlyChartConfig]
                          ?.label || value}
                      </span>
                    )}
                  />
                  <Line
                    type="monotone"
                    dataKey="invoiced"
                    stroke="var(--color-invoiced)"
                    strokeWidth={3}
                    dot={{ r: 3, fill: 'var(--color-invoiced)' }}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="collected"
                    stroke="var(--color-collected)"
                    strokeWidth={3}
                    dot={{ r: 3, fill: 'var(--color-collected)' }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>
          {updatedAt && (
            <p className="text-xs text-muted-foreground">
              آخر تحديث:{' '}
              {new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(updatedAt)}
            </p>
          )}
        </>
      ) : (
        <Card>
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            لا تتوفر بيانات لعرضها الآن.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
